/*
 * Builds PDF Simpler's own fillable form templates (frontend/formulare/vorlagen/*.pdf).
 * Run: node scripts/build-form-templates.js   (output is committed; re-run after changing a template)
 * Uses the same pdf-lib build as the browser (frontend/vendor/pdf-lib.min.js).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Same realm as this script (a separate vm context breaks pdf-lib's Array checks).
global.window = global; global.self = global;
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../frontend/vendor/pdf-lib.min.js'), 'utf8'));
const ctx = { PDFLib: global.PDFLib };
const { PDFDocument, StandardFonts, rgb } = ctx.PDFLib;

const OUT = path.join(__dirname, '../frontend/formulare/vorlagen');
const W = 595.28, H = 841.89, M = 56;
const INK = rgb(0.1, 0.1, 0.12), MUTED = rgb(0.38, 0.4, 0.45), LINE = rgb(0.72, 0.74, 0.78), RED = rgb(0.867, 0, 0), GOLD = rgb(1, 0.8, 0);

/** Tiny layout helper: flowing text, labelled fields, checkboxes, automatic page breaks. */
async function builder(title, subtitle) {
  const doc = await PDFDocument.create();
  doc.setTitle(title); doc.setAuthor('PDF Simpler'); doc.setCreator('PDF Simpler – pdfsimpler.com'); doc.setProducer('PDF Simpler');
  doc.setLanguage('de-DE');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const form = doc.getForm();
  let page; let y; let pageNo = 0;
  const newPage = () => {
    page = doc.addPage([W, H]); pageNo++;
    // tricolour stripe + footer
    page.drawRectangle({ x: 0, y: H - 6, width: W / 3, height: 6, color: rgb(0, 0, 0) });
    page.drawRectangle({ x: W / 3, y: H - 6, width: W / 3, height: 6, color: RED });
    page.drawRectangle({ x: (2 * W) / 3, y: H - 6, width: W / 3, height: 6, color: GOLD });
    page.drawText(`Vorlage von PDF Simpler · kostenlos ausfüllen auf pdfsimpler.com/formulare · Seite ${pageNo}`, { x: M, y: 28, size: 7.5, font, color: MUTED });
    y = H - M;
  };
  const need = (h) => { if (y - h < 60) newPage(); };
  const wrap = (text, f, size, width) => {
    const out = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const w of para.split(/\s+/)) {
        const tryLine = line ? `${line} ${w}` : w;
        if (f.widthOfTextAtSize(tryLine, size) > width && line) { out.push(line); line = w; } else line = tryLine;
      }
      out.push(line);
    }
    return out;
  };
  const text = (s, o = {}) => {
    const f = o.bold ? bold : font; const size = o.size || 10; const lh = size * 1.38;
    const lines = wrap(s, f, size, W - 2 * M);
    need(lines.length * lh);
    lines.forEach((l) => { page.drawText(l, { x: M, y: y - size, size, font: f, color: o.color || INK }); y -= lh; });
    y -= o.after != null ? o.after : 4;
  };
  const heading = (s) => { need(34); y -= 8; text(s, { bold: true, size: 12, after: 6 }); };
  let n = 0;
  /** Row of text fields: [{name, label, flex, multiline, lines}] */
  const fields = (row) => {
    const gap = 12; const total = row.reduce((a, f) => a + (f.flex || 1), 0);
    const avail = W - 2 * M - gap * (row.length - 1);
    const h = Math.max(...row.map((f) => (f.multiline ? 14 * (f.lines || 4) + 6 : 22)));
    need(h + 18);
    let x = M;
    row.forEach((f) => {
      const w = (avail * (f.flex || 1)) / total;
      page.drawText(f.label, { x, y: y - 9, size: 8, font, color: MUTED });
      const tf = form.createTextField(f.name || `feld${++n}`);
      if (f.multiline) tf.enableMultiline();
      if (f.max) tf.setMaxLength(f.max);
      tf.addToPage(page, { x, y: y - 14 - h, width: w, height: h, font, borderColor: LINE, borderWidth: 0.8, backgroundColor: rgb(0.97, 0.975, 0.985), textColor: INK });
      tf.setFontSize(f.multiline ? 10 : 10.5);
      tf.acroField.dict.set(ctx.PDFLib.PDFName.of('TU'), ctx.PDFLib.PDFHexString.fromText(f.label));
      x += w + gap;
    });
    y -= h + 22;
  };
  /** Row of checkboxes: [{name, label}] */
  const checks = (row, intro) => {
    if (intro) text(intro, { size: 9, color: MUTED, after: 2 });
    need(20);
    let x = M;
    row.forEach((c) => {
      const cb = form.createCheckBox(c.name);
      cb.addToPage(page, { x, y: y - 13, width: 12, height: 12, borderColor: INK, borderWidth: 0.9 });
      cb.acroField.dict.set(ctx.PDFLib.PDFName.of('TU'), ctx.PDFLib.PDFHexString.fromText(c.label));
      page.drawText(c.label, { x: x + 18, y: y - 11, size: 10, font, color: INK });
      x += 18 + font.widthOfTextAtSize(c.label, 10) + 26;
    });
    y -= 24;
  };
  const signature = (label) => {
    need(70); y -= 34;
    page.drawLine({ start: { x: W - M - 230, y }, end: { x: W - M, y }, thickness: 0.8, color: INK });
    page.drawText(label, { x: W - M - 230, y: y - 12, size: 8, font, color: MUTED });
    y -= 26;
  };
  newPage();
  page.drawText(title, { x: M, y: y - 18, size: 18, font: bold, color: INK }); y -= 28;
  if (subtitle) text(subtitle, { size: 9.5, color: MUTED, after: 10 });
  return { doc, text, heading, fields, checks, signature, save: async (file) => {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, file), await doc.save());
    console.log('built', file, form.getFields().length, 'fields');
  } };
}

const T = {
  async wohnungsgeberbestaetigung() {
    const b = await builder('Wohnungsgeberbestätigung', 'nach § 19 Bundesmeldegesetz (BMG) – zur Vorlage bei der Meldebehörde (Einwohnermeldeamt / Bürgeramt)');
    b.heading('1. Wohnungsgeber (Vermieter oder beauftragte Person)');
    b.fields([{ name: 'wg_name', label: 'Name, Vorname bzw. Firma des Wohnungsgebers' }]);
    b.fields([{ name: 'wg_strasse', label: 'Straße, Hausnummer', flex: 2 }, { name: 'wg_plzort', label: 'PLZ, Ort', flex: 1.4 }]);
    b.checks([{ name: 'wg_ist_eigentuemer', label: 'Der Wohnungsgeber ist zugleich Eigentümer der Wohnung' }]);
    b.text('Nur ausfüllen, wenn der Wohnungsgeber nicht Eigentümer ist:', { size: 9, color: MUTED, after: 2 });
    b.fields([{ name: 'eig_name', label: 'Name des Eigentümers', flex: 1.3 }, { name: 'eig_anschrift', label: 'Anschrift des Eigentümers', flex: 2 }]);
    b.heading('2. Meldepflichtiger Vorgang');
    b.checks([{ name: 'einzug', label: 'Einzug' }, { name: 'auszug', label: 'Auszug' }]);
    b.fields([{ name: 'datum_vorgang', label: 'Datum des Ein- bzw. Auszugs (TT.MM.JJJJ)', max: 10 }, { name: 'blank1', label: 'Wohnungsnummer / Lage (z. B. 2. OG links)' }]);
    b.heading('3. Anschrift der Wohnung');
    b.fields([{ name: 'whg_strasse', label: 'Straße, Hausnummer', flex: 2 }, { name: 'whg_plzort', label: 'PLZ, Ort', flex: 1.4 }]);
    b.heading('4. Meldepflichtige Personen (Familienname, Vorname)');
    b.fields([{ name: 'person1', label: 'Person 1' }, { name: 'person2', label: 'Person 2' }]);
    b.fields([{ name: 'person3', label: 'Person 3' }, { name: 'person4', label: 'Person 4' }]);
    b.fields([{ name: 'person5', label: 'Person 5' }, { name: 'person6', label: 'Person 6' }]);
    b.heading('5. Bestätigung');
    b.text('Ich bestätige mit meiner Unterschrift, dass die oben genannten Personen in die angegebene Wohnung eingezogen bzw. aus ihr ausgezogen sind.', { size: 10 });
    b.fields([{ name: 'ort_datum', label: 'Ort, Datum' }, { name: 'blank2', label: 'Name in Druckbuchstaben' }]);
    b.signature('Unterschrift des Wohnungsgebers oder der beauftragten Person');
    b.text('Hinweis: Es ist verboten, eine Wohnanschrift für eine Anmeldung anzubieten oder zur Verfügung zu stellen, wenn ein tatsächlicher Bezug der Wohnung weder stattfindet noch beabsichtigt ist (§ 19 Abs. 6 BMG). Ein Verstoß ist eine Ordnungswidrigkeit (§ 54 BMG).', { size: 8.5, color: MUTED });
    await b.save('wohnungsgeberbestaetigung.pdf');
  },

  async vollmacht() {
    const b = await builder('Vollmacht', 'für Behördengänge, Post, Abholungen und andere Erledigungen');
    b.heading('Vollmachtgeber (die Person, die jemanden beauftragt)');
    b.fields([{ name: 'vg_name', label: 'Familienname, Vorname', flex: 2 }, { name: 'vg_geb', label: 'Geburtsdatum (TT.MM.JJJJ)', max: 10 }]);
    b.fields([{ name: 'vg_anschrift', label: 'Anschrift (Straße, Hausnummer, PLZ, Ort)' }]);
    b.heading('Bevollmächtigte Person');
    b.fields([{ name: 'bv_name', label: 'Familienname, Vorname', flex: 2 }, { name: 'bv_geb', label: 'Geburtsdatum (TT.MM.JJJJ)', max: 10 }]);
    b.fields([{ name: 'bv_anschrift', label: 'Anschrift (Straße, Hausnummer, PLZ, Ort)' }]);
    b.heading('Umfang der Vollmacht');
    b.text('Hiermit bevollmächtige ich die oben genannte Person, mich in folgender Angelegenheit zu vertreten und alle dafür nötigen Erklärungen abzugeben und entgegenzunehmen:', { size: 10 });
    b.fields([{ name: 'umfang', label: 'Angelegenheit, z. B. „Abholung meines Reisepasses beim Bürgeramt Musterstadt“', multiline: true, lines: 5 }]);
    b.checks([{ name: 'einmalig', label: 'nur für diese eine Angelegenheit' }, { name: 'befristet', label: 'gültig bis zum unten genannten Datum' }]);
    b.fields([{ name: 'gueltig_bis', label: 'Gültig bis (TT.MM.JJJJ) – optional', max: 10 }, { name: 'ort_datum', label: 'Ort, Datum' }]);
    b.signature('Unterschrift Vollmachtgeber');
    b.text('Tipp: Die bevollmächtigte Person sollte ihren eigenen Ausweis und – falls verlangt – eine Kopie des Ausweises des Vollmachtgebers mitnehmen. Manche Behörden verlangen eigene Vordrucke; fragen Sie im Zweifel vorher nach.', { size: 8.5, color: MUTED });
    await b.save('vollmacht.pdf');
  },

  async 'kuendigung-mietvertrag'() {
    const b = await builder('Kündigung des Mietvertrags', 'ordentliche Kündigung durch die Mieterin / den Mieter');
    b.heading('Absender (Mieter)');
    b.fields([{ name: 'mieter_namen', label: 'Name(n) aller Mieter laut Mietvertrag' }]);
    b.fields([{ name: 'mieter_anschrift', label: 'Anschrift (Straße, Hausnummer, PLZ, Ort)' }]);
    b.heading('Empfänger (Vermieter / Hausverwaltung)');
    b.fields([{ name: 'vermieter_name', label: 'Name bzw. Firma' }]);
    b.fields([{ name: 'vermieter_anschrift', label: 'Anschrift (Straße, Hausnummer, PLZ, Ort)' }]);
    b.fields([{ name: 'ort_datum_kopf', label: 'Ort, Datum' }, { name: 'mietvertrag_vom', label: 'Mietvertrag vom (TT.MM.JJJJ)', max: 10 }]);
    b.heading('Kündigung meines/unseres Mietvertrags');
    b.fields([{ name: 'objekt', label: 'Mietobjekt (Anschrift, Lage der Wohnung, ggf. Stellplatz/Garage)' }]);
    b.text('Sehr geehrte Damen und Herren,\nhiermit kündige ich / kündigen wir das oben genannte Mietverhältnis ordentlich und fristgerecht', { size: 10.5 });
    b.checks([{ name: 'naechstmoeglich', label: 'zum nächstmöglichen Zeitpunkt' }, { name: 'zum_datum', label: 'zum folgenden Datum:' }]);
    b.fields([{ name: 'kuendigung_zum', label: 'Kündigung zum (TT.MM.JJJJ)', max: 10 }, { name: 'uebergabe', label: 'Wunschtermin Wohnungsübergabe – optional' }]);
    b.text('Bitte bestätigen Sie mir/uns den Erhalt dieser Kündigung und das Ende des Mietverhältnisses schriftlich. Die Mietkaution überweisen Sie bitte nach der Abrechnung auf folgendes Konto:', { size: 10.5 });
    b.fields([{ name: 'iban', label: 'IBAN', flex: 2 }, { name: 'kontoinhaber', label: 'Kontoinhaber', flex: 1.3 }]);
    b.fields([{ name: 'neue_anschrift', label: 'Neue Anschrift ab Auszug – optional' }]);
    b.text('Mit freundlichen Grüßen', { size: 10.5 });
    b.signature('Unterschrift(en) aller Mieter');
    b.text('Wichtig: Eine Wohnungskündigung braucht die Schriftform mit eigenhändiger Unterschrift aller Mieter (§ 568 BGB) – E-Mail, Fax oder WhatsApp genügen nicht. Ausdrucken, unterschreiben und am besten per Einwurf-Einschreiben oder Bote zustellen. Die gesetzliche Kündigungsfrist für Mieter beträgt in der Regel drei Monate (§ 573c BGB).', { size: 8.5, color: MUTED });
    await b.save('kuendigung-mietvertrag.pdf');
  },

  async 'widerspruch-bescheid'() {
    const b = await builder('Widerspruch gegen einen Bescheid', 'z. B. gegen Bescheide von Jobcenter, Familienkasse, Krankenkasse oder Stadtverwaltung');
    b.heading('Absender');
    b.fields([{ name: 'name', label: 'Familienname, Vorname' }]);
    b.fields([{ name: 'anschrift', label: 'Anschrift (Straße, Hausnummer, PLZ, Ort)' }]);
    b.fields([{ name: 'zeichen', label: 'Aktenzeichen / Kunden-, BG- oder Kindergeldnummer' }, { name: 'ort_datum', label: 'Ort, Datum' }]);
    b.heading('Empfänger (Behörde laut Bescheid)');
    b.fields([{ name: 'behoerde', label: 'Name der Behörde' }]);
    b.fields([{ name: 'behoerde_anschrift', label: 'Anschrift der Behörde' }]);
    b.heading('Widerspruch');
    b.fields([{ name: 'bescheid_vom', label: 'Bescheid vom (TT.MM.JJJJ)', max: 10 }, { name: 'betreff', label: 'Worum geht es? (z. B. „Ablehnung Kinderzuschlag“)', flex: 2 }]);
    b.text('Sehr geehrte Damen und Herren,\ngegen den oben genannten Bescheid lege ich hiermit fristgerecht Widerspruch ein. Ich beantrage, den Bescheid aufzuheben bzw. zu meinen Gunsten zu ändern.', { size: 10.5 });
    b.fields([{ name: 'begruendung', label: 'Begründung (kann auch nachgereicht werden)', multiline: true, lines: 9 }]);
    b.checks([{ name: 'nachreichen', label: 'Die Begründung reiche ich nach.' }, { name: 'akteneinsicht', label: 'Ich beantrage Akteneinsicht.' }]);
    b.text('Bitte bestätigen Sie mir den Eingang dieses Widerspruchs.\nMit freundlichen Grüßen', { size: 10.5 });
    b.signature('Unterschrift');
    b.text('Hinweis: Die Widerspruchsfrist beträgt meist einen Monat ab Bekanntgabe des Bescheids – maßgeblich ist die Rechtsbehelfsbelehrung am Ende Ihres Bescheids. Diese Vorlage ist keine Rechtsberatung; bei schwierigen Fällen helfen Sozialverbände, Verbraucherzentralen oder Anwälte (ggf. mit Beratungshilfe).', { size: 8.5, color: MUTED });
    await b.save('widerspruch-bescheid.pdf');
  },
};

(async () => {
  for (const fn of Object.values(T)) await fn();
})();
