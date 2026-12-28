// Build pro Vercel: do dist/ zkopíruje jen veřejné soubory webu.
// Zdrojáky funkcí (netlify/, api/), node_modules a konfigurace se nenasazují jako statické soubory.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const OUT = 'dist';
const PUBLIC_DIRS = ['admin', 'css', 'fonts', 'img', 'js', 'odstoupeni-od-smlouvy', 'online-koucink', 'video', 'zona'];
const PUBLIC_ROOT_EXT = new Set(['.html', '.txt', '.xml', '.ico', '.png', '.svg', '.webmanifest']);

rmSync(OUT, { recursive: true, force: true });

for (const dir of PUBLIC_DIRS) {
  if (existsSync(dir)) cpSync(dir, join(OUT, dir), { recursive: true, filter: (src) => !src.endsWith('.DS_Store') });
}
for (const file of readdirSync('.')) {
  if (statSync(file).isFile() && PUBLIC_ROOT_EXT.has(extname(file))) cpSync(file, join(OUT, file));
}

// Náhled (ne ostrý web): formuláře, platba i odstoupení se jen předvedou. Nic neodejde, nic se nezaplatí a Stripe se přeskočí.
// Když má náhled ve Vercelu zkušební klíč sk_test_…, otevře se místo toho zkušební Stripe (karta 4242 4242 4242 4242).
if (process.env.VERCEL_ENV === 'preview') {
  const zkusebniStripe = (process.env.STRIPE_SECRET_KEY || '').startsWith('sk_test_');
  const predvest = zkusebniStripe ? 'client-leads|odstoupeni' : 'client-leads|platba|odstoupeni';
  const zkouska = `<script>(function(){var F=window.fetch;window.fetch=function(u,o){u=String(u&&u.url||u);if(!/\\/api\\/(${predvest})/.test(u))return F.apply(this,arguments);`
    + `var d={success:true,ok:true},b={};try{b=JSON.parse(o.body)}catch(e){}`
    + `if(/platba\\?id=/.test(u)){d.stav='zaplaceno';d.ucet='#co-bude-dal'}else if(/platba/.test(u))d.url='/online-koucink/dekuji/?platba=nahled';`
    + `else if(/odstoupeni/.test(u)){d.potvrzeno=true;d.cas=new Date().toLocaleString('cs-CZ');d.obsah='Odstupuji od smlouvy: '+b.smlouva+'\\nJméno: '+b.jmeno+'\\nE-mail: '+b.email}`
    + `return new Promise(function(ok){setTimeout(function(){ok(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}))},600)})}})()</script>`;
  for (const stranka of ['index.html', 'online-koucink/index.html', 'online-koucink/dekuji/index.html', 'odstoupeni-od-smlouvy/index.html']) {
    const cesta = join(OUT, stranka);
    writeFileSync(cesta, readFileSync(cesta, 'utf8').replace('<head>', '<head>' + zkouska));
  }
  console.log('náhled: formuláře nic neodesílají,', zkusebniStripe ? 'platí se na zkušebním Stripe' : 'platba se přeskočí');
}

console.log('dist/:', readdirSync(OUT).join(', '));
