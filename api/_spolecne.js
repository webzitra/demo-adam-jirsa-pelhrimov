// Společné pro platbu a odstoupení od smlouvy: e-maily přes Resend, pražský čas, omezení počtu pokusů.
// Podtržítko v názvu = Vercel z toho nedělá samostatnou funkci.
const ODESILATEL = process.env.RESEND_FROM_EMAIL || 'Adam Jirsa <adam@mail.webzitra.cz>';
const ADAM = process.env.REPLY_TO_EMAIL || 'jirsafitness@gmail.com';
const RESEND = process.env.RESEND_API_URL || 'https://api.resend.com/emails';

// klic = stejný e-mail se stejným klíčem Resend pošle do 24 hodin jen jednou (stránka i Stripe hlásí platbu naráz)
async function posli({ komu, predmet, text, odpoved, klic, odWebu }) {
  const tajny = process.env.RESEND_API_KEY;
  if (!tajny) { console.error('[e-mail] chybí RESEND_API_KEY, neodesláno:', predmet); return false; }
  const adresa = (/<([^>]+)>/.exec(ODESILATEL) || [, ODESILATEL])[1];
  try {
    const r = await fetch(RESEND, {
      method: 'POST',
      headers: Object.assign({ Authorization: `Bearer ${tajny}`, 'Content-Type': 'application/json' }, klic ? { 'Idempotency-Key': klic } : {}),
      body: JSON.stringify({ from: odWebu ? `Web adamjirsa.cz <${adresa}>` : ODESILATEL, to: [komu], reply_to: odpoved || ADAM, subject: predmet, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (r.status === 409 && klic) return true;          // stejná zpráva už odešla nebo se zrovna odesílá
    if (!r.ok) console.error('[e-mail] Resend odmítl:', r.status, (await r.text()).slice(0, 300));
    return r.ok;
  } catch (e) {
    console.error('[e-mail] Resend nedostupný:', e && e.message);
    return false;
  }
}

const datum = (d) => new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Europe/Prague' }).format(d);
const casCesky = (d) => new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'Europe/Prague' }).format(d);
const jeEmail = (s) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);

// kolik pokusů za hodinu z jedné adresy (platí v rámci jedné běžící funkce, proti bezmyšlenkovitému klikání stačí)
function hlidac(pokusu, zaMs = 3600e3) {
  const mapa = new Map();
  return (kdo) => {
    const ted = Date.now();
    const nedavne = (mapa.get(kdo) || []).filter((t) => ted - t < zaMs);
    nedavne.push(ted);
    if (mapa.size > 5000) mapa.clear();
    mapa.set(kdo, nedavne);
    return nedavne.length > pokusu;
  };
}
const ipZ = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'neznama';

function telo(req) {
  let b;
  try { b = req.body; } catch (e) { return {}; }       // Vercel při neplatném JSON vyhodí chybu až při čtení
  if (Buffer.isBuffer(b)) b = b.toString('utf8');
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  return b && typeof b === 'object' ? b : {};
}
const pole = (b, k, max) => String(b[k] == null ? '' : b[k]).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

module.exports = { ADAM, posli, datum, casCesky, jeEmail, hlidac, ipZ, telo, pole };
