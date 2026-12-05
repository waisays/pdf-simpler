/*
 * End-to-end test: starts the server, opens every tool in Chromium,
 * feeds it generated files and checks that a valid result comes out.
 *   npm test            (needs Playwright + Chromium installed)
 *   LANGS=de,en,ar npm test
 */
const { chromium } = require('playwright');
const app = require('../server');

const PORT = 3999;
const BASE = `http://localhost:${PORT}`;

// Builds fixtures inside the page with the same libraries the app uses.
async function makeFixtures(page) {
  return page.evaluate(async () => {
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
    async function pdf(pages, label) {
      const d = await PDFDocument.create();
      const f = await d.embedFont(StandardFonts.Helvetica);
      for (let i = 1; i <= pages; i++) {
        const p = d.addPage([595, 842]);
        p.drawText(`${label} Seite ${i} – Größe Übung`, { x: 60, y: 760, size: 26, font: f, color: rgb(0.1, 0.1, 0.4) });
        p.drawText('Dies ist ein Absatz mit etwas Text, der in Word umgewandelt werden soll.', { x: 60, y: 700, size: 12, font: f });
      }
      return d;
    }
    const a = await (await pdf(3, 'Dokument A')).save();
    const b = await (await pdf(2, 'Dokument B')).save();
    const encDoc = await pdf(1, 'Geheim');
    encDoc.encrypt({ userPassword: 'test1234', ownerPassword: 'test1234' });
    const enc = await encDoc.save();
    const c = document.createElement('canvas'); c.width = 900; c.height = 300;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 300); x.fillStyle = '#000'; x.font = 'bold 64px Arial'; x.fillText('Hallo Welt 2026', 40, 170);
    const png = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer());
    const jpg = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
    return { a: b64(a), b: b64(b), enc: b64(enc), png: b64(png), jpg: b64(jpg) };
  });
}

const F = {};
const file = (name, mimeType, key) => ({ name, mimeType, buffer: F[key] });

const CASES = [
  { id: 'merge-pdf', files: () => [file('a.pdf', 'application/pdf', 'a'), file('b.pdf', 'application/pdf', 'b'), file('bild.png', 'image/png', 'png')], expect: { pdfPages: 6 } },
  { id: 'split-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { files: 2 } },
  { id: 'organize-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => { await p.waitForSelector('.page-card .thumb'); await p.click('.page-card[data-pos="0"] button[title]:nth-child(4)'); }, expect: { pdfPages: 2 } },
  { id: 'rotate-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3 } },
  { id: 'delete-pages', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => { await p.click('.page-card[data-pos="1"]'); }, expect: { pdfPages: 2 } },
  { id: 'extract-pages', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => { await p.click('.page-card[data-pos="0"]'); await p.click('.page-card[data-pos="2"]'); }, expect: { pdfPages: 2 } },
  { id: 'compress-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3 } },
  { id: 'sign-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => {
    await p.waitForSelector('#sig-dialog[open]');
    const box = await p.locator('#sig-pad').boundingBox();
    await p.mouse.move(box.x + 30, box.y + 120); await p.mouse.down();
    for (let i = 0; i < 20; i++) await p.mouse.move(box.x + 30 + i * 15, box.y + 120 + Math.sin(i) * 40);
    await p.mouse.up();
    await p.click('#sig-use');
    await p.click('.placer-canvas', { position: { x: 200, y: 300 } });
  }, expect: { pdfPages: 3 } },
  { id: 'add-text', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => {
    await p.waitForSelector('.placer-canvas');
    await p.fill('#opt-text', 'Müller GmbH – Größe ✓ Привет');
    await p.click('.placer-canvas', { position: { x: 100, y: 100 } });
  }, expect: { pdfPages: 3 } },
  { id: 'watermark-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3 } },
  { id: 'page-numbers', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3 } },
  { id: 'crop-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3 } },
  { id: 'edit-metadata', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => { await p.fill('#opt-title', 'Mein Titel'); }, expect: { pdfPages: 3 } },
  { id: 'protect-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => { await p.fill('#opt-password', 'geheim12'); await p.fill('#opt-password2', 'geheim12'); }, expect: { encrypted: 'geheim12' } },
  { id: 'unlock-pdf', files: () => [file('enc.pdf', 'application/pdf', 'enc')], before: async (p) => { await p.fill('#opt-password', 'test1234'); }, expect: { pdfPages: 1 } },
  { id: 'pdf-to-word', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { minBytes: 500, saveAs: 'docx' } },
  { id: 'pdf-to-jpg', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { files: 3 } },
  { id: 'pdf-to-png', files: () => [file('b.pdf', 'application/pdf', 'b')], expect: { files: 2 } },
  { id: 'pdf-to-text', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { text: 'Dokument A' } },
  { id: 'jpg-to-pdf', files: () => [file('x.jpg', 'image/jpeg', 'jpg'), file('y.png', 'image/png', 'png')], expect: { pdfPages: 2 } },
  { id: 'word-to-pdf', files: () => [{ name: 'brief.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: F.docx }], expect: { pdfPages: 1 } },
  { id: 'text-to-pdf', files: null, before: async (p) => { await p.fill('#opt-text', 'Hallo Welt!\nZeile zwei mit Umlauten: äöüß ÄÖÜ €'); }, expect: { pdfPages: 1 } },
  { id: 'image-to-text', files: () => [file('t.png', 'image/png', 'png')], expect: { text: 'Hallo' }, slow: true },
  { id: 'ocr-pdf', files: () => [file('b.pdf', 'application/pdf', 'b')], expect: { pdfPages: 2 }, slow: true },
  { id: 'compress-image', files: () => [file('t.png', 'image/png', 'png')], expect: { minBytes: 100 } },
  { id: 'convert-image', files: () => [file('t.png', 'image/png', 'png')], before: async (p) => { await p.selectOption('#opt-format', 'webp'); }, expect: { minBytes: 100 } },
  { id: 'resize-image', files: () => [file('t.png', 'image/png', 'png'), file('x.jpg', 'image/jpeg', 'jpg')], expect: { files: 2 } },
];

async function run() {
  const server = app.listen(PORT);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(`${BASE}/tool.html?t=merge-pdf`);
  const fx = await makeFixtures(page);
  for (const [k, v] of Object.entries(fx)) F[k] = Buffer.from(v, 'base64');

  const results = [];
  for (const c of CASES) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(c.id)) continue;
    errors.length = 0;
    const t0 = Date.now();
    try {
      await page.goto(`${BASE}/tool.html?t=${c.id}`);
      await page.waitForSelector('body.ready');
      if (c.files) await page.setInputFiles('#file-input', c.files());
      await page.waitForSelector('#process-btn');
      if (c.before) await c.before(page);
      await page.click('#process-btn');
      await page.waitForSelector('#stage-result:not([hidden]), .alert.error', { timeout: c.slow ? 120000 : 30000 });
      const err = await page.$('.alert.error');
      if (err) throw new Error('UI error: ' + (await err.textContent()));
      const info = await page.evaluate(async (exp) => {
        const links = [...document.querySelectorAll('#result-box a[download]')];
        const out = { count: links.length, names: links.map((a) => a.download) };
        const text = document.querySelector('.text-out');
        out.text = text ? text.value : '';
        const files = document.querySelectorAll('#result-box .file-list li').length;
        out.files = files || links.length;
        const first = links[0];
        if (first) {
          const buf = new Uint8Array(await (await fetch(first.href)).arrayBuffer());
          out.bytes = buf.length;
          if (first.download.endsWith('.pdf')) {
            try {
              const d = exp.encrypted ? await PDFLib.PDFDocument.load(buf, { password: exp.encrypted }) : await PDFLib.PDFDocument.load(buf);
              out.pages = d.getPageCount();
            } catch (e) { out.pdfError = String(e.message || e); }
            if (exp.encrypted) { try { await PDFLib.PDFDocument.load(buf); out.openWithoutPw = true; } catch (e) { out.openWithoutPw = false; } }
          }
          if (exp.saveAs) { let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); out.b64 = btoa(s); }
        }
        return out;
      }, c.expect);
      const e = c.expect;
      if (e.pdfPages != null && info.pages !== e.pdfPages) throw new Error(`expected ${e.pdfPages} pages, got ${info.pages} ${info.pdfError || ''}`);
      if (e.files != null && info.files !== e.files) throw new Error(`expected ${e.files} files, got ${info.files}`);
      if (e.text && !info.text.includes(e.text)) throw new Error(`text missing "${e.text}": ${info.text.slice(0, 80)}`);
      if (e.minBytes && !(info.bytes >= e.minBytes)) throw new Error(`output too small: ${info.bytes}`);
      if (e.encrypted && (info.pdfError || info.openWithoutPw)) throw new Error(`encryption check failed ${info.pdfError || 'opens without password'}`);
      if (e.saveAs === 'docx') F.docx = Buffer.from(info.b64, 'base64');
      const hard = errors.filter((x) => !/favicon|Download the React DevTools/i.test(x));
      if (hard.length) throw new Error('console: ' + hard.join(' | '));
      results.push({ id: c.id, ok: true, ms: Date.now() - t0, out: info.names.slice(0, 2).join(', ') });
    } catch (err) {
      results.push({ id: c.id, ok: false, ms: Date.now() - t0, err: err.message.split('\n')[0] });
    }
  }

  // i18n smoke test: each language renders the home page without missing keys.
  for (const lang of (process.env.LANGS || 'de,en,fr,es,it,tr,pl,ar').split(',')) {
    errors.length = 0;
    await page.goto(`${BASE}/?lang=${lang}`);
    await page.waitForSelector('body.ready');
    const missing = await page.evaluate(() => [...document.querySelectorAll('.tool-card strong, .tool-card small, h1, h2, .tab')].map((x) => x.textContent).filter((s) => /^(tool|cat|home)\./.test(s)));
    const dir = await page.evaluate(() => document.documentElement.dir);
    results.push({ id: `i18n:${lang}`, ok: !missing.length && !errors.length, err: missing.slice(0, 3).join(',') + errors.join('|'), out: `dir=${dir}` });
  }

  await browser.close();
  server.close();
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? '✔' : '✘'} ${r.id.padEnd(16)} ${r.ms != null ? String(r.ms).padStart(6) + 'ms' : ''}  ${r.ok ? r.out || '' : r.err}`);
  }
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}

run().catch((e) => { console.error(e); process.exit(1); });
