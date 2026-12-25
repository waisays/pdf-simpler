/* PDF Simpler Rechnung – the invoice PDF.
 * Layout after DIN 5008 form B (address field fits a DL/C5/C6 window envelope),
 * PDF/A-3b with the EN 16931 XML attached as factur-x.xml (ZUGFeRD 2 / Factur-X, profile EN 16931).
 */
(function (root) {
  'use strict';
  const C = root.RechnungCore; const K = root.DocKit;

  const FX_NS = 'urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#';
  function facturXmp() {
    const prop = (name, desc) => `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${name}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${desc}</pdfaProperty:description></rdf:li>`;
    return `<rdf:Description rdf:about="" xmlns:fx="${FX_NS}"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>`
      + '<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">'
      + '<pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource">'
      + `<pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>${FX_NS}</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix>`
      + '<pdfaSchema:property><rdf:Seq>'
      + prop('DocumentFileName', 'The name of the embedded XML document')
      + prop('DocumentType', 'The type of the hybrid document in capital letters, e.g. INVOICE or ORDER')
      + prop('Version', 'The actual version of the standard applying to the embedded XML document')
      + prop('ConformanceLevel', 'The conformance level of the embedded XML document')
      + '</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>';
  }

  /** QR code as vector squares. */
  function drawQr(page, text, x, yTop, size, color) {
    const qr = root.qrcode(0, 'M'); qr.addData(text, 'Byte'); qr.make();
    const n = qr.getModuleCount(); const quiet = 0; const cell = size / (n + quiet * 2);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) page.drawRectangle({ x: x + (c + quiet) * cell, y: yTop - (r + quiet + 1) * cell, width: cell + 0.02, height: cell + 0.02, color });
      }
    }
  }

  /**
   * Builds the invoice. opts: { zugferd: true } attaches factur-x.xml and makes it PDF/A-3.
   * Returns Uint8Array.
   */
  async function build(inv, opts = {}) {
    const { PDFDocument, rgb, AFRelationship } = root.PDFLib;
    const zugferd = opts.zugferd !== false;
    const c = C.compute(inv);
    const s = inv.seller || {}; const b = inv.buyer || {};
    const accent = K.hexColor(inv.color || '#dd0000');
    const ink = rgb(0.07, 0.07, 0.07); const muted = rgb(0.38, 0.4, 0.44); const line = rgb(0.82, 0.83, 0.86);
    const doc = await PDFDocument.create({ updateMetadata: false });
    const f = await K.embedFonts(doc, ['sans', 'sansBold']);
    const R = f.sans; const B = f.sansBold;
    const logo = await K.embedImage(doc, s.logo);
    const [W, H] = K.A4; const mm = K.MM;
    const left = 25 * mm; const right = W - 20 * mm; const width = right - left;
    const footerTop = 30 * mm; // content must stay above this
    const isCredit = inv.type === '381';
    const title = isCredit ? 'Rechnungskorrektur' : 'Rechnung';
    const t = (p, text, x, y, size, font = R, color = ink) => p.drawText(K.safe(text, font), { x, y, size, font, color });
    const tr = (p, text, xRight, y, size, font = R, color = ink) => { const st = K.safe(text, font); p.drawText(st, { x: xRight - font.widthOfTextAtSize(st, size), y, size, font, color }); };
    const pages = [];

    function footer(p) {
      // fold marks (DIN 5008: 105 mm and 210 mm) and punch mark (148.5 mm)
      [105, 210].forEach((m) => p.drawLine({ start: { x: 5 * mm, y: H - m * mm }, end: { x: 10 * mm, y: H - m * mm }, thickness: 0.4, color: line }));
      p.drawLine({ start: { x: 5 * mm, y: H - 148.5 * mm }, end: { x: 12 * mm, y: H - 148.5 * mm }, thickness: 0.4, color: line });
      p.drawLine({ start: { x: left, y: 24 * mm }, end: { x: right, y: 24 * mm }, thickness: 0.5, color: line });
      const cols = [
        [s.name, s.street, [s.zip, s.city].filter(Boolean).join(' '), s.country && s.country !== 'DE' ? s.country : ''],
        [s.phone ? 'Tel. ' + s.phone : '', s.email, s.web],
        [s.bank, s.iban ? 'IBAN ' + C.formatIban(s.iban) : '', s.bic ? 'BIC ' + s.bic : ''],
        [s.taxNumber ? 'St.-Nr. ' + s.taxNumber : '', s.vatId ? 'USt-IdNr. ' + C.cleanVat(s.vatId) : '', s.register, s.manager ? 'GF: ' + s.manager : ''],
      ].map((col) => col.filter((v) => String(v || '').trim()));
      const cw = width / 4;
      cols.forEach((col, i) => col.slice(0, 4).forEach((v, j) => {
        const lines = K.wrap(v, R, 6.8, cw - 6);
        t(p, lines[0] || '', left + i * cw, 20 * mm - j * 9, 6.8, R, muted);
      }));
    }
    function newPage() {
      const p = doc.addPage([W, H]); pages.push(p); return p;
    }

    // ── page 1 header ──
    let p = newPage();
    if (logo) {
      const maxW = 60 * mm; const maxH = 22 * mm;
      const k = Math.min(maxW / logo.width, maxH / logo.height);
      p.drawImage(logo, { x: right - logo.width * k, y: H - 12 * mm - logo.height * k, width: logo.width * k, height: logo.height * k });
    } else {
      tr(p, s.name || '', right, H - 20 * mm, 15, B, accent);
    }
    // sender line above the address (return address)
    const back = [s.name, s.street, [s.zip, s.city].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    t(p, K.wrap(back, R, 7, 85 * mm)[0] || '', left, H - 52 * mm, 7, R, muted);
    p.drawLine({ start: { x: left, y: H - 53.2 * mm }, end: { x: left + 85 * mm, y: H - 53.2 * mm }, thickness: 0.3, color: line });
    // address field: 85 × 27.3 mm from 62.7 mm (form B)
    const addr = [b.name, b.contact ? (b.contactPrefix || '') + b.contact : '', b.street, b.street2, [b.zip, b.city].filter(Boolean).join(' '), b.country && b.country !== 'DE' ? countryName(b.country) : '']
      .filter((v) => String(v || '').trim());
    let ay = H - 62 * mm;
    addr.slice(0, 6).forEach((v) => { t(p, K.wrap(v, R, 10, 85 * mm)[0], left, ay, 10); ay -= 12.4; });

    // information block (right, from 50 mm)
    const info = [
      [isCredit ? 'Korrektur-Nr.' : 'Rechnungs-Nr.', inv.number],
      ['Rechnungsdatum', C.deDate(inv.issueDate)],
      inv.deliveryMode === 'period' ? ['Leistungszeitraum', `${C.deDate(inv.periodStart)} – ${C.deDate(inv.periodEnd)}`]
        : ['Leistungsdatum', inv.deliveryMode === 'date' ? C.deDate(inv.deliveryDate) : C.deDate(inv.issueDate)],
      isCredit && inv.originalNumber ? ['Zu Rechnung', inv.originalNumber + (inv.originalDate ? ' vom ' + C.deDate(inv.originalDate) : '')] : null,
      b.customerNo ? ['Kunden-Nr.', b.customerNo] : null,
      inv.orderRef ? ['Ihre Bestellung', inv.orderRef] : null,
      b.reference ? ['Leitweg-ID / Ref.', b.reference] : null,
      b.vatId ? ['USt-IdNr. Kunde', C.cleanVat(b.vatId)] : null,
      s.contact ? ['Ansprechpartner', s.contact] : null,
    ].filter(Boolean);
    const ix = 125 * mm; let iy = H - 52 * mm;
    info.forEach(([k, v]) => {
      t(p, k, ix, iy, 8, R, muted);
      const vl = K.wrap(v, B, 8.5, right - ix - 27 * mm);
      vl.forEach((vv, i) => tr(p, vv, right, iy - i * 10, 8.5, B));
      iy -= 11.5 + (vl.length - 1) * 10;
    });

    // subject
    let y = Math.min(H - 103 * mm, iy - 14);
    t(p, `${title} ${inv.number || ''}`.trim(), left, y, 15, B, ink);
    y -= 22;
    const para = (text, size = 9.5, font = R, color = ink, gap = 5) => {
      for (const l of K.wrap(text, font, size, width)) {
        if (y < footerTop + 20) { footer(p); p = newPage(); y = H - 25 * mm; }
        t(p, l, left, y, size, font, color); y -= size * 1.38;
      }
      y -= gap;
    };
    if (String(inv.intro || '').trim()) para(inv.intro, 9.5);

    // ── items table ──
    // column anchors in mm from the left margin (right-aligned numbers end at their anchor)
    const showVat = c.mode === 'standard';
    const cols = { pos: left, desc: left + 9 * mm, qty: left + 94 * mm, unit: left + 96 * mm,
      price: left + (showVat ? 130 : 140) * mm, vat: left + 141.5 * mm, total: right - 2 };
    const descW = cols.qty - cols.desc - 15 * mm;
    function head() {
      p.drawRectangle({ x: left, y: y - 5, width, height: 17, color: rgb(0.95, 0.95, 0.96) });
      t(p, 'Pos.', cols.pos + 2, y, 8, B, muted);
      t(p, 'Beschreibung', cols.desc, y, 8, B, muted);
      tr(p, 'Menge', cols.qty, y, 8, B, muted);
      t(p, 'Einheit', cols.unit, y, 8, B, muted);
      tr(p, 'Einzelpreis', cols.price, y, 8, B, muted);
      if (showVat) tr(p, 'USt.', cols.vat, y, 8, B, muted);
      tr(p, 'Gesamt', cols.total, y, 8, B, muted);
      y -= 20;
    }
    head();
    const cur = inv.currency || 'EUR';
    for (const l of c.lines) {
      const dl = K.wrap(l.desc, B, 9, descW);
      const xl = l.details ? K.wrap(l.details, R, 8, descW) : [];
      const h = dl.length * 12 + xl.length * 10.5 + 6;
      if (y - h < footerTop + 10) {
        tr(p, 'Fortsetzung auf der nächsten Seite', right, y - 2, 8, R, muted);
        footer(p); p = newPage(); y = H - 25 * mm; head();
      }
      t(p, String(l.no), cols.pos + 2, y, 9, R, muted);
      dl.forEach((v, i) => t(p, v, cols.desc, y - i * 12, 9, B));
      xl.forEach((v, i) => t(p, v, cols.desc, y - dl.length * 12 - i * 10.5 + 1, 8, R, muted));
      tr(p, C.qtyText(l.qty), cols.qty, y, 9);
      t(p, C.unitLabel(l.unit), cols.unit, y, 9);
      tr(p, C.money(l.price, cur).replace(' €', ''), cols.price, y, 9);
      if (showVat) tr(p, `${String(l.rate).replace('.', ',')} %`, cols.vat, y, 9);
      tr(p, C.money(l.net, cur), cols.total, y, 9, B);
      y -= h;
      p.drawLine({ start: { x: left, y: y + 9 }, end: { x: right, y: y + 9 }, thickness: 0.4, color: line });
    }

    // ── totals ──
    const rows = [['Summe netto', C.money(c.lineTotal, cur)]];
    c.groups.forEach((g) => {
      if (g.category === 'S' || (c.mode === 'standard' && g.category === 'Z')) rows.push([`zzgl. ${String(g.rate).replace('.', ',')} % USt. auf ${C.money(g.basis, cur)}`, C.money(g.tax, cur)]);
    });
    const need = rows.length * 14 + 40;
    if (y - need < footerTop + 10) { footer(p); p = newPage(); y = H - 25 * mm; }
    y -= 4;
    const tx = left + 95 * mm;
    rows.forEach(([k, v]) => { t(p, k, tx, y, 9, R, muted); tr(p, v, right - 2, y, 9); y -= 14; });
    p.drawRectangle({ x: tx - 4, y: y - 6, width: right - tx + 4, height: 20, color: accent, opacity: 0.08 });
    t(p, isCredit ? 'Gutschriftsbetrag' : 'Rechnungsbetrag', tx, y, 10.5, B);
    tr(p, C.money(c.grand, cur), right - 2, y, 10.5, B);
    y -= 20;
    if (c.prepaid) {
      t(p, 'abzgl. Anzahlung', tx, y, 9, R, muted); tr(p, '− ' + C.money(c.prepaid, cur), right - 2, y, 9); y -= 14;
      t(p, 'Zahlbetrag', tx, y, 10, B); tr(p, C.money(c.due, cur), right - 2, y, 10, B); y -= 18;
    }
    y -= 6;

    // tax note (§ 14a UStG)
    const note = C.TAX_MODES[c.mode].note;
    if (note) para(note, 9, B, ink, 4);
    if (c.mode === 'standard' && c.groups.some((g) => g.category === 'Z')) para('Positionen mit 0 % USt.: Nullsteuersatz nach § 12 Abs. 3 UStG.', 8.5, R, muted, 4);

    // payment
    const terms = C.paymentTermsText(inv, c);
    const giro = C.giroCode(inv);
    const payLines = [];
    if (inv.payment === 'transfer' && s.iban) {
      payLines.push(`Bitte überweisen Sie ${C.money(c.due, cur)} unter Angabe der Rechnungsnummer ${inv.number} auf folgendes Konto:`);
      payLines.push(`Kontoinhaber: ${s.accountHolder || s.name}`);
      payLines.push(`IBAN: ${C.formatIban(s.iban)}${s.bic ? '   BIC: ' + s.bic : ''}${s.bank ? '   ' + s.bank : ''}`);
    } else if (inv.payment === 'cash') payLines.push('Betrag dankend in bar erhalten bzw. zahlbar in bar.');
    else if (inv.payment === 'other' && inv.paymentOther) payLines.push(inv.paymentOther);
    const qrSize = 27 * mm;
    const textW = giro ? width - qrSize - 8 * mm : width;
    const payText = [terms, ...payLines].filter(Boolean);
    const payH = payText.reduce((h, v) => h + K.wrap(v, R, 9, textW).length * 12.4 + 3, 0);
    const blockH = Math.max(payH, giro ? qrSize + 12 : 0) + 8;
    if (y - blockH < footerTop + 8) { footer(p); p = newPage(); y = H - 25 * mm; }
    const blockTop = y;
    payText.forEach((v, i) => {
      K.wrap(v, i === 0 && terms ? B : R, 9, textW).forEach((l) => { t(p, l, left, y, 9, i === 0 && terms ? B : R); y -= 12.4; });
      y -= 3;
    });
    if (giro) {
      drawQr(p, giro, right - qrSize, blockTop + 8, qrSize, ink);
      t(p, 'GiroCode: mit der', right - qrSize, blockTop + 8 - qrSize - 9, 6.5, R, muted);
      t(p, 'Banking-App scannen', right - qrSize, blockTop + 8 - qrSize - 17, 6.5, R, muted);
      y = Math.min(y, blockTop - qrSize - 14);
    }
    y -= 4;
    if (String(inv.closing || '').trim()) para(inv.closing, 9.5);

    // footers and page numbers
    footer(p);
    pages.forEach((pg, i) => {
      if (pages.length > 1) tr(pg, `Seite ${i + 1} von ${pages.length}`, right, 27 * mm, 7.5, R, muted);
    });

    // ── PDF/A-3 + factur-x.xml ──
    const meta = {
      title: `${title} ${inv.number || ''}`.trim(), author: s.name || '', subject: `${title} an ${b.name || ''}`.trim(),
      keywords: [title, String(inv.number || ''), 'ZUGFeRD', 'Factur-X', 'E-Rechnung'], creator: 'PDF Simpler Rechnung (rechnung.pdfsimpler.com)',
    };
    if (zugferd) {
      const xml = new TextEncoder().encode(C.toXml(inv, 'en16931'));
      const when = await K.makePdfA(doc, meta, facturXmp());
      await doc.attach(xml, 'factur-x.xml', {
        mimeType: 'text/xml', description: 'Factur-X/ZUGFeRD Rechnungsdaten (EN 16931)',
        creationDate: when, modificationDate: when, afRelationship: AFRelationship.Alternative,
      });
    } else {
      await K.makePdfA(doc, meta);
    }
    return doc.save({ useObjectStreams: false });
  }

  const COUNTRIES = { AT: 'Österreich', BE: 'Belgien', BG: 'Bulgarien', CH: 'Schweiz', CY: 'Zypern', CZ: 'Tschechien', DE: 'Deutschland', DK: 'Dänemark', EE: 'Estland', ES: 'Spanien', FI: 'Finnland', FR: 'Frankreich', GB: 'Vereinigtes Königreich', GR: 'Griechenland', HR: 'Kroatien', HU: 'Ungarn', IE: 'Irland', IT: 'Italien', LI: 'Liechtenstein', LT: 'Litauen', LU: 'Luxemburg', LV: 'Lettland', MT: 'Malta', NL: 'Niederlande', NO: 'Norwegen', PL: 'Polen', PT: 'Portugal', RO: 'Rumänien', SE: 'Schweden', SI: 'Slowenien', SK: 'Slowakei', TR: 'Türkei', US: 'USA' };
  function countryName(code) { return COUNTRIES[code] || code; }

  root.RechnungPdf = { build, COUNTRIES, countryName };
})(typeof self !== 'undefined' ? self : this);
