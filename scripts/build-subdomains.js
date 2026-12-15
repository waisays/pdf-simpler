/* Builds the static sub-domain sites into dist/subdomains/<name>/:
 * the site's own files + subdomains/shared (css, js, vendor) + the PDF libraries from frontend/vendor.
 * Usage: node scripts/build-subdomains.js [name ...]   (default: every site)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'subdomains');
const OUT = path.join(ROOT, 'dist', 'subdomains');
const SITES = ['rechnung', 'lebenslauf'];
const BASE = (name) => `https://${name}.pdfsimpler.com`;
const FROM_MAIN = ['pdf-lib.min.js', 'fontkit.umd.min.js', 'pdf.min.mjs', 'pdf.worker.min.mjs', 'fonts/DejaVuSans.ttf', 'fonts/DejaVuSans-Bold.ttf'];

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name); const b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
}

const version = Date.now().toString(36);
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : SITES) {
  const out = path.join(OUT, name);
  fs.rmSync(out, { recursive: true, force: true });
  copyDir(path.join(SRC, name), out);
  copyDir(path.join(SRC, 'shared', 'css'), path.join(out, 'css'));
  copyDir(path.join(SRC, 'shared', 'js'), path.join(out, 'js'));
  copyDir(path.join(SRC, 'shared', 'vendor'), path.join(out, 'vendor'));
  copyDir(path.join(SRC, 'shared', 'static'), out);
  for (const f of FROM_MAIN) {
    fs.mkdirSync(path.dirname(path.join(out, 'vendor', f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'frontend', 'vendor', f), path.join(out, 'vendor', f));
  }
  // partials: <!--@include name--> → _partials/name.html; cache busting for our own css/js
  const partials = path.join(out, '_partials');
  for (const file of walk(out).filter((f) => f.endsWith('.html') && !f.startsWith(partials))) {
    const html = fs.readFileSync(file, 'utf8')
      .replace(/<!--@include ([\w-]+)-->/g, (_, n) => fs.readFileSync(path.join(partials, n + '.html'), 'utf8').trim())
      .replace(/((?:href|src)="\/(?:css|js)\/[^"?]+\.(?:css|js))"/g, `$1?v=${version}"`);
    fs.writeFileSync(file, html);
  }
  fs.rmSync(partials, { recursive: true, force: true });
  // Markdown version of the homepage for agents (served for Accept: text/markdown)
  if (fs.existsSync(path.join(out, 'llms.txt')) && !fs.existsSync(path.join(out, 'index.md'))) fs.copyFileSync(path.join(out, 'llms.txt'), path.join(out, 'index.md'));
  // sitemap.xml from the pages (404 and noindex pages left out)
  const today = new Date().toISOString().slice(0, 10);
  const urls = walk(out).filter((f) => f.endsWith('.html') && !/noindex/.test(fs.readFileSync(f, 'utf8').slice(0, 3000)))
    .map((f) => '/' + path.relative(out, f).split(path.sep).join('/').replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, ''))
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
  fs.writeFileSync(path.join(out, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map((u) => `  <url><loc>${BASE(name)}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') + '\n</urlset>\n');
  console.log('built', path.relative(ROOT, out));
}
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
