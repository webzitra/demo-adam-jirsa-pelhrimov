// Odstoupení od smlouvy tlačítkem (§ 1830a občanského zákoníku, od 1. 1. 2027 povinné). Postup podle sady wz-web-kit/recepty/odstoupeni.
// Skutečné odstoupení se nesmí ztratit: podezřelé odeslání se jen označí, Adam ho dostane a potvrdí ručně.
// Automatické potvrzení se u něj neposílá, aby formulář nešlo zneužít k rozesílání zpráv na cizí adresy.
const { ADAM, posli, casCesky, jeEmail, hlidac, ipZ, telo, pole } = require('./_spolecne');

const mocPokusu = hlidac(6);
const mocNaAdresu = hlidac(3, 24 * 3600e3);
const maOdkaz = (s) => /(https?:\/\/|www\.|\.[a-z]{2,6}\/)/i.test(s);
const nahodnyText = (s) => /^[A-Za-z]{8,}$/.test(s) && (s.match(/[a-z][A-Z]/g) || []).length >= 2;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const b = telo(req);
  const jmeno = pole(b, 'jmeno', 120), smlouva = pole(b, 'smlouva', 300), email = pole(b, 'email', 160);
  if (!jmeno) return res.status(400).json({ ok: false, pole: 'jmeno', chyba: 'Vyplň prosím jméno.' });
  if (!smlouva) return res.status(400).json({ ok: false, pole: 'smlouva', chyba: 'Napiš prosím číslo objednávky nebo co máš objednané.' });
  if (!jeEmail(email)) return res.status(400).json({ ok: false, pole: 'email', chyba: 'Vyplň prosím e-mail, na který ti přijde potvrzení.' });
  if (mocPokusu(ipZ(req))) return res.status(429).json({ ok: false, chyba: `Moc pokusů za sebou. Napiš mi prosím na ${ADAM}.` });

  const podezreni = pole(b, 'kontrola_pole', 50) ? 'past na roboty'
    : nahodnyText(jmeno) ? 'nesmyslný text'
    : maOdkaz(`${jmeno} ${smlouva}`) ? 'odkaz v textu'
    : mocNaAdresu(email.toLowerCase()) ? 'víc než 3 odeslání na adresu za den' : '';

  const ted = new Date(), cas = casCesky(ted);
  const obsah = [`Odstupuji od smlouvy: ${smlouva}`, `Jméno: ${jmeno}`, `E-mail: ${email}`].join('\n');

  const potvrzeno = !podezreni && await posli({
    komu: email, predmet: 'Odstoupení od smlouvy jsem přijal',
    text: ['Ahoj,', '', `${cas} jsem přijal tvoje odstoupení od smlouvy:`, '', obsah, '', `Odesláno: ${cas} (${ted.toISOString()})`, '',
      'Peníze ti vrátím nejpozději do 14 dnů stejným způsobem, jakým přišly.', '',
      'Adam Jirsa, IČO 07816448', 'Nová Cerekev 182, 394 15 Nová Cerekev', '731 613 480'].join('\n'),
  });
  const oznameno = await posli({
    komu: ADAM, odWebu: true, odpoved: email,
    predmet: `${podezreni ? `[ověř a potvrď ručně: ${podezreni}] ` : ''}Odstoupení od smlouvy: ${jmeno}`,
    text: [obsah, '', `Odesláno: ${cas} (${ted.toISOString()})`,
      `Potvrzení klientovi odešlo: ${potvrzeno ? 'ano' : 'NE, pošli mu ho ručně i s obsahem, datem a časem odeslání'}`, '',
      'Co teď: do 14 dnů vrať peníze ve Stripe (Platby → najdi klienta → Vrátit platbu) a zruš mu předplatné, ať se nestrhne další měsíc.'].join('\n'),
  });
  console.info(`[odstoupení] ${cas}${podezreni ? ` · ${podezreni}` : ''} · potvrzení klientovi: ${potvrzeno ? 'ano' : 'ne'} · oznámení Adamovi: ${oznameno ? 'ano' : 'ne'} · smlouva: ${smlouva.slice(0, 60)}`);

  if (!oznameno && !potvrzeno) return res.status(502).json({ ok: false, chyba: `Odstoupení se nepodařilo odeslat. Napiš mi prosím na ${ADAM} nebo zavolej na 731 613 480.` });
  return res.status(200).json({ ok: true, cas, obsah, potvrzeno });
};
