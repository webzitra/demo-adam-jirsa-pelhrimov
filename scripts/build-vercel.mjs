// Build pro Vercel: do dist/ zkopíruje jen veřejné soubory webu.
// Zdrojáky funkcí (netlify/, api/), node_modules a konfigurace se nenasazují jako statické soubory.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const OUT = 'dist';
const PUBLIC_DIRS = ['admin', 'css', 'fonts', 'img', 'js', 'online-koucink', 'video', 'zona'];
const PUBLIC_ROOT_EXT = new Set(['.html', '.txt', '.xml', '.ico', '.png', '.svg', '.webmanifest']);

rmSync(OUT, { recursive: true, force: true });

for (const dir of PUBLIC_DIRS) {
  if (existsSync(dir)) cpSync(dir, join(OUT, dir), { recursive: true, filter: (src) => !src.endsWith('.DS_Store') });
}
for (const file of readdirSync('.')) {
  if (statSync(file).isFile() && PUBLIC_ROOT_EXT.has(extname(file))) cpSync(file, join(OUT, file));
}

// Náhled (ne ostrý web): formuláře se tváří, že odeslaly, ale nic neodejde. Zkoušení tak Adamovi nechodí jako poptávky.
if (process.env.VERCEL_ENV === 'preview') {
  const zkouska = `<script>(function(){var F=window.fetch;window.fetch=function(u){if(!/\\/api\\/(client-leads|potvrzeni)/.test(String(u&&u.url||u)))return F.apply(this,arguments);`
    + `return new Promise(function(ok){setTimeout(function(){ok(new Response(JSON.stringify({success:true,ok:true,odeslano:true}),{status:200,headers:{'Content-Type':'application/json'}}))},600)})}})()</script>`;
  for (const stranka of ['index.html', 'online-koucink/index.html']) {
    const cesta = join(OUT, stranka);
    writeFileSync(cesta, readFileSync(cesta, 'utf8').replace('<head>', '<head>' + zkouska));
  }
  console.log('náhled: formuláře nic neodesílají');
}

console.log('dist/:', readdirSync(OUT).join(', '));
