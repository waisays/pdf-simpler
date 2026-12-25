/* PDF Simpler Rechnung – core: amounts, legal checks (§ 14 UStG) and the e-invoice XML.
 * Pure functions, no DOM: runs in the browser (window.RechnungCore) and in Node (tests).
 *
 * XML: UN/CEFACT Cross Industry Invoice (CII, D16B), EN 16931.
 *  - profile 'xrechnung': BT-24 = XRechnung 3.0 CIUS (KoSIT), for public-sector and B2B e-invoices
 *  - profile 'en16931':   BT-24 = EN 16931, embedded as factur-x.xml in the ZUGFeRD / Factur-X PDF
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RechnungCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const XR_ID = 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0';
  const EN_ID = 'urn:cen.eu:en16931:2017';
  const PEPPOL_PROCESS = 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0';

  /** Units (UN/ECE Recommendation 20), as German labels. */
  const UNITS = [
    ['H87', 'Stück', 'Stk.'], ['HUR', 'Stunde', 'Std.'], ['DAY', 'Tag', 'Tag'], ['WEE', 'Woche', 'Woche'],
    ['MON', 'Monat', 'Monat'], ['ANN', 'Jahr', 'Jahr'], ['MIN', 'Minute', 'Min.'], ['LS', 'Pauschale', 'pausch.'],
    ['KMT', 'Kilometer', 'km'], ['MTR', 'Meter', 'm'], ['MTK', 'Quadratmeter', 'm²'], ['MTQ', 'Kubikmeter', 'm³'],
    ['KGM', 'Kilogramm', 'kg'], ['TNE', 'Tonne', 't'], ['LTR', 'Liter', 'l'], ['SET', 'Set', 'Set'], ['XPK', 'Paket', 'Pak.'],
  ];
  const unitLabel = (code) => (UNITS.find((u) => u[0] === code) || [code, code, code])[2];

  /** Tax treatment of the whole invoice. */
  const TAX_MODES = {
    standard: { label: 'Regelbesteuerung (19 % / 7 %)' },
    kleinunternehmer: {
      label: 'Kleinunternehmer (§ 19 UStG)', category: 'E',
      reason: 'Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG',
      note: 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet (Kleinunternehmerregelung).',
    },
    reverse: {
      label: 'Reverse Charge (§ 13b UStG)', category: 'AE', reasonCode: 'VATEX-EU-AE',
      reason: 'Steuerschuldnerschaft des Leistungsempfängers',
      note: 'Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge, § 13b UStG).',
    },
    eu: {
      label: 'Innergemeinschaftliche Lieferung (§ 4 Nr. 1b UStG)', category: 'K', reasonCode: 'VATEX-EU-IC',
      reason: 'Steuerfreie innergemeinschaftliche Lieferung',
      note: 'Steuerfreie innergemeinschaftliche Lieferung gemäß § 4 Nr. 1b i. V. m. § 6a UStG.',
    },
    export: {
      label: 'Ausfuhrlieferung Drittland (§ 4 Nr. 1a UStG)', category: 'G', reasonCode: 'VATEX-EU-G',
      reason: 'Steuerfreie Ausfuhrlieferung',
      note: 'Steuerfreie Ausfuhrlieferung gemäß § 4 Nr. 1a i. V. m. § 6 UStG.',
    },
  };

  const EU = 'AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split(' ');

  // ── numbers ──────────────────────────────────────────────────────
  /** Rounds half away from zero to 2 decimals without binary float surprises (1.005 → 1.01). */
  function round2(n) {
    const s = Math.sign(n) || 1;
    return s * Math.round(Number((Math.abs(n) + 'e2')) + 1e-9) / 100;
  }
  const num = (v) => {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    const s = String(v == null ? '' : v).trim().replace(/\s/g, '');
    if (!s) return 0;
    // "1.234,56" (German) or "1234.56"
    const n = /,\d{1,}$/.test(s) || (s.includes(',') && !s.includes('.')) ? Number(s.replace(/\./g, '').replace(',', '.')) : Number(s.replace(/,/g, ''));
    return isFinite(n) ? n : 0;
  };
  const fix2 = (n) => round2(n).toFixed(2);
  /** Decimal for XML: up to 4 places, no trailing zeros below 2 (prices, quantities). */
  function dec(n, min = 0) {
    let s = (Math.round(n * 10000) / 10000).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
    if (min) { const [a, b = ''] = s.split('.'); s = a + '.' + (b + '0'.repeat(min)).slice(0, Math.max(min, b.length)); }
    return s;
  }
  function money(n, currency = 'EUR') {
    const s = round2(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return currency === 'EUR' ? s + ' €' : s + ' ' + currency;
  }
  function qtyText(n) { return Number(n).toLocaleString('de-DE', { maximumFractionDigits: 4 }); }

  // ── dates ────────────────────────────────────────────────────────
  const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d + 'T00:00:00Z'));
  const d102 = (d) => d.replace(/-/g, '');
  function addDays(d, days) {
    const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + Number(days || 0));
    return t.toISOString().slice(0, 10);
  }
  function deDate(d) { return isDate(d) ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : ''; }

  // ── identifiers ──────────────────────────────────────────────────
  const cleanIban = (s) => String(s || '').replace(/\s+/g, '').toUpperCase();
  function ibanValid(s) {
    const iban = cleanIban(s);
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
    const r = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
    let m = 0; for (const ch of r) m = (m * 10 + Number(ch)) % 97;
    return m === 1;
  }
  const formatIban = (s) => cleanIban(s).replace(/(.{4})/g, '$1 ').trim();
  const cleanVat = (s) => String(s || '').replace(/[\s.\-]/g, '').toUpperCase();
  function vatValid(s) {
    const v = cleanVat(s);
    if (!v) return false;
    if (v.startsWith('DE')) return /^DE\d{9}$/.test(v);
    return /^(ATU\d{8}|[A-Z]{2}[0-9A-Z+*]{2,13}|EL\d{9}|XI[0-9A-Z]{5,12})$/.test(v);
  }
  const emailValid = (s) => /^[^@\s]+@([^@.\s]+\.)+[^@.\s]+$/.test(String(s || '').trim());

  // ── calculation ──────────────────────────────────────────────────
  /** Lines, VAT breakdown and totals, rounded the EN 16931 way (line totals, then per VAT group). */
  function compute(inv) {
    const mode = TAX_MODES[inv.taxMode] ? inv.taxMode : 'standard';
    const items = (inv.items || []).filter((it) => String(it.desc || '').trim() || num(it.price));
    const lines = items.map((it, i) => {
      const qty = num(it.qty === '' || it.qty == null ? 1 : it.qty);
      const price = num(it.price);
      let category; let rate;
      if (mode === 'standard') { rate = num(it.vat); category = rate > 0 ? 'S' : 'Z'; }
      else { rate = 0; category = TAX_MODES[mode].category; }
      return { no: i + 1, desc: String(it.desc || '').trim(), details: String(it.details || '').trim(), qty, unit: it.unit || 'H87', price, net: round2(qty * price), rate, category };
    });
    const map = new Map();
    for (const l of lines) {
      const k = l.category + '|' + l.rate;
      if (!map.has(k)) map.set(k, { category: l.category, rate: l.rate, basis: 0 });
      map.get(k).basis += l.net;
    }
    const groups = [...map.values()].map((g) => {
      const basis = round2(g.basis);
      const m = TAX_MODES[mode];
      return {
        category: g.category, rate: g.rate, basis, tax: round2(basis * g.rate / 100),
        reason: mode === 'standard' ? (g.category === 'Z' ? '' : '') : m.reason, reasonCode: m.reasonCode || '',
      };
    }).sort((a, b) => b.rate - a.rate);
    const lineTotal = round2(lines.reduce((s, l) => s + l.net, 0));
    const taxTotal = round2(groups.reduce((s, g) => s + g.tax, 0));
    const grand = round2(lineTotal + taxTotal);
    const prepaid = round2(num(inv.prepaid));
    const due = round2(grand - prepaid);
    const dueDate = isDate(inv.issueDate) && inv.dueDays !== '' && inv.dueDays != null ? addDays(inv.issueDate, num(inv.dueDays)) : '';
    const skontoDays = Math.round(num(inv.skontoDays)); const skontoPct = num(inv.skontoPercent);
    const skonto = skontoDays > 0 && skontoPct > 0 ? { days: skontoDays, percent: skontoPct, amount: round2(due * skontoPct / 100), payable: round2(due - due * skontoPct / 100) } : null;
    return { mode, lines, groups, lineTotal, taxTotal, grand, prepaid, due, dueDate, skonto };
  }

  // ── checks ───────────────────────────────────────────────────────
  /**
   * Checks the invoice against § 14 Abs. 4 UStG (needed for any invoice) and,
   * for the e-invoice, against the XRechnung 3.0 / EN 16931 business rules.
   * Returns { errors: [...], xmlErrors: [...], warnings: [...] }, each { field, msg }.
   */
  function check(inv) {
    const errors = []; const xmlErrors = []; const warnings = [];
    const e = (field, msg) => errors.push({ field, msg });
    const x = (field, msg) => xmlErrors.push({ field, msg });
    const w = (field, msg) => warnings.push({ field, msg });
    const s = inv.seller || {}; const b = inv.buyer || {};
    const c = compute(inv);
    const has = (v) => String(v || '').trim() !== '';

    // § 14 Abs. 4 Nr. 1 – name and address of both parties
    if (!has(s.name)) e('seller.name', 'Ihr Name bzw. Firmenname fehlt (§ 14 Abs. 4 Nr. 1 UStG).');
    if (!has(s.street) || !has(s.zip) || !has(s.city)) e('seller.street', 'Ihre vollständige Anschrift fehlt (Straße, PLZ, Ort).');
    if (!has(b.name)) e('buyer.name', 'Name bzw. Firma des Kunden fehlt (§ 14 Abs. 4 Nr. 1 UStG).');
    if (!has(b.street) || !has(b.zip) || !has(b.city)) e('buyer.street', 'Vollständige Anschrift des Kunden fehlt.');
    // Nr. 2 – tax number or VAT id
    if (!has(s.taxNumber) && !has(s.vatId)) e('seller.taxNumber', 'Steuernummer oder USt-IdNr. fehlt (§ 14 Abs. 4 Nr. 2 UStG).');
    if (has(s.vatId) && !vatValid(s.vatId)) e('seller.vatId', 'Ihre USt-IdNr. hat kein gültiges Format (z. B. DE123456789).');
    // Nr. 3 / 4 – date and number
    if (!isDate(inv.issueDate)) e('issueDate', 'Rechnungsdatum fehlt (§ 14 Abs. 4 Nr. 3 UStG).');
    if (!has(inv.number)) e('number', 'Rechnungsnummer fehlt (§ 14 Abs. 4 Nr. 4 UStG).');
    // Nr. 5 – quantity and description
    if (!c.lines.length) e('items', 'Mindestens eine Position mit Beschreibung und Preis ist nötig.');
    c.lines.forEach((l) => {
      if (!l.desc) e('items', `Position ${l.no}: Beschreibung fehlt (§ 14 Abs. 4 Nr. 5 UStG).`);
      if (!(l.qty > 0)) e('items', `Position ${l.no}: Menge muss größer als 0 sein.`);
      if (l.price < 0) e('items', `Position ${l.no}: negativer Preis – für Rabatte bitte eine Gutschrift oder einen reduzierten Einzelpreis verwenden.`);
    });
    // Nr. 6 – time of supply
    if (inv.deliveryMode === 'period') {
      if (!isDate(inv.periodStart) || !isDate(inv.periodEnd)) e('periodStart', 'Leistungszeitraum unvollständig (§ 14 Abs. 4 Nr. 6 UStG).');
      else if (inv.periodEnd < inv.periodStart) e('periodEnd', 'Leistungszeitraum: Ende liegt vor dem Beginn.');
    } else if (inv.deliveryMode === 'date' && !isDate(inv.deliveryDate)) e('deliveryDate', 'Liefer-/Leistungsdatum fehlt (§ 14 Abs. 4 Nr. 6 UStG).');
    // Credit note
    if (inv.type === '381' && (!has(inv.originalNumber))) e('originalNumber', 'Bei einer Rechnungskorrektur die Nummer der ursprünglichen Rechnung angeben.');

    // Tax mode specifics (§ 14a UStG)
    const mode = c.mode;
    if (mode === 'reverse') {
      if (!vatValid(s.vatId)) e('seller.vatId', 'Reverse Charge: Ihre USt-IdNr. ist erforderlich.');
      if (!vatValid(b.vatId)) e('buyer.vatId', 'Reverse Charge: USt-IdNr. des Kunden ist erforderlich (§ 14a Abs. 1 UStG).');
    }
    if (mode === 'eu') {
      if (!vatValid(s.vatId)) e('seller.vatId', 'Innergemeinschaftliche Lieferung: Ihre USt-IdNr. ist erforderlich (§ 14a Abs. 3 UStG).');
      if (!vatValid(b.vatId)) e('buyer.vatId', 'Innergemeinschaftliche Lieferung: USt-IdNr. des Kunden ist erforderlich (§ 14a Abs. 3 UStG).');
      if (!EU.includes(b.country) || b.country === 'DE') e('buyer.country', 'Innergemeinschaftliche Lieferung: der Kunde muss in einem anderen EU-Land sitzen.');
      if (inv.deliveryMode === 'same') x('deliveryDate', 'E-Rechnung: bei innergemeinschaftlicher Lieferung ein Lieferdatum oder einen Zeitraum angeben (BR-IC-11).');
    }
    if (mode === 'export' && EU.includes(b.country)) w('buyer.country', 'Ausfuhrlieferung: der Kunde sitzt in der EU – meist ist das eine innergemeinschaftliche Lieferung.');
    if (mode === 'standard' && c.lines.some((l) => ![19, 7, 0].includes(l.rate))) w('items', 'In Deutschland gelten 19 % oder 7 % (0 % nur in Sonderfällen, z. B. Photovoltaik).');

    // E-invoice (XRechnung 3.0 / EN 16931)
    if (!has(s.contact)) x('seller.contact', 'E-Rechnung: Ansprechpartner fehlt (BR-DE-5).');
    if (!/([0-9].*){3,}/.test(s.phone || '')) x('seller.phone', 'E-Rechnung: Telefonnummer fehlt (BR-DE-6).');
    if (!emailValid(s.email)) x('seller.email', 'E-Rechnung: gültige E-Mail-Adresse fehlt (BR-DE-7).');
    if (!has(b.reference)) w('buyer.reference', 'E-Rechnung: ohne Leitweg-ID / Käuferreferenz wird die Rechnungsnummer als Käuferreferenz (BT-10) eingetragen. Öffentliche Auftraggeber verlangen ihre Leitweg-ID.');
    if (!has(s.country)) x('seller.country', 'Land fehlt.');
    if (!has(b.country)) x('buyer.country', 'Land des Kunden fehlt.');
    if (inv.payment === 'transfer') {
      if (!has(s.iban)) x('seller.iban', 'Überweisung: IBAN fehlt (BR-DE-23).');
      else if (!ibanValid(s.iban)) e('seller.iban', 'Die IBAN ist ungültig (Prüfziffer stimmt nicht).');
    }
    if (c.due < 0) e('items', 'Der Zahlbetrag ist negativ.');
    if (c.grand > 0 && c.grand <= 250 && mode === 'standard') w('', 'Kleinbetragsrechnung (bis 250 € brutto, § 33 UStDV): weniger Pflichtangaben nötig – eine vollständige Rechnung ist aber immer richtig.');
    return { errors, xmlErrors, warnings };
  }

  // ── XML ──────────────────────────────────────────────────────────
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    // XML 1.0 forbids most control characters
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const el = (name, value, attrs = '') => (value === '' || value == null ? '' : `<${name}${attrs}>${esc(value)}</${name}>`);
  const date102 = (name, d) => `<${name}><udt:DateTimeString format="102">${d102(d)}</udt:DateTimeString></${name}>`;

  function party(tag, p, { seller }) {
    const vat = cleanVat(p.vatId);
    const contact = seller
      ? `<ram:DefinedTradeContact>${el('ram:PersonName', p.contact)}${p.phone ? `<ram:TelephoneUniversalCommunication>${el('ram:CompleteNumber', p.phone)}</ram:TelephoneUniversalCommunication>` : ''}${p.email ? `<ram:EmailURIUniversalCommunication>${el('ram:URIID', p.email.trim())}</ram:EmailURIUniversalCommunication>` : ''}</ram:DefinedTradeContact>`
      : (p.contact ? `<ram:DefinedTradeContact>${el('ram:PersonName', p.contact)}</ram:DefinedTradeContact>` : '');
    const legal = seller && p.register ? `<ram:SpecifiedLegalOrganization>${el('ram:ID', p.register)}${el('ram:TradingBusinessName', p.name)}</ram:SpecifiedLegalOrganization>` : '';
    // BR-CO-26: without a VAT id the seller needs another identifier (BT-29); the tax number serves.
    const sellerId = seller && !vat && p.taxNumber ? el('ram:ID', String(p.taxNumber).trim()) : '';
    return `<ram:${tag}>${sellerId}${el('ram:Name', p.name)}${legal}${contact}`
      + `<ram:PostalTradeAddress>${el('ram:PostcodeCode', p.zip)}${el('ram:LineOne', p.street)}${el('ram:LineTwo', p.street2)}${el('ram:CityName', p.city)}${el('ram:CountryID', p.country || 'DE')}</ram:PostalTradeAddress>`
      + (p.email && emailValid(p.email) ? `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${esc(p.email.trim())}</ram:URIID></ram:URIUniversalCommunication>` : '')
      + (vat ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${esc(vat)}</ram:ID></ram:SpecifiedTaxRegistration>` : '')
      + (seller && p.taxNumber ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">${esc(String(p.taxNumber).trim())}</ram:ID></ram:SpecifiedTaxRegistration>` : '')
      + `</ram:${tag}>`;
  }

  function paymentTermsText(inv, c) {
    const parts = [];
    if (c.dueDate) parts.push(`Zahlbar bis ${deDate(c.dueDate)} ohne Abzug.`);
    if (c.skonto) parts.push(`Bei Zahlung innerhalb von ${c.skonto.days} Tagen ${String(c.skonto.percent).replace('.', ',')} % Skonto (${money(c.skonto.amount)}).`);
    if (String(inv.paymentNote || '').trim()) parts.push(String(inv.paymentNote).trim());
    return parts.join(' ');
  }

  /** CII XML. profile: 'xrechnung' (default) or 'en16931'. */
  function toXml(inv, profile = 'xrechnung') {
    const c = compute(inv);
    const s = inv.seller || {}; const b = inv.buyer || {};
    const cur = inv.currency || 'EUR';
    const modeNote = TAX_MODES[c.mode].note;
    const n = (content, code) => `<ram:IncludedNote><ram:Content>${esc(content)}</ram:Content>${code ? `<ram:SubjectCode>${code}</ram:SubjectCode>` : ''}</ram:IncludedNote>`;
    let noteXml = '';
    if (String(inv.intro || '').trim()) noteXml += n(inv.intro.trim());
    if (modeNote) noteXml += n(modeNote, 'TXD');
    if (String(inv.closing || '').trim()) noteXml += n(inv.closing.trim());
    if (s.register || s.manager) noteXml += n([s.manager ? `Geschäftsführung: ${s.manager}` : '', s.register ? `Registereintrag: ${s.register}` : ''].filter(Boolean).join(', '), 'REG');

    const lines = c.lines.map((l) => `<ram:IncludedSupplyChainTradeLineItem>`
      + `<ram:AssociatedDocumentLineDocument><ram:LineID>${l.no}</ram:LineID></ram:AssociatedDocumentLineDocument>`
      + `<ram:SpecifiedTradeProduct>${el('ram:Name', l.desc)}${el('ram:Description', l.details)}</ram:SpecifiedTradeProduct>`
      + `<ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${dec(l.price, 2)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>`
      + `<ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="${esc(l.unit)}">${dec(l.qty)}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>`
      + `<ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${l.category}</ram:CategoryCode><ram:RateApplicablePercent>${dec(l.rate, 2)}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`
      + `<ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${fix2(l.net)}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement>`
      + `</ram:IncludedSupplyChainTradeLineItem>`).join('');

    const buyerRef = String(b.reference || '').trim() || String(inv.number || '').trim();
    let delivery = '';
    if (c.mode === 'eu') delivery += `<ram:ShipToTradeParty>${el('ram:Name', b.name)}<ram:PostalTradeAddress>${el('ram:PostcodeCode', b.zip)}${el('ram:LineOne', b.street)}${el('ram:CityName', b.city)}${el('ram:CountryID', b.country)}</ram:PostalTradeAddress></ram:ShipToTradeParty>`;
    if (inv.deliveryMode === 'date' && isDate(inv.deliveryDate)) delivery += `<ram:ActualDeliverySupplyChainEvent>${date102('ram:OccurrenceDateTime', inv.deliveryDate)}</ram:ActualDeliverySupplyChainEvent>`;
    else if (inv.deliveryMode !== 'period' && isDate(inv.issueDate)) delivery += `<ram:ActualDeliverySupplyChainEvent>${date102('ram:OccurrenceDateTime', inv.issueDate)}</ram:ActualDeliverySupplyChainEvent>`;

    let means;
    if (inv.payment === 'transfer') {
      means = `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode>${el('ram:Information', 'SEPA-Überweisung')}`
        + `<ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${esc(cleanIban(s.iban))}</ram:IBANID>${el('ram:AccountName', s.accountHolder || s.name)}</ram:PayeePartyCreditorFinancialAccount>`
        + (String(s.bic || '').trim() ? `<ram:PayeeSpecifiedCreditorFinancialInstitution><ram:BICID>${esc(String(s.bic).replace(/\s/g, '').toUpperCase())}</ram:BICID></ram:PayeeSpecifiedCreditorFinancialInstitution>` : '')
        + `</ram:SpecifiedTradeSettlementPaymentMeans>`;
    } else if (inv.payment === 'cash') {
      means = `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>10</ram:TypeCode>${el('ram:Information', 'Barzahlung')}</ram:SpecifiedTradeSettlementPaymentMeans>`;
    } else {
      means = `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>ZZZ</ram:TypeCode>${el('ram:Information', String(inv.paymentOther || 'Zahlung nach Vereinbarung').trim())}</ram:SpecifiedTradeSettlementPaymentMeans>`;
    }

    const taxes = c.groups.map((g) => `<ram:ApplicableTradeTax><ram:CalculatedAmount>${fix2(g.tax)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode>`
      + el('ram:ExemptionReason', g.reason) + `<ram:BasisAmount>${fix2(g.basis)}</ram:BasisAmount><ram:CategoryCode>${g.category}</ram:CategoryCode>`
      + el('ram:ExemptionReasonCode', g.reasonCode) + `<ram:RateApplicablePercent>${dec(g.rate, 2)}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`).join('');

    const period = inv.deliveryMode === 'period' && isDate(inv.periodStart) && isDate(inv.periodEnd)
      ? `<ram:BillingSpecifiedPeriod>${date102('ram:StartDateTime', inv.periodStart)}${date102('ram:EndDateTime', inv.periodEnd)}</ram:BillingSpecifiedPeriod>` : '';

    let termsText = paymentTermsText(inv, c);
    if (profile === 'xrechnung' && c.skonto) {
      // XRechnung Skonto syntax (KoSIT), one line per discount, ends with a line break.
      termsText = (termsText ? termsText + '\n' : '') + `#SKONTO#TAGE=${c.skonto.days}#PROZENT=${c.skonto.percent.toFixed(2)}#\n`;
    }
    const terms = termsText || c.dueDate
      ? `<ram:SpecifiedTradePaymentTerms>${el('ram:Description', termsText)}${c.dueDate ? date102('ram:DueDateDateTime', c.dueDate) : ''}</ram:SpecifiedTradePaymentTerms>` : '';

    const preceding = inv.type === '381' && String(inv.originalNumber || '').trim()
      ? `<ram:InvoiceReferencedDocument>${el('ram:IssuerAssignedID', inv.originalNumber.trim())}${isDate(inv.originalDate) ? `<ram:FormattedIssueDateTime><qdt:DateTimeString format="102">${d102(inv.originalDate)}</qdt:DateTimeString></ram:FormattedIssueDateTime>` : ''}</ram:InvoiceReferencedDocument>` : '';

    return '<?xml version="1.0" encoding="UTF-8"?>\n'
      + '<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">'
      + `<rsm:ExchangedDocumentContext><ram:BusinessProcessSpecifiedDocumentContextParameter><ram:ID>${PEPPOL_PROCESS}</ram:ID></ram:BusinessProcessSpecifiedDocumentContextParameter>`
      + `<ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>${profile === 'en16931' ? EN_ID : XR_ID}</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>`
      + `<rsm:ExchangedDocument>${el('ram:ID', String(inv.number).trim())}<ram:TypeCode>${inv.type === '381' ? '381' : '380'}</ram:TypeCode>${date102('ram:IssueDateTime', inv.issueDate)}${noteXml}</rsm:ExchangedDocument>`
      + '<rsm:SupplyChainTradeTransaction>' + lines
      + `<ram:ApplicableHeaderTradeAgreement>${el('ram:BuyerReference', buyerRef)}${party('SellerTradeParty', s, { seller: true })}${party('BuyerTradeParty', b, { seller: false })}`
      + (String(inv.orderRef || '').trim() ? `<ram:BuyerOrderReferencedDocument>${el('ram:IssuerAssignedID', inv.orderRef.trim())}</ram:BuyerOrderReferencedDocument>` : '')
      + '</ram:ApplicableHeaderTradeAgreement>'
      + `<ram:ApplicableHeaderTradeDelivery>${delivery}</ram:ApplicableHeaderTradeDelivery>`
      + `<ram:ApplicableHeaderTradeSettlement>${el('ram:PaymentReference', String(inv.number).trim())}<ram:InvoiceCurrencyCode>${esc(cur)}</ram:InvoiceCurrencyCode>`
      + means + taxes + period + terms
      + `<ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>${fix2(c.lineTotal)}</ram:LineTotalAmount><ram:TaxBasisTotalAmount>${fix2(c.lineTotal)}</ram:TaxBasisTotalAmount>`
      + `<ram:TaxTotalAmount currencyID="${esc(cur)}">${fix2(c.taxTotal)}</ram:TaxTotalAmount><ram:GrandTotalAmount>${fix2(c.grand)}</ram:GrandTotalAmount>`
      + (c.prepaid ? `<ram:TotalPrepaidAmount>${fix2(c.prepaid)}</ram:TotalPrepaidAmount>` : '')
      + `<ram:DuePayableAmount>${fix2(c.due)}</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation>`
      + preceding
      + '</ram:ApplicableHeaderTradeSettlement></rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>\n';
  }

  /** EPC QR code ("GiroCode") payload for a SEPA credit transfer, version 002. */
  function giroCode(inv) {
    const s = inv.seller || {}; const c = compute(inv);
    if (inv.payment !== 'transfer' || !ibanValid(s.iban) || (inv.currency || 'EUR') !== 'EUR' || !(c.due > 0) || c.due > 999999999.99) return '';
    const name = String(s.accountHolder || s.name || '').trim().slice(0, 70);
    const text = `Rechnung ${String(inv.number || '').trim()}`.slice(0, 140);
    return ['BCD', '002', '1', 'SCT', String(s.bic || '').replace(/\s/g, '').toUpperCase(), name, cleanIban(s.iban), 'EUR' + c.due.toFixed(2), '', '', text].join('\n');
  }

  /** Next number from a pattern: RE-{JJJJ}-{NNNN}; counter per year when {JJJJ} is used. */
  function formatNumber(pattern, counter, date) {
    const y = (isDate(date) ? date : new Date().toISOString().slice(0, 10)).slice(0, 4);
    return String(pattern || 'RE-{JJJJ}-{NNNN}').replace(/\{JJJJ\}/g, y).replace(/\{JJ\}/g, y.slice(2)).replace(/\{MM\}/g, (isDate(date) ? date : '').slice(5, 7) || '01')
      .replace(/\{(N+)\}/g, (_, n) => String(counter).padStart(n.length, '0'));
  }

  return {
    UNITS, TAX_MODES, EU, XR_ID, EN_ID,
    round2, num, fix2, money, qtyText, unitLabel, deDate, addDays, isDate,
    ibanValid, formatIban, cleanIban, vatValid, cleanVat, emailValid,
    compute, check, toXml, giroCode, paymentTermsText, formatNumber,
  };
});
