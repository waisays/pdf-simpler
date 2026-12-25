/*
 * End-to-end test: starts the server, opens every tool in Chromium,
 * feeds it generated files and checks that a valid result comes out.
 *   npm test            (needs Playwright + Chromium installed)
 *   LANGS=de,en,ar npm test
 * With DB_* variables set (a disposable test database!) it also tests accounts,
 * the free quota, the paywall, pricing and admin pages.
 */
const { chromium } = require('playwright');

process.env.PDFS_NO_AUTOSTART = '1';
const { start } = require('../server');
const config = require('../server/config');
const db = require('../server/db');

const PORT = 3999;
const BASE = `http://localhost:${PORT}`;

// Builds fixtures inside the page with the same libraries the app uses.
async function makeFixtures(page) {
  return page.evaluate(async () => {
    await window.EngineReady;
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
    const fd = await PDFDocument.create();
    const fp = fd.addPage([595, 842]);
    const ff = fd.getForm();
    const tf = ff.createTextField('Name'); tf.addToPage(fp, { x: 60, y: 700, width: 250, height: 24 });
    const cb = ff.createCheckBox('Zustimmung'); cb.addToPage(fp, { x: 60, y: 650, width: 16, height: 16 });
    const form = await fd.save();
    const c = document.createElement('canvas'); c.width = 900; c.height = 300;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 300); x.fillStyle = '#000'; x.font = 'bold 64px Arial'; x.fillText('Hallo Welt 2026', 40, 170);
    const fd2 = await PDFDocument.create();
    const fp2 = fd2.addPage([595, 842]);
    const ff2 = fd2.getForm();
    const tf2 = ff2.createTextField('name'); tf2.addToPage(fp2, { x: 60, y: 700, width: 300, height: 24 });
    const cb2 = ff2.createCheckBox('agree'); cb2.addToPage(fp2, { x: 60, y: 650, width: 18, height: 18 });
    const form2 = await fd2.save();
    const png = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer());
    const jpg = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
    return { a: b64(a), b: b64(b), enc: b64(enc), png: b64(png), jpg: b64(jpg), form: b64(form), form2: b64(form2) };
  });
}

const F = {};
const tool = (p, m) => p.click(`.ed-tool[data-mode="${m}"]`);
async function clickFrac(p, x, y) { const b = await p.locator('.ed-canvas').boundingBox(); await p.mouse.click(b.x + x * b.width, b.y + y * b.height); }
async function dragFrac(p, x0, y0, x1, y1) {
  const b = await p.locator('.ed-canvas').boundingBox();
  await p.mouse.move(b.x + x0 * b.width, b.y + y0 * b.height); await p.mouse.down();
  await p.mouse.move(b.x + x1 * b.width, b.y + y1 * b.height, { steps: 6 }); await p.mouse.up();
}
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
  { id: 'edit-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => {
    await p.setViewportSize({ width: 1280, height: 1800 });
    await p.waitForSelector('.ed-canvas');
    await tool(p, 'text'); await clickFrac(p, 0.15, 0.3);
    await p.fill('#ed-text', 'Müller ✓ Größe');
    await tool(p, 'date'); await clickFrac(p, 0.15, 0.4);
    await tool(p, 'check'); await clickFrac(p, 0.5, 0.4);
    await tool(p, 'cover'); await dragFrac(p, 0.1, 0.5, 0.4, 0.55);
    await tool(p, 'ink'); await dragFrac(p, 0.1, 0.6, 0.5, 0.7);
    await tool(p, 'rect'); await dragFrac(p, 0.55, 0.6, 0.8, 0.7);
    await tool(p, 'ellipse'); await dragFrac(p, 0.55, 0.75, 0.8, 0.85);
    await tool(p, 'arrow'); await dragFrac(p, 0.1, 0.8, 0.4, 0.9);
    await tool(p, 'highlight'); await dragFrac(p, 0.08, 0.08, 0.9, 0.12);
    await tool(p, 'note'); await clickFrac(p, 0.9, 0.2); await p.fill('#ed-text', 'Bitte prüfen');
    const n = await p.locator('#placer-overlay [data-i]').count();
    if (n !== 10) throw new Error('expected 10 editor items, got ' + n);
    await p.click('#ed-undo'); await p.click('#ed-redo');
    await p.click('.ed-pagebar button[title="Leere Seite einfügen"]');
    await p.waitForFunction(() => /Seite 2 von 4/.test(document.querySelector('.ed-pageno').textContent));
    await p.waitForSelector('.ed-canvas');
    await tool(p, 'text'); await clickFrac(p, 0.2, 0.2); await p.fill('#ed-text', 'Neue Seite');
    await p.setViewportSize({ width: 1280, height: 720 });
  }, expect: { pdfPages: 4, pdfText: 'Müller' } },
  { id: 'edit-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => {
    await p.setViewportSize({ width: 1280, height: 1800 });
    await p.waitForSelector('.ed-canvas');
    await tool(p, 'edittext'); await clickFrac(p, 0.2, (842 - 768) / 842);
    await p.waitForSelector('.ed-item.text.editing');
    const txt = await p.textContent('.ed-item.text.editing');
    if (!/Dokument A Seite 1/.test(txt)) throw new Error('edit text picked: ' + txt);
    await p.keyboard.press('Control+A'); await p.keyboard.type('Neuer Titel');
    await p.keyboard.press('Escape');
    await tool(p, 'redact'); await dragFrac(p, 0.05, (842 - 716) / 842, 0.95, (842 - 694) / 842);
    await p.setViewportSize({ width: 1280, height: 720 });
  }, expect: { pdfPages: 3, pdfText: 'Neuer Titel', pdfTextNot: 'Absatz' } },
  { id: 'edit-pdf', files: () => [file('form.pdf', 'application/pdf', 'form')], before: async (p) => {
    await p.waitForSelector('#ed-w-0-0');
    await p.fill('#ed-w-0-0', 'Erika Mustermann');
    await p.check('#ed-w-1-0');
  }, expect: { pdfPages: 1, form: { Name: 'Erika Mustermann', Zustimmung: true } } },
  { id: 'watermark-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3 } },
  { id: 'page-numbers', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3 } },
  { id: 'crop-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3 } },
  { id: 'fill-form', noDb: true, files: () => [file('formular.pdf', 'application/pdf', 'form2')], before: async (p) => {
    await p.waitForSelector('.ff-page input[type="text"], .ff-page input:not([type])');
    await p.fill('.ff-page input[type="text"], .ff-page input:not([type])', 'Ayşe Müller');
    await p.check('.ff-page input[type="checkbox"]');
  }, expect: { pdfPages: 1, saveAs: 'filled' } },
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
  // ── Acrobat-style tools ──
  { id: 'insert-pages', files: () => [file('a.pdf', 'application/pdf', 'a'), file('b.pdf', 'application/pdf', 'b')], expect: { pdfPages: 5 } },
  { id: 'compare-pdf', files: () => [file('a.pdf', 'application/pdf', 'a'), file('b.pdf', 'application/pdf', 'b')], expect: { minBytes: 1000, pdfText: 'Dokument' } },
  { id: 'fill-sign', files: () => [file('form.pdf', 'application/pdf', 'form')], before: async (p) => {
    await p.waitForSelector('#ed-w-0-0');
    await p.fill('#ed-w-0-0', 'Max Muster');
    await p.check('#ed-w-1-0');
  }, expect: { pdfPages: 1, form: { Name: 'Max Muster', Zustimmung: true } } },
  { id: 'header-footer', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => { await p.fill('#opt-headerLeft', 'Akte 42'); }, expect: { pdfPages: 3, pdfText: '1 / 3' } },
  { id: 'bates-numbering', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { pdfPages: 3, pdfText: 'DOK-000001' } },
  { id: 'bates-numbering', files: () => [file('a.pdf', 'application/pdf', 'a'), file('b.pdf', 'application/pdf', 'b')], expect: { minBytes: 1000 } },
  { id: 'flatten-pdf', files: () => [file('form.pdf', 'application/pdf', 'form')], expect: { pdfPages: 1 } },
  { id: 'flatten-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => { await p.selectOption('#opt-mode', 'raster'); }, expect: { pdfPages: 3 } },
  { id: 'grayscale-pdf', files: () => [file('b.pdf', 'application/pdf', 'b')], expect: { pdfPages: 2 } },
  { id: 'redact-pdf', files: () => [file('a.pdf', 'application/pdf', 'a')], before: async (p) => { await p.fill('#opt-terms', 'Absatz'); }, expect: { pdfPages: 3, pdfTextNot: 'Absatz' } },
  { id: 'pdf-to-excel', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { minBytes: 500, saveAs: 'xlsx' } },
  { id: 'excel-to-pdf', files: () => [{ name: 'tabelle.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: F.xlsx }], expect: { pdfText: 'Dokument' } },
  { id: 'excel-to-pdf', files: () => [{ name: 'liste.csv', mimeType: 'text/csv', buffer: Buffer.from('Name;Betrag;Datum\nMüller;1.234,56;01.02.2026\nSchmidt;99,90;03.02.2026\n') }], expect: { pdfPages: 1, pdfText: 'Müller' } },
  { id: 'pdf-to-ppt', files: () => [file('a.pdf', 'application/pdf', 'a')], expect: { minBytes: 1000, saveAs: 'pptx' } },
  { id: 'ppt-to-pdf', files: () => [{ name: 'folien.pptx', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', buffer: F.pptx }], expect: { pdfPages: 3 } },
  { id: 'html-to-pdf', files: () => [{ name: 'seite.html', mimeType: 'text/html', buffer: Buffer.from('<!doctype html><html><head><title>Test</title><style>p{color:red}</style></head><body><h1>Überschrift Größe</h1><p>Ein Absatz mit <b>fettem</b> Text.</p><ul><li>Punkt eins</li><li>Punkt zwei</li></ul><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><script>alert(1)</script></body></html>') }], expect: { pdfPages: 1, pdfText: 'Überschrift' } },
  { id: 'scan-to-pdf', files: () => [file('x.jpg', 'image/jpeg', 'jpg'), file('y.png', 'image/png', 'png')], expect: { pdfPages: 2 } },
  { id: 'compress-image', files: () => [file('t.png', 'image/png', 'png')], expect: { minBytes: 100 } },
  { id: 'convert-image', files: () => [file('t.png', 'image/png', 'png')], before: async (p) => { await p.selectOption('#opt-format', 'webp'); }, expect: { minBytes: 100 } },
  { id: 'resize-image', files: () => [file('t.png', 'image/png', 'png'), file('x.jpg', 'image/jpeg', 'jpg')], expect: { files: 2 } },
];

async function run() {
  if (config.dbConfigured) { config.freeLimit = 10000; config.requireSignup = false; } // tool cases run as guests without paywall
  const server = await start(PORT);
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
    if (c.noDb && config.dbConfigured) continue; // needs an account + form quota with a DB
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
              if (exp.form) { out.form = {}; for (const f of d.getForm().getFields()) out.form[f.getName()] = f.getText ? f.getText() : f.isChecked ? f.isChecked() : null; }
              if (exp.pdfText || exp.pdfTextNot) { const doc = await Engine.openPdfjs(new Blob([buf])); const tc = await (await doc.getPage(1)).getTextContent(); out.pdfText = tc.items.map((i) => i.str).join(' '); }
            } catch (e) { out.pdfError = String(e.message || e); }
            if (exp.encrypted) { try { await PDFLib.PDFDocument.load(buf); out.openWithoutPw = true; } catch (e) { out.openWithoutPw = false; } }
          }
          if (exp.saveAs) { let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); out.b64 = btoa(s); }
        }
        return out;
      }, c.expect);
      const e = c.expect;
      if (e.pdfPages != null && info.pages !== e.pdfPages) throw new Error(`expected ${e.pdfPages} pages, got ${info.pages} ${info.pdfError || ''}`);
      if (e.form) for (const [k, v] of Object.entries(e.form)) if (!info.form || info.form[k] !== v) throw new Error(`form ${k}: ${JSON.stringify(info.form)}`);
      if (e.pdfTextNot && (info.pdfText || '').includes(e.pdfTextNot)) throw new Error(`pdf text should not contain "${e.pdfTextNot}"`);
      if (e.pdfText && !(info.pdfText || '').includes(e.pdfText)) throw new Error(`pdf text missing "${e.pdfText}": ${(info.pdfText || info.pdfError || '').slice(0, 80)}`);
      if (e.files != null && info.files !== e.files) throw new Error(`expected ${e.files} files, got ${info.files}`);
      if (e.text && !info.text.includes(e.text)) throw new Error(`text missing "${e.text}": ${info.text.slice(0, 80)}`);
      if (e.minBytes && !(info.bytes >= e.minBytes)) throw new Error(`output too small: ${info.bytes}`);
      if (e.encrypted && (info.pdfError || info.openWithoutPw)) throw new Error(`encryption check failed ${info.pdfError || 'opens without password'}`);
      if (e.saveAs) { F[e.saveAs] = Buffer.from(info.b64, 'base64'); if (process.env.E2E_DUMP) require('fs').writeFileSync(require('path').join(process.env.E2E_DUMP, 'out.' + e.saveAs), F[e.saveAs]); }
      if (e.saveAs === 'filled') {
        const v = await page.evaluate(async (b64) => {
          const d = await PDFLib.PDFDocument.load(Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)));
          const f = d.getForm(); return [f.getTextField('name').getText(), f.getCheckBox('agree').isChecked()];
        }, info.b64);
        if (v[0] !== 'Ayşe Müller' || v[1] !== true) throw new Error('filled values ' + JSON.stringify(v));
      }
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

  // Account pages render in every language.
  for (const lang of (process.env.LANGS || 'de,en,fr,es,it,tr,pl,ar').split(',')) {
    await page.goto(`${BASE}/pricing.html?lang=${lang}`);
    await page.waitForSelector('body.ready');
    const raw = await page.evaluate(() => [...document.querySelectorAll('h1, h2, button, .ticks li, label span, .nav-right a')].map((x) => x.textContent.trim()).filter((s) => /^(auth|pricing|nav|quota|account|footer)\.[\w.]+$/.test(s)));
    results.push({ id: `pricing:${lang}`, ok: !raw.length, err: raw.slice(0, 3).join(',') });
  }

  await seoTests(browser, results);
  if (config.dbConfigured) await saasTests(browser, results);
  else console.log('(no DB_* variables – account/quota tests skipped)');

  await browser.close();
  server.close();
  await db.close();
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? '✔' : '✘'} ${r.id.padEnd(16)} ${r.ms != null ? String(r.ms).padStart(6) + 'ms' : ''}  ${r.ok ? r.out || '' : r.err}`);
  }
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}

/** Accounts, quota, paywall, pricing, admin – against a disposable test database. */
async function saasTests(browser, results) {
  const step = async (id, fn) => {
    const t0 = Date.now();
    try { const out = await fn(); results.push({ id, ok: true, ms: Date.now() - t0, out: out || '' }); } catch (e) { results.push({ id, ok: false, ms: Date.now() - t0, err: e.message.split('\n')[0] }); }
  };
  const mail = `e2e-${Date.now()}@e2e.test`;
  const pass = 'sehr-geheim-123';
  const pass2 = 'noch-geheimer-456';
  const mail2 = `e2e-b-${Date.now()}@e2e.test`;
  await db.query("DELETE FROM app_usage");
  await db.query("DELETE FROM app_users WHERE email LIKE '%@e2e.test'");
  config.freeLimit = 2;
  config.requireSignup = true;
  config.adminEmails.push(mail);
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  const runTool = async () => {
    await p.goto(`${BASE}/pdf-drehen`);
    await p.waitForSelector('body.ready');
    await p.setInputFiles('#file-input', [file('a.pdf', 'application/pdf', 'a')]);
    await p.click('#process-btn');
    await p.waitForSelector('#stage-result:not([hidden]), .modal-backdrop, .alert.error', { timeout: 30000 });
    if (await p.$('.signup-modal')) return 'signup';
    if (await p.$('.modal-backdrop')) return 'paywall';
    if (await p.$('.alert.error')) throw new Error(await p.textContent('.alert.error'));
    return 'ok';
  };

  await step('saas:csrf', async () => {
    const r = await p.request.post(`${BASE}/api/usage/consume`, { data: { tool: 'merge-pdf' } });
    if (r.status() !== 403) throw new Error(`expected 403, got ${r.status()}`);
  });
  await step('saas:signup-gate', async () => {
    // A guest's first task opens the sign-up window; the file stays loaded and the task runs after sign-up.
    if (await runTool() !== 'signup') throw new Error('guest was not asked to sign up');
    await p.fill('.signup-modal input[name=email]', mail);
    await p.fill('.signup-modal input[name=password]', pass);
    await p.click('.signup-modal button[type=submit]');
    const err = await p.textContent('.signup-modal .form-msg');
    if (!err.trim()) throw new Error('terms were not required');
    await p.check('.signup-modal input[name=acceptTerms]');
    await p.click('.signup-modal button[type=submit]');
    await p.waitForSelector('#stage-result:not([hidden])', { timeout: 30000 });
    await p.waitForSelector('.user-chip');
    const [u] = await db.query('SELECT marketing_opt_in, terms_accepted_at FROM app_users WHERE email = ?', [mail]);
    if (u.marketing_opt_in !== 0 || !u.terms_accepted_at) throw new Error('consent flags wrong (newsletter must stay opt-in)');
    return `terms check: "${err.trim().slice(0, 30)}…"`;
  });
  await step('saas:quota', async () => {
    if (await runTool() !== 'ok') throw new Error('2nd run blocked');
    const note = await p.textContent('#quota-note');
    if (!/0/.test(note)) throw new Error(`quota note: ${note}`);
    return note.trim();
  });
  await step('saas:paywall', async () => {
    if (await runTool() !== 'paywall') throw new Error('3rd run was not blocked');
    const title = await p.textContent('#paywall-title');
    await p.click('.modal .btn-primary');
    await p.waitForURL(/pricing/);
    return title;
  });
  await step('saas:register-page', async () => {
    const c2 = await browser.newContext();
    const q = await c2.newPage();
    await q.goto(`${BASE}/register.html`);
    await q.waitForSelector('body.ready');
    await q.fill('input[name=email]', mail2);
    await q.fill('input[name=password]', pass);
    await q.check('input[name=acceptTerms]');
    await q.check('input[name=marketingOptIn]');
    await q.click('button[type=submit]');
    await q.waitForURL(/account\.html/);
    await q.waitForSelector('.account-head');
    await c2.close();
    const [u] = await db.query('SELECT marketing_opt_in, marketing_opt_in_at FROM app_users WHERE email = ?', [mail2]);
    if (u.marketing_opt_in !== 1 || !u.marketing_opt_in_at) throw new Error('newsletter opt-in not stored');
  });
  await step('saas:pricing', async () => {
    await p.goto(`${BASE}/pricing.html`);
    await p.waitForSelector('body.ready');
    const price = await p.textContent('#pro-price');
    if (!/5,99/.test(price)) throw new Error(`price ${price}`);
    await p.click('#buy-btn');
    await p.waitForSelector('#pricing-msg.alert');
    await p.check('#waiver');
    await p.click('#buy-btn');
    await p.waitForFunction(() => /Zahlungen|Stripe|checkout\.stripe/.test(document.querySelector('#pricing-msg').textContent + location.href));
    return price;
  });
  await step('saas:pro', async () => {
    await db.query("UPDATE app_users SET plan = 'pro', plan_until = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY) WHERE email = ?", [mail]);
    if (await runTool() !== 'ok') throw new Error('pro user was blocked');
    if (await p.$('#quota-note')) throw new Error('quota note shown for pro');
    await p.waitForSelector('.pro-badge');
  });
  await step('saas:admin', async () => {
    // Unconfirmed e-mail: no admin rights, even if the address is on ADMIN_EMAILS.
    const denied = await p.request.get(`${BASE}/api/admin/stats`);
    if (denied.status() !== 403) throw new Error(`unverified admin got ${denied.status()}`);
    await db.query('UPDATE app_users SET email_verified = 1 WHERE email = ?', [mail]);
    await p.goto(`${BASE}/admin.html`);
    await p.waitForSelector('.stat-grid');
    const csv = await p.request.get(`${BASE}/api/admin/newsletter.csv`);
    if (csv.status() !== 200) throw new Error(`csv ${csv.status()}`);
    return `${await p.locator('.stat').count()} tiles`;
  });
  await step('saas:login', async () => {
    await p.goto(`${BASE}/account.html`);
    await p.click('#logout-btn');
    await p.waitForURL((u) => !u.pathname.includes('account'));
    await p.goto(`${BASE}/login.html?next=${encodeURIComponent('/\\evil.example')}`);
    await p.waitForSelector('body.ready');
    await p.fill('input[name=email]', mail);
    await p.fill('input[name=password]', 'falsch-falsch');
    await p.click('button[type=submit]');
    await p.waitForSelector('.form-msg.alert');
    await p.fill('input[name=password]', pass);
    await p.click('button[type=submit]');
    await p.waitForURL(/account\.html/); // the unsafe ?next= was ignored
  });
  await step('saas:password-ends-sessions', async () => {
    const c2 = await browser.newContext();
    const q = await c2.newPage();
    await q.goto(`${BASE}/login.html`);
    await q.waitForSelector('body.ready');
    await q.fill('input[name=email]', mail);
    await q.fill('input[name=password]', pass);
    await q.click('button[type=submit]');
    await q.waitForURL(/account\.html/);
    const r = await p.request.patch(`${BASE}/api/account`, { data: { currentPassword: pass, newPassword: pass2 }, headers: { 'X-Requested-With': 'pdfsimpler' } });
    if (!r.ok()) throw new Error(`change ${r.status()}`);
    const other = await (await q.request.get(`${BASE}/api/auth/me`)).json();
    const self = await (await p.request.get(`${BASE}/api/auth/me`)).json();
    await c2.close();
    if (other.user) throw new Error('other session survived the password change');
    if (!self.user) throw new Error('own session was lost');
  });
  await step('saas:cancel-button', async () => {
    await p.goto(`${BASE}/kuendigen.html`);
    await p.waitForSelector('body.ready');
    await p.waitForFunction(() => document.querySelector('input[name=email]').value !== '');
    await p.fill('input[name=name]', 'E2E Test');
    await p.click('#cancel-form button[type=submit]');
    await p.waitForSelector('#cancel-done:not([hidden])');
    const rows = await db.query('SELECT reference, status FROM app_cancellations WHERE email = ? ORDER BY id DESC LIMIT 1', [mail]);
    if (!rows.length) throw new Error('cancellation not stored');
    return `${rows[0].reference} (${rows[0].status})`;
  });
  await step('saas:delete', async () => {
    const r = await p.request.delete(`${BASE}/api/account`, { data: { password: pass2 }, headers: { 'X-Requested-With': 'pdfsimpler' } });
    if (!r.ok()) throw new Error(`delete ${r.status()}`);
    const rows = await db.query('SELECT id FROM app_users WHERE email = ?', [mail]);
    if (rows.length) throw new Error('user still there');
    await db.query('DELETE FROM app_users WHERE email = ?', [mail2]);
    await db.query("DELETE FROM app_cancellations WHERE email LIKE '%@e2e.test'");
  });
  await ctx.close();
}

/** Search-engine basics: clean URLs, redirects, per-language meta, hreflang, sitemap, robots. */
async function seoTests(browser, results) {
  const step = async (id, fn) => {
    try { results.push({ id, ok: true, out: (await fn()) || '' }); } catch (e) { results.push({ id, ok: false, err: e.message.split('\n')[0] }); }
  };
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await step('seo:redirect', async () => {
    const r = await p.request.get(`${BASE}/tool.html?t=merge-pdf&lang=en`, { maxRedirects: 0 });
    if (r.status() !== 301 || r.headers().location !== '/pdf-zusammenfuegen?lang=en') throw new Error(`${r.status()} ${r.headers().location}`);
  });
  await step('seo:tool-page', async () => {
    const html = await (await p.request.get(`${BASE}/pdf-zusammenfuegen?lang=en`)).text();
    if (!/<title>Merge PDF/.test(html)) throw new Error('english title missing');
    if ((html.match(/hreflang=/g) || []).length !== 9) throw new Error('hreflang links');
    if (!html.includes('<link rel="canonical" href="') || !html.includes('/pdf-zusammenfuegen?lang=en"')) throw new Error('canonical');
    if (!/<h1 id="tool-name">Merge PDF/.test(html)) throw new Error('h1 not server-rendered');
    if (!html.includes('"@type":"WebApplication"')) throw new Error('json-ld');
    const de = await (await p.request.get(`${BASE}/pdf-zusammenfuegen`)).text();
    if (!/<html lang="de">/.test(de) || !/<title>PDF zusammenfügen/.test(de)) throw new Error('german page');
    return 'title, canonical, 9× hreflang, h1, JSON-LD';
  });
  await step('seo:content', async () => {
    const de = await (await p.request.get(`${BASE}/pdf-komprimieren`)).text();
    if (!de.includes('class="tool-seo card"') || !de.includes('PDF komprimieren & verkleinern') && !de.includes('PDF komprimieren &amp; verkleinern')) throw new Error('tool copy');
    if (!de.includes('"@type":"FAQPage"') || !de.includes('Wie kann ich ein PDF verkleinern?')) throw new Error('tool faq');
    if (!/<ol class="howto" id="howto-steps"><li>/.test(de) || !/id="related"><a class="chip"/.test(de)) throw new Error('how-to/related not server-rendered');
    const home = await (await p.request.get(`${BASE}/`)).text();
    const cards = (home.match(/class="tool-card"/g) || []).length;
    if (cards < 27) throw new Error(`home grid ${cards}`);
    return `copy + FAQ + ${cards} crawlable home links`;
  });
  await step('seo:ratgeber', async () => {
    const idx = await p.request.get(`${BASE}/ratgeber`);
    if (idx.status() !== 200 || !(await idx.text()).includes('/ratgeber/pdf-verkleinern-fuer-email')) throw new Error('index');
    const a = await (await p.request.get(`${BASE}/ratgeber/bewerbung-als-pdf`)).text();
    if (!a.includes('"@type":"Article"') || !a.includes('href="/pdf-zusammenfuegen"')) throw new Error('article');
    if ((await p.request.get(`${BASE}/ratgeber/gibt-es-nicht`)).status() !== 404) throw new Error('404');
    const llms = await (await p.request.get(`${BASE}/llms.txt`)).text();
    if (!llms.startsWith('# PDF Simpler') || !llms.includes('/pdf-zusammenfuegen')) throw new Error('llms.txt');
    return 'index, article JSON-LD, 404, llms.txt';
  });
  await step('seo:formulare', async () => {
    const idx = await (await p.request.get(`${BASE}/formulare`)).text();
    if (!idx.includes('/formulare/familienkasse/kindergeld-antrag-kg1') || !idx.includes('"@type":"ItemList"')) throw new Error('index');
    const f = await (await p.request.get(`${BASE}/formulare/jobcenter/hauptantrag-grundsicherungsgeld`)).text();
    if (!f.includes('"@type":"HowTo"') || !f.includes('https://www.arbeitsagentur.de/datei/antrag-sgb2_ba042689.pdf') || !f.includes('href="/pdf-formular-ausfuellen"')) throw new Error('form page');
    const own = await (await p.request.get(`${BASE}/formulare/vorlagen/vollmacht`)).text();
    if (!own.includes('/pdf-formular-ausfuellen?vorlage=vollmacht')) throw new Error('template page');
    const pdf = await p.request.get(`${BASE}/formulare/vorlagen/vollmacht.pdf`);
    if (pdf.status() !== 200 || !(await pdf.body()).slice(0, 5).toString().startsWith('%PDF')) throw new Error('template pdf');
    if ((await p.request.get(`${BASE}/formulare/jobcenter/gibt-es-nicht`)).status() !== 404) throw new Error('404');
    return 'index, form page JSON-LD + official link, template, 404';
  });
  await step('seo:sitemap', async () => {
    const xml = await (await p.request.get(`${BASE}/sitemap.xml`)).text();
    const n = (xml.match(/<url>/g) || []).length;
    if (n < 200 || !xml.includes('/jpg-in-pdf?lang=tr')) throw new Error(`${n} urls`);
    const robots = await (await p.request.get(`${BASE}/robots.txt`)).text();
    if (!/Sitemap: .*sitemap\.xml/.test(robots) || !/Disallow: \/api\//.test(robots)) throw new Error('robots');
    return `${n} URLs`;
  });
  await ctx.close();
}

run().catch((e) => { console.error(e); process.exit(1); });
