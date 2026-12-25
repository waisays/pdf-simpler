/*
 * Checks every official form link of the Formular-Bibliothek (server/formulare.js):
 * downloads the PDF, verifies it is a PDF and still has fillable fields. Run: npm run check-forms
 * Exit code 1 if a link is broken – then update `pdf` (and CHECKED) in server/formulare.js.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
global.window = global; global.self = global;
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../frontend/vendor/pdf-lib.min.js'), 'utf8'));
const L = global.PDFLib;
const FORMS = require('../server/formulare');

const KINDS = [L.PDFTextField, L.PDFCheckBox, L.PDFRadioGroup, L.PDFDropdown, L.PDFOptionList];
console.warn = () => {}; // pdf-lib's XFA notice

(async () => {
  let bad = 0;
  for (const f of FORMS.ALL.filter((x) => !x.own)) {
    let msg;
    try {
      const r = await fetch(f.pdf, { headers: { 'User-Agent': 'Mozilla/5.0 (PDF Simpler link check)' }, redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new Error('not a PDF');
      let doc;
      try { doc = await L.PDFDocument.load(bytes); } catch (e) { doc = await L.PDFDocument.load(bytes, { password: '' }); }
      const n = doc.getForm().getFields().filter((x) => KINDS.some((K) => x instanceof K)).length;
      if (!n) throw new Error('no fillable fields');
      msg = `ok   ${String(n).padStart(4)} fields  ${f.slug}${n !== f.fields ? `  (listed: ${f.fields} – form changed?)` : ''}`;
    } catch (e) {
      bad++;
      msg = `FAIL ${f.slug}: ${e.message}  ${f.pdf}`;
    }
    console.log(msg);
  }
  console.log(bad ? `\n${bad} broken link(s).` : '\nAll links OK.');
  process.exit(bad ? 1 : 0);
})();
