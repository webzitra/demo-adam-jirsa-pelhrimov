// Potvrzení dotazníku z online koučinku (Adam ve videu slibuje: „Během chvilky ti dorazí do e-mailu potvrzení“).
// Pevný text, žádný obsah od návštěvníka kromě křestního jména → nedá se zneužít k rozesílání vlastních zpráv.
// Bez RESEND_API_KEY (náhledy) nic neposílá a vrátí odeslano: false.
const LIMIT = new Map(); // IP → časy posledních odeslání (v rámci jedné instance funkce)
// Náhodná písmena („hBGAaqNEfUzOZywMC“) vyplňují roboti a přidávají cizí e-mail → potvrzení by chodilo lidem, kteří nic neposlali.
// Stejné pravidlo třídí i samotné poptávky (webzita-v2, packages/shared/src/forms/bot.ts).
const nahodnyText = (s) => /^[A-Za-z]{8,}$/.test(s) && (s.match(/[a-z][A-Z]/g) || []).length >= 3;

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const email = String(b.email || '').trim().slice(0, 200);
  const jmeno = String(b.jmeno || '').trim().slice(0, 80);
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return res.status(400).json({ ok: false, chyba: 'e-mail' });
  if (nahodnyText(jmeno)) return res.status(200).json({ ok: true, odeslano: false, duvod: 'robot' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'neznama';
  const ted = Date.now();
  const historie = (LIMIT.get(ip) || []).filter((t) => ted - t < 3600e3);
  if (historie.length >= 3) return res.status(429).json({ ok: false, chyba: 'limit' });
  historie.push(ted); LIMIT.set(ip, historie);

  const klic = process.env.RESEND_API_KEY;
  if (!klic) return res.status(200).json({ ok: true, odeslano: false, duvod: 'bez-klice' });

  const krestni = (jmeno.split(/\s+/)[0] || '').replace(/[^\p{L}\-]/gu, '').slice(0, 30);
  const text = [
    `Ahoj${krestni ? ' ' + krestni : ''},`,
    '',
    'díky za vyplnění dotazníku k online koučinku. Mám ho a do 24 hodin se ti ozvu, abychom se domluvili na vstupní konzultaci. Je zdarma a nezávazná.',
    '',
    'Kdyby tě mezitím cokoli napadlo, stačí odpovědět na tento e-mail.',
    '',
    'Těším se na naši spolupráci.',
    'Adam Jirsa',
    'osobní trenér a výživový poradce',
    'https://adamjirsa.cz/online-koucink/',
  ].join('\n');
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${klic}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || 'Adam Jirsa <adam@mail.webzitra.cz>',
        to: [email],
        reply_to: process.env.REPLY_TO_EMAIL || 'jirsafitness@gmail.com',
        subject: 'Dotazník mám, ozvu se ti do 24 hodin',
        text,
      }),
    });
    if (!r.ok) console.error('[potvrzeni] Resend odmítl:', r.status, await r.text());
    return res.status(200).json({ ok: true, odeslano: r.ok });
  } catch (e) {
    console.error('[potvrzeni] chyba:', e && e.message);
    return res.status(200).json({ ok: true, odeslano: false });
  }
};
