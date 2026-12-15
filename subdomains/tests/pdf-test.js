/* Builds the ZUGFeRD PDF of every sample in Chromium and writes it to the given folder. */
const path = require('path'); const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve.js'); const samples = require('./samples.js');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const srv = await serve(path.join(__dirname, '../../dist/subdomains/rechnung'), 4391);
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto('http://localhost:4391/vendor/LICENSES.md');
  for (const s of ['vendor/pdf-lib.min.js', 'vendor/fontkit.umd.min.js', 'vendor/qrcode.js', 'js/doc-helpers.js', 'js/rechnung-core.js', 'js/rechnung-pdf.js']) await p.addScriptTag({ url: '/' + s });
  for (const [k, inv] of Object.entries(samples)) {
    if (k === 'standard') { inv.items = inv.items.concat(Array.from({ length: 28 }, (_, i) => ({ desc: `Zusatzleistung ${i + 1} mit etwas längerer Beschreibung, die umbrechen muss, damit wir den Zeilenumbruch prüfen`, qty: 1, unit: 'LS', price: 10, vat: 19 }))); }
    const b64 = await p.evaluate(async (inv) => { const u = await RechnungPdf.build(inv); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); }, inv);
    fs.writeFileSync(path.join(out, k + '.pdf'), Buffer.from(b64, 'base64'));
    console.log(k, Math.round(Buffer.from(b64, 'base64').length / 1024) + ' KB');
  }
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
