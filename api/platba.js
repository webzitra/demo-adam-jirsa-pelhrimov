// Platba online koučinku přes Stripe: předplatné 2 500 Kč měsíčně. Bez knihovny, jen volání jejich API.
//   POST {jmeno, email, telefon, cil, uroven} → { url } platební stránky Stripe
//   GET  ?id=cs_…   → { stav, ucet }, po zaplacení odejde klientovi potvrzení s odkazem na založení účtu a Adamovi oznámení
//   GET  ?sprava    → přesměruje do správy předplatného (změna karty, zrušení); veřejná adresa je /predplatne
//   POST ?stripe    → upozornění ze Stripe. Obsahu se nevěří, vždycky se zeptáme přímo Stripe.
// Do Vercelu patří jen STRIPE_SECRET_KEY: zkušební sk_test_… pro Preview, ostrý sk_live_… pro Production. Cenu, správu předplatného i upozornění si kód ve Stripe poprvé založí sám.
const crypto = require('node:crypto');
const { ADAM, posli, dopis, datum, jeEmail, hlidac, ipZ, telo, pole } = require('./_spolecne');
const zona = require('./_zona');

const STRIPE = process.env.STRIPE_API_URL || 'https://api.stripe.com';
const VERZE = '2026-12-16.endive';                    // podle téhle verze dokumentace jsou ověřené všechny parametry níž
const OSTRY_WEB = 'https://adamjirsa.cz';
const NAZEV = 'Online koučink s Adamem Jirsou';
const CENA = 2500;                                    // Kč za měsíc; při změně ceny změň i KLIC_CENY a texty na webu
const KLIC_CENY = 'online-koucink-mesic-2500';
const kc = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + ' Kč';
const mocPlateb = hlidac(12), mocDotazu = hlidac(60);
const KLIC = process.env.STRIPE_SECRET_KEY || '';
const jedeStripe = !!KLIC && !(process.env.VERCEL_ENV === 'production' && KLIC.startsWith('sk_test_'));     // zkušební klíč na ostrém webu = jako by nebyl

async function stripe(metoda, cesta, data = {}, klic) {
  const q = new URLSearchParams(data).toString();
  const r = await fetch(STRIPE + cesta + (metoda === 'GET' && q ? '?' + q : ''), {
    method: metoda,
    headers: Object.assign({ Authorization: `Bearer ${KLIC}`, 'Stripe-Version': VERZE },
      metoda === 'GET' ? {} : { 'Content-Type': 'application/x-www-form-urlencoded' }, klic ? { 'Idempotency-Key': klic } : {}),
    body: metoda === 'GET' ? undefined : q,
    signal: AbortSignal.timeout(10000),              // zaseknutý Stripe nesmí nechat člověka čekat donekonečna
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Stripe ${metoda} ${cesta}: ${r.status} ${(j.error && (j.error.code || j.error.type)) || ''} ${(j.error && j.error.message) || ''}`.trim());
  return j;
}

// ---- co se ve Stripe založí samo, když to tam ještě není ----
let cena = null, sprava = null, nastaveno = null;
async function najdiCenu() {
  if (cena) return cena;
  const l = await stripe('GET', '/v1/prices', { 'lookup_keys[]': KLIC_CENY, active: 'true', limit: '1' });
  if (l.data[0]) return (cena = l.data[0].id);
  const c = await stripe('POST', '/v1/prices', {
    currency: 'czk', unit_amount: String(CENA * 100), 'recurring[interval]': 'month', lookup_key: KLIC_CENY,
    'product_data[name]': NAZEV, 'product_data[statement_descriptor]': 'ADAM JIRSA KOUCINK',
  }, 'zalozeni-' + KLIC_CENY);
  return (cena = c.id);
}
async function najdiSpravu() {
  if (sprava) return sprava;
  const l = await stripe('GET', '/v1/billing_portal/configurations', { active: 'true', limit: '20' });
  let k = l.data.find((c) => c.login_page && c.login_page.enabled && c.login_page.url);
  if (!k) k = await stripe('POST', '/v1/billing_portal/configurations', {
    'business_profile[headline]': NAZEV,
    'business_profile[terms_of_service_url]': OSTRY_WEB + '/online-koucink/podminky/',
    'business_profile[privacy_policy_url]': OSTRY_WEB + '/online-koucink/#ochrana-udaju',
    default_return_url: OSTRY_WEB + '/online-koucink/',
    'features[invoice_history][enabled]': 'true',
    'features[payment_method_update][enabled]': 'true',
    'features[subscription_cancel][enabled]': 'true',
    'features[subscription_cancel][mode]': 'at_period_end',      // doběhne zaplacený měsíc
    'login_page[enabled]': 'true',
  }, 'zalozeni-spravy-1');
  return (sprava = k.login_page.url);
}
async function zapniUpozorneni() {
  if (process.env.VERCEL_ENV !== 'production') return;
  const url = OSTRY_WEB + '/api/platba?stripe';
  const l = await stripe('GET', '/v1/webhook_endpoints', { limit: '100' });
  if (l.data.some((w) => w.url === url && w.status !== 'disabled')) return;
  await stripe('POST', '/v1/webhook_endpoints', {
    url, description: 'Web adamjirsa.cz: potvrzení platby a konec předplatného',
    'enabled_events[0]': 'checkout.session.completed',
    'enabled_events[1]': 'checkout.session.async_payment_succeeded',
    'enabled_events[2]': 'customer.subscription.deleted',
  }, 'zalozeni-upozorneni-1');
}
function nastav() {                                   // platbu nesmí zdržet ani shodit
  if (!nastaveno) nastaveno = Promise.allSettled([najdiSpravu(), zapniUpozorneni()]).then((v) => {
    for (const x of v) if (x.status === 'rejected') { console.error('[platba] nastavení Stripe:', x.reason && x.reason.message); nastaveno = null; }
  });
  return nastaveno;
}

// ---- odkud člověk přišel (ostrý web, náhled, místní zkouška) ----
function adresaWebu(req) {
  const h = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h)) return 'http://' + h;
  return /^([a-z0-9-]+\.)?adamjirsa\.cz$/.test(h) || /^adamjirsa-[a-z0-9-]+-web-zitra\.vercel\.app$/.test(h) ? 'https://' + h : OSTRY_WEB;
}

async function zacniPlatbu(req) {
  const b = telo(req);
  const jmeno = pole(b, 'jmeno', 80), email = pole(b, 'email', 200), telefon = pole(b, 'telefon', 40);
  const cil = pole(b, 'cil', 60), uroven = pole(b, 'uroven', 60);
  if (!jeEmail(email)) return { kod: 400, chyba: 'e-mail' };
  if (mocPlateb(ipZ(req))) return { kod: 429, chyba: 'limit' };
  const web = adresaWebu(req);
  const cislo = `AJ-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  try {
    if (!jedeStripe) throw new Error('chybí ostrý STRIPE_SECRET_KEY');
    const pripravy = nastav();
    const s = await stripe('POST', '/v1/checkout/sessions', {
      mode: 'subscription', locale: 'cs',
      'line_items[0][price]': await najdiCenu(), 'line_items[0][quantity]': '1',
      customer_email: email, client_reference_id: cislo,
      'metadata[cislo]': cislo, 'metadata[jmeno]': jmeno, 'metadata[telefon]': telefon,
      ...(zona.jede && (cil || uroven) ? { 'metadata[dotaznik]': zona.zasifruj({ cil, uroven }) } : {}),      // Stripe do toho nic není, přečte to jen aplikace
      'subscription_data[description]': NAZEV,
      'subscription_data[metadata][cislo]': cislo, 'subscription_data[metadata][jmeno]': jmeno, 'subscription_data[metadata][telefon]': telefon,
      'subscription_data[invoice_settings][footer]': 'Adam Jirsa, IČO 07816448, Nová Cerekev 182, 394 15 Nová Cerekev. Nejsem plátce DPH.',
      'custom_text[submit][message]': `Dnes zaplatíš ${kc(CENA)}. Stejná částka se strhne každý měsíc, dokud koučink nezrušíš.`,
      'branding_settings[display_name]': 'Adam Jirsa',
      'branding_settings[logo][type]': 'url', 'branding_settings[logo][url]': OSTRY_WEB + '/img/logo-white.png',
      'branding_settings[background_color]': '#111111', 'branding_settings[button_color]': '#56c8e0',
      'branding_settings[border_style]': 'rounded', 'branding_settings[font_family]': 'inter',
      success_url: web + '/online-koucink/dekuji/?platba={CHECKOUT_SESSION_ID}',
      cancel_url: web + '/online-koucink/?platba=zpet',
    });
    await Promise.race([pripravy, new Promise((ok) => setTimeout(ok, 2500))]);
    return { kod: 200, url: s.url };
  } catch (e) {                                       // člověk chtěl zaplatit a nešlo to: Adam o něm musí vědět hned
    console.error('[platba] neotevřela se:', e && e.message);
    await posli({
      komu: ADAM, odWebu: true, odpoved: email, klic: `neotevrena-${new Date().toISOString().slice(0, 10)}-${email.toLowerCase()}`,
      predmet: `Platba se neotevřela: ${jmeno || email}, ozvi se`,
      text: [`${jmeno || 'Nový zájemce'} chce online koučink, ale platební stránka se neotevřela.`, '',
        `Telefon: ${telefon || 'chybí'}`, `E-mail: ${email}`, '',
        'Web slibuje, že se ozveš. Domluvte platbu jinak a dej vědět WebZítře, ať se na to podívá.'].join('\n'),
    });
    return { kod: 502, chyba: 'stripe' };
  }
}

// ---- potvrzení po zaplacení ----
async function textPodminek() {                       // zákon chce podmínky v textové podobě, odkaz nestačí (§ 1824a OZ)
  const kde = (process.env.WEB_URL || OSTRY_WEB) + '/online-koucink/podminky/';
  try {
    const r = await fetch(kde, { signal: AbortSignal.timeout(5000) });
    const m = /<!-- podminky:od -->([\s\S]*?)<!-- podminky:do -->/.exec(await r.text());
    if (r.ok && m) return m[1].replace(/\s+/g, ' ').replace(/<h2[^>]*>/g, '\n\n').replace(/<\/h2>/g, '\n').replace(/<li[^>]*>/g, '\n- ').replace(/<p[^>]*>|<br\s*\/?>/g, '\n')
      .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/ {2,}/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  } catch (e) { console.error('[platba] podmínky do e-mailu:', e && e.message); }
  return 'Obchodní podmínky najdeš tady: ' + kde;
}
async function potvrd(id) {                           // volá se ze stránky i ze Stripe, e-maily odejdou jen jednou
  const s = await stripe('GET', '/v1/checkout/sessions/' + encodeURIComponent(id), { 'expand[]': 'subscription' });
  if (s.status !== 'complete' || s.payment_status !== 'paid') return { stav: 'ceka', odeslano: true };
  const m = s.metadata || {};
  const p = s.subscription || {}, konec = p.current_period_end || (((p.items || {}).data || [])[0] || {}).current_period_end;
  const email = (s.customer_details && s.customer_details.email) || s.customer_email;
  const castka = kc(Math.round((s.amount_total || 0) / 100)), jmeno = m.jmeno || (s.customer_details && s.customer_details.name) || '';
  const cislo = m.cislo || s.client_reference_id || s.id, zk = s.livemode === false ? '[zkouška] ' : '';
  const dotaznik = zona.rozsifruj(m.dotaznik) || {};
  // zkušební platba z náhledu účet v ostré aplikaci nezaloží, leda má náhled ZONA_URL nastavenou schválně
  const pozvanka = s.livemode === false && !process.env.ZONA_URL ? null : zona.pozvanka({ email, jmeno, telefon: m.telefon, cislo, cil: dotaznik.cil, uroven: dotaznik.uroven, od: s.created });
  const ucet = zona.odkaz(pozvanka);
  if (m.potvrzeno) return { stav: 'zaplaceno', odeslano: true, ucet };
  const [klient, adam] = await Promise.all([
    posli({
      komu: email, klic: s.id + '-klient', predmet: zk + (ucet ? 'Zaplaceno, založ si účet' : 'Zaplaceno, jdeme na to'),
      ...dopis([
        'Ahoj,',
        ...(ucet ? [
          'platba dorazila, můžeme začít. Založ si účet v aplikaci, budeš v ní mít tréninky, jídelníček i zprávy se mnou.',
          { tlacitko: 'Založit účet', url: ucet },
          'Čekají tam na tebe dva krátké dotazníky, na trénink a na jídlo. Podle nich ti připravím první plán. Do 24 hodin se ti ozvu.',
          { nadpis: 'Aplikace na plochu telefonu', text: `Dej si ji na plochu, ať ji máš po ruce. Návod: ${zona.ADRESA}/zona/plocha` },
        ] : ['platba dorazila a do 24 hodin se ti ozvu. Doptám se, kde začínáš, kolik máš času a jestli tě něco zdravotně omezuje. Pak dostaneš přístup do aplikace a první plán.']),
        { nadpis: 'Co máš objednané', text: [
          `${NAZEV}, ${kc(CENA)} měsíčně`,
          `Objednávka ${cislo}`,
          `Zaplaceno ${castka}, ${datum(new Date(s.created * 1000))}`,
          konec ? `Další platba ${datum(new Date(konec * 1000))}, strhne se sama ze stejné karty` : 'Další platba se strhne sama za měsíc ze stejné karty',
        ].join('\n') },
        { nadpis: 'Zrušit koučink nebo změnit kartu', text: `Kdykoliv tady: ${OSTRY_WEB}/predplatne\nKoučink pak doběhne do konce zaplaceného měsíce a nic dalšího se nestrhne.` },
        { nadpis: 'Odstoupit od smlouvy', text: `Do 14 dnů od objednání tady: ${OSTRY_WEB}/odstoupeni-od-smlouvy/\nVrátím ti celou částku.` },
        'Kdyby cokoliv, odpověz na tenhle e-mail nebo zavolej na 731 613 480.',
        'Těším se na naši spolupráci.\nAdam Jirsa\nosobní trenér a výživový poradce',
        { drobne: 'OBCHODNÍ PODMÍNKY K TVÉ OBJEDNÁVCE\n\n' + await textPodminek() },
      ]),
    }),
    posli({
      komu: ADAM, klic: s.id + '-adam', odWebu: true, odpoved: email, predmet: `${zk}Zaplaceno: ${jmeno || email}, online koučink`,
      text: [
        `${jmeno || 'Nový klient'} má zaplacený první měsíc online koučinku (${castka}).`, '',
        `Telefon: ${m.telefon || 'chybí'}`, `E-mail: ${email}`, `Objednávka: ${cislo}`, '',
        ...(ucet ? [
          ...(dotaznik.cil ? [`Cíl: ${dotaznik.cil}`] : []), ...(dotaznik.uroven ? [`Jak je na tom: ${dotaznik.uroven}`] : []),
          'Teď si zakládá účet v aplikaci a vyplní tam oba dotazníky. Až je budeš mít, dáme ti vědět.',
          `Kde to zrovna je, vidíš tady: ${zona.ADRESA}/admin/klienti`, '',
          'Web slibuje, že se ozveš do 24 hodin, tak mu napiš, i kdyby dotazníky ještě chyběly.', '',
        ] : ['Web slibuje, že se ozveš do 24 hodin. Cíl a zkušenosti máš v e-mailu „Nová poptávka z webu“ od stejného člověka.', '']),
        'Peníze a doklady jsou ve Stripe. Když odpovíš na tenhle e-mail, píšeš rovnou klientovi.',
      ].join('\n'),
    }),
    pozvanka && zona.rekni({ pozvanka }),
  ]);
  if (!klient || !adam) { console.error(`[platba] potvrzení neodešlo (klient ${klient}, Adam ${adam}), ${s.id}`); return { stav: 'zaplaceno', odeslano: false, ucet }; }
  await stripe('POST', '/v1/checkout/sessions/' + encodeURIComponent(s.id), { 'metadata[potvrzeno]': new Date().toISOString() })
    .catch((e) => console.error('[platba] značka potvrzení:', e.message));
  return { stav: 'zaplaceno', odeslano: true, ucet };
}
async function konecPredplatneho(id) {
  const p = await stripe('GET', '/v1/subscriptions/' + encodeURIComponent(id));
  if (p.status !== 'canceled') return true;
  const m = p.metadata || {}, vAplikaci = zona.jede && !!m.cislo;
  const zavreno = vAplikaci && await zona.rekni({ konec: zona.zasifruj({ konec: m.cislo }) });
  const odeslano = await posli({
    komu: ADAM, klic: p.id + '-konec', odWebu: true, predmet: `Konec koučinku: ${m.jmeno || p.id}`,
    text: [`${m.jmeno || 'Klient'} má ukončené předplatné online koučinku a další měsíc už se nestrhne.`, '',
      `Telefon: ${m.telefon || 'chybí'}`, `Objednávka: ${m.cislo || p.id}`, '', zavreno ? 'Přístup do aplikace se zavřel sám. Kdo s tebou trénuje i osobně, tomu zůstal.' : vAplikaci ? 'Přístup do aplikace se zavře sám, jakmile se s ní web spojí.' : 'Přístup do klientské zóny můžeš vypnout.'].join('\n'),
  });
  return odeslano && (zavreno || !vAplikaci);         // ne = Stripe to pošle znovu, dokud aplikace účet nezavře
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = new URL(req.url, OSTRY_WEB).searchParams;
  const presmeruj = (kam) => { res.setHeader('Location', kam); return res.status(302).end(); };
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'POST' && !q.has('stripe')) {
    const v = await zacniPlatbu(req);
    return res.status(v.kod).json(v.url ? { ok: true, url: v.url } : { ok: false, chyba: v.chyba });
  }
  const navod = '/online-koucink/podminky/#zruseni';
  if (!jedeStripe) return q.has('sprava') ? presmeruj(navod) : res.status(503).json({ ok: false, chyba: 'bez-klice' });
  try {
    if (req.method === 'GET' && q.has('sprava')) return presmeruj(await najdiSpravu().catch((e) => { console.error('[platba]', e.message); return navod; }));
    if (req.method === 'GET') {
      const id = String(q.get('id') || '');
      if (!/^cs_(test|live)_[A-Za-z0-9]{10,}$/.test(id)) return res.status(400).json({ ok: false, chyba: 'id' });
      if (mocDotazu(ipZ(req))) return res.status(429).json({ ok: false, chyba: 'limit' });
      const { stav, ucet } = await potvrd(id);
      return res.status(200).json({ ok: true, stav, ucet: ucet || undefined });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false });
    const u = telo(req), o = (u.data && u.data.object) || {};
    let hotovo = true;
    if (/^checkout\.session\./.test(u.type) && /^cs_(test|live)_/.test(o.id)) hotovo = (await potvrd(o.id)).odeslano;
    else if (u.type === 'customer.subscription.deleted' && /^sub_/.test(o.id)) hotovo = await konecPredplatneho(o.id);
    return res.status(hotovo ? 200 : 500).json({ ok: hotovo });      // 500 = Stripe to za chvíli pošle znovu
  } catch (e) {
    console.error('[platba]', e && e.message);
    return res.status(502).json({ ok: false, chyba: 'stripe' });
  }
};
