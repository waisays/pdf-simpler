/* End-to-end test of lebenslauf.pdfsimpler.com (built site) in Chromium: fill, check, preview, downloads, Mappe. */
const path = require('path'); const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve.js');
const OUT = process.argv[2] || '/tmp/lebenslauf-e2e';
const PORT = 4395; const U = `http://localhost:${PORT}`;
let failed = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) failed++; };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(path.join(__dirname, '../../dist/subdomains/lebenslauf'), PORT);
  const b = await chromium.launch();
  const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1360, height: 900 } });
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  p.on('dialog', (d) => d.accept());
  await p.goto(U + '/');
  await p.waitForSelector('#preview canvas', { timeout: 15000 });
  ok(true, 'preview renders on an empty form');
  ok(await p.locator('#check .status.err').count() === 1, 'missing details listed');

  // fixtures made in the page: a photo (JPEG), a certificate image (PNG) and a certificate PDF
  const fx = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 900; const g = c.getContext('2d');
    g.fillStyle = '#8aa'; g.fillRect(0, 0, 900, 900); g.fillStyle = '#eed'; g.beginPath(); g.arc(450, 380, 180, 0, 7); g.fill();
    const photo = c.toDataURL('image/jpeg', 0.85).split(',')[1];
    g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 900); g.fillStyle = '#000'; g.font = '40px sans-serif'; g.fillText('Arbeitszeugnis (Bild)', 60, 120);
    const png = c.toDataURL('image/png').split(',')[1];
    const d = await PDFLib.PDFDocument.create(); const f = await d.embedFont(PDFLib.StandardFonts.Helvetica);
    d.addPage([595, 842]).drawText('Abschlusszeugnis (PDF)', { x: 60, y: 760, size: 20, font: f });
    d.addPage([595, 842]).drawText('Seite 2', { x: 60, y: 760, size: 20, font: f });
    const pdf = await d.saveAsBase64();
    return { photo, png, pdf };
  });
  fs.writeFileSync(path.join(OUT, 'foto.jpg'), Buffer.from(fx.photo, 'base64'));
  fs.writeFileSync(path.join(OUT, 'zeugnis.png'), Buffer.from(fx.png, 'base64'));
  fs.writeFileSync(path.join(OUT, 'zeugnis.pdf'), Buffer.from(fx.pdf, 'base64'));
  fs.writeFileSync(path.join(OUT, 'kaputt.pdf'), 'not a pdf');

  const fill = async (id, v) => p.fill(`[id="${id}"]`, v);
  await fill('person.firstName', 'Ayşe'); await fill('person.lastName', 'Öztürk-Müller');
  await fill('person.title', 'Industriekauffrau'); await fill('person.street', 'Lindenallee 7'); await fill('person.zip', '63065'); await fill('person.city', 'Offenbach am Main');
  await fill('person.phone', '+49 170 1234567'); await fill('person.email', 'ayse.oeztuerk@example.de');
  await p.setInputFiles('#photo', path.join(OUT, 'foto.jpg'));
  await p.waitForSelector('#photo-box img');
  ok(true, 'photo uploaded and cropped');
  await fill('experience-0-position', 'Sachbearbeiterin Einkauf'); await fill('experience-0-company', 'Main Logistik GmbH');
  await fill('experience-0-from', '05/2020'); await p.locator('[data-list="experience"] input[data-f="current"]').first().check();
  await fill('experience-0-place', 'Frankfurt'); await fill('experience-0-tasks', 'Lieferantenmanagement für 80 Lieferanten\nEinkaufskosten um 9 % gesenkt');
  await p.click('[data-add="experience"]');
  await fill('experience-1-position', 'Ausbildung Industriekauffrau'); await fill('experience-1-company', 'Rhein-Main Werke AG'); await fill('experience-1-from', '08/2017'); await fill('experience-1-to', '07/2020');
  ok(await p.isDisabled('#experience-0-to'), '"bis heute" disables the end date');
  // reorder: move station 2 up and back down
  await p.locator('[data-list="experience"] .item').nth(1).locator('[data-move="-1"]').click();
  ok(await p.inputValue('#experience-0-position') === 'Ausbildung Industriekauffrau', 'stations can be reordered');
  await p.locator('[data-list="experience"] .item').nth(0).locator('[data-move="1"]').click();
  await fill('education-0-degree', 'Fachabitur'); await fill('education-0-school', 'Edith-Stein-Schule'); await fill('education-0-from', '2014'); await fill('education-0-to', '2017');
  await p.locator('[data-list="skills"] [data-level="4"]').first().click();
  await fill('skills-0-name', 'SAP MM');
  await p.click('[data-add="languages"]'); await fill('languages-2-name', 'Türkisch'); await p.selectOption('#languages-2-level', 'Muttersprache');
  await p.waitForTimeout(1200);
  ok(await p.locator('#check .status.err').count() === 0, 'no CV errors after filling');
  ok(/Seite/.test(await p.textContent('#page-count')), 'page count shown: ' + await p.textContent('#page-count'));

  // templates
  for (const t of ['klassisch', 'kompakt', 'modern']) {
    await p.locator(`input[name="template"][value="${t}"]`).check({ force: true });
    await p.waitForTimeout(900);
  }
  await p.locator('input[name="color"][value="#1e3a8a"]').check({ force: true });

  // signature
  await p.click('summary:has-text("Ort, Datum")');
  await fill('place', 'Offenbach am Main');
  await p.check('#showSignature');
  const box = await p.locator('#sig').boundingBox();
  await p.mouse.move(box.x + 20, box.y + 40); await p.mouse.down();
  for (let i = 0; i < 12; i++) await p.mouse.move(box.x + 30 + i * 18, box.y + 30 + (i % 2) * 22);
  await p.mouse.up();
  await p.waitForTimeout(600);
  ok(/^data:image\/png/.test(await p.evaluate(() => JSON.parse(localStorage.getItem('lb.cv') || '{}').signature || '')), 'signature drawn and stored');

  const [d1] = await Promise.all([p.waitForEvent('download'), p.click('#dl-cv')]);
  const cvPath = path.join(OUT, d1.suggestedFilename()); await d1.saveAs(cvPath);
  ok(d1.suggestedFilename() === 'Lebenslauf_Ayse_Oeztuerk-Mueller.pdf', 'CV downloaded: ' + d1.suggestedFilename());

  // letter
  await p.click('[data-doc="letter"]'); await p.waitForTimeout(900);
  ok(await p.locator('#check .status.warn', { hasText: 'Anschreiben' }).count() === 1, 'letter warns about missing position / placeholders');
  await p.click('#sec-letter > summary');
  await fill('letter.position', 'Einkäuferin (m/w/d)'); await fill('letter.company', 'Beispiel Handel GmbH');
  await p.selectOption('[id="letter.contactSalutation"]', 'Frau'); await fill('letter.contactName', 'Dr. Weber');
  await fill('letter.street', 'Kaiserstraße 1'); await fill('letter.zip', '60311'); await fill('letter.city', 'Frankfurt am Main');
  const body = (await p.inputValue('[id="letter.body"]')).replace(/\[[^\]]*\]/g, 'XY');
  await fill('letter.body', body);
  await fill('letter.attachments', 'Lebenslauf\nArbeitszeugnis\nAbschlusszeugnis');
  await p.waitForTimeout(900);
  ok(await p.locator('#check .status.ok', { hasText: 'Anschreiben bereit' }).count() === 1, 'letter ready after filling');
  const [d2] = await Promise.all([p.waitForEvent('download'), p.click('#dl-letter')]);
  await d2.saveAs(path.join(OUT, d2.suggestedFilename()));
  ok(/^Anschreiben_/.test(d2.suggestedFilename()), 'letter downloaded: ' + d2.suggestedFilename());
  await p.click('[data-doc="cover"]'); await p.waitForTimeout(900);
  const [d3] = await Promise.all([p.waitForEvent('download'), p.click('#dl-cover')]);
  await d3.saveAs(path.join(OUT, d3.suggestedFilename()));
  ok(/^Deckblatt_/.test(d3.suggestedFilename()), 'cover downloaded: ' + d3.suggestedFilename());

  // Mappe with attachments (one broken)
  await p.click('#sec-mappe > summary');
  await p.check('[id="mappe.cover"]');
  await p.setInputFiles('#attach', [path.join(OUT, 'zeugnis.pdf'), path.join(OUT, 'zeugnis.png'), path.join(OUT, 'kaputt.pdf')]);
  await p.waitForFunction(() => document.querySelectorAll('#attachments li').length === 3, null, { timeout: 5000 }).catch(() => {});
  ok(await p.locator('#attachments li').count() === 3, 'three attachments listed');
  const [d4] = await Promise.all([p.waitForEvent('download'), p.click('#dl-mappe')]);
  const mPath = path.join(OUT, d4.suggestedFilename()); await d4.saveAs(mPath);
  const msg = await p.textContent('#check');
  ok(/^Bewerbung_/.test(d4.suggestedFilename()) && /kaputt\.pdf/.test(msg), 'Mappe downloaded, broken file reported: ' + msg.replace(/\s+/g, ' ').slice(0, 160));
  ok(/(\d+) Seiten/.test(msg) && +msg.match(/(\d+) Seiten/)[1] >= 6, 'Mappe page count: ' + (msg.match(/\d+ Seiten/) || [''])[0]);

  // persistence
  await p.reload(); await p.waitForSelector('#preview canvas');
  ok(await p.inputValue('[id="person.lastName"]') === 'Öztürk-Müller' && await p.locator('#photo-box img').count() === 1, 'data and photo survive a reload');
  ok(await p.inputValue('#experience-1-to') === '07/2020' && await p.inputValue('[id="letter.company"]') === 'Beispiel Handel GmbH', 'lists and letter survive a reload');
  // backup
  await p.click('summary:has-text("Gespeicherte Daten")');
  const [d5] = await Promise.all([p.waitForEvent('download'), p.click('#backup')]);
  const bPath = path.join(OUT, 'backup.json'); await d5.saveAs(bPath);
  ok(JSON.parse(fs.readFileSync(bPath, 'utf8')).cv.person.firstName === 'Ayşe', 'backup contains the CV');
  await p.click('#wipe'); await p.waitForTimeout(400);
  ok(await p.inputValue('[id="person.firstName"]') === '', 'wipe clears the form');
  await p.setInputFiles('#restore', bPath); await p.waitForTimeout(500);
  ok(await p.inputValue('[id="person.firstName"]') === 'Ayşe', 'backup restores the form');
  await p.click('#example'); await p.waitForTimeout(600);
  ok(await p.inputValue('[id="person.firstName"]') === 'Max', 'example loads');
  await p.screenshot({ path: path.join(OUT, 'desktop.png') });

  // mobile
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  m.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message));
  await m.goto(U + '/'); await m.waitForTimeout(800);
  ok(!(await m.isVisible('.preview-col')), 'mobile: preview tab hidden at first');
  const sw0 = await m.evaluate(() => document.documentElement.scrollWidth); ok(sw0 <= 390, 'mobile: no horizontal scroll on the form (' + sw0 + ')');
  await m.screenshot({ path: path.join(OUT, 'mobile-form.png') });
  await m.click('[data-tab="preview"]'); await m.waitForSelector('#preview canvas');
  ok(await m.isVisible('#dl-mappe'), 'mobile: preview tab shows downloads');
  const sw = await m.evaluate(() => document.documentElement.scrollWidth); ok(sw <= 390, 'mobile: no horizontal scroll (' + sw + ')');
  await m.screenshot({ path: path.join(OUT, 'mobile.png') });

  const before404 = errors.length;
  for (const u of ['/ratgeber/', '/ratgeber/lebenslauf-aufbau', '/ratgeber/anschreiben-din-5008', '/ratgeber/bewerbungsmappe-pdf', '/ratgeber/sprachkenntnisse-lebenslauf', '/datenschutz', '/llms.txt', '/robots.txt', '/sitemap.xml', '/nope']) {
    const r = await p.goto(U + u);
    const h1 = /\.(txt|xml)$/.test(u) ? 1 : await p.locator('h1').count();
    ok((u === '/nope' ? r.status() === 404 : r.ok()) && h1 === 1, 'page ' + u + ' ' + r.status());
  }
  errors.splice(before404).filter((e) => !/404/.test(e)).forEach((e) => errors.push(e));
  ok(errors.length === 0, 'no page errors' + (errors.length ? ':\n  ' + errors.join('\n  ') : ''));
  await b.close(); srv.close();
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
