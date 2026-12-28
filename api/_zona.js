// Klientská aplikace (zona.adamjirsa.cz): odkaz na založení účtu po zaplacení a zprávy z webu do aplikace.
// Odkaz čte aplikace v lib/pozvanka.ts (repo adamjirsa-next), proto mají oba projekty ve Vercelu stejný ZONA_KLIC.
// Bez ZONA_KLIC se nic nerozbije: klient dostane potvrzení bez odkazu a Adam ho do aplikace přidá sám.
const crypto = require('node:crypto');
const ADRESA = (process.env.ZONA_URL || 'https://zona.adamjirsa.cz').replace(/\/$/, '');
const TAJNY = process.env.ZONA_KLIC || '';
const otisk = (ucel) => crypto.createHash('sha256').update(ucel + TAJNY).digest();

function zasifruj(data) {                             // iv se počítá z obsahu: stejná objednávka = stejný odkaz, takže Resend pozná, že e-mail už odešel
  const text = JSON.stringify(data);
  const iv = crypto.createHmac('sha256', otisk('iv:')).update(text).digest().subarray(0, 12);
  const c = crypto.createCipheriv('aes-256-gcm', otisk('pozvanka:'), iv);
  const telo = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), telo]).toString('base64url');
}
function rozsifruj(token) {
  try {
    const b = Buffer.from(String(token || ''), 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', otisk('pozvanka:'), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch (e) { return null; }
}

const pozvanka = ({ email, jmeno, telefon, cislo, cil, uroven, od }) => TAJNY ? zasifruj({
  e: email, j: jmeno || undefined, t: telefon || undefined, o: cislo, c: cil || undefined, u: uroven || undefined, x: od + 30 * 86400,      // platí 30 dní
}) : null;
const odkaz = (token) => token ? `${ADRESA}/vitej/${token}` : null;

// Aplikace si klienta založí nebo mu na konci předplatného zavře účet. Když zrovna neodpovídá, nákup to nezdrží:
// klient se založí i tím, že otevře odkaz.
async function rekni(telo) {
  if (!TAJNY) return false;
  try {
    const r = await fetch(ADRESA + '/api/novy-klient', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo), signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) console.error('[zóna] odmítla:', r.status);
    return r.ok && !!(await r.json()).ok;
  } catch (e) { console.error('[zóna] neodpovídá:', e && e.message); return false; }
}

module.exports = { jede: !!TAJNY, ADRESA, zasifruj, rozsifruj, pozvanka, odkaz, rekni };
