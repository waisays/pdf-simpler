/* Builds every CV design, the cover letter and the cover sheet of the sample in Chromium. */
const path = require('path'); const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve.js'); const cv = require('./cv-sample.js');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const srv = await serve(path.join(__dirname, '../../dist/subdomains/lebenslauf'), 4394);
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto('http://localhost:4394/vendor/LICENSES.md');
  for (const s of ['vendor/pdf-lib.min.js', 'vendor/fontkit.umd.min.js', 'js/doc-helpers.js', 'js/lebenslauf-pdf.js']) await p.addScriptTag({ url: '/' + s });
  // a generated portrait photo (gradient) so the photo path is exercised
  const photo = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 800); gr.addColorStop(0, '#9bb'); gr.addColorStop(1, '#456'); g.fillStyle = gr; g.fillRect(0, 0, 600, 800); g.fillStyle = '#eed'; g.beginPath(); g.arc(300, 300, 140, 0, 7); g.fill(); g.fillRect(130, 520, 340, 300); return c.toDataURL('image/jpeg', 0.85); });
  cv.person.photo = photo;
  const run = async (fn, data, name) => {
    const b64 = await p.evaluate(async ([fn, data]) => { const u = await LebenslaufPdf[fn](data); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); }, [fn, data]);
    fs.writeFileSync(path.join(out, name), Buffer.from(b64, 'base64')); console.log(name, Math.round(b64.length * 0.75 / 1024) + ' KB');
  };
  for (const t of ['modern', 'klassisch', 'kompakt']) await run('buildCv', Object.assign({}, cv, { template: t }), `cv-${t}.pdf`);
  await run('buildLetter', cv, 'anschreiben.pdf');
  await run('buildCover', cv, 'deckblatt.pdf');
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
