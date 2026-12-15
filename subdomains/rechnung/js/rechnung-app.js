/* PDF Simpler Rechnung – the form, live checks, preview and downloads. Data stays in localStorage. */
(function () {
  'use strict';
  const C = window.RechnungCore; const P = window.RechnungPdf; const K = window.DocKit;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEY = { draft: 'rg.draft', seller: 'rg.seller', customers: 'rg.customers', seq: 'rg.seq', history: 'rg.history' };
  const DEFAULT_PATTERN = 'RE-{JJJJ}-{NNNN}';

  // ── state ──
  function seq() {
    const s = K.store.get(KEY.seq, { pattern: DEFAULT_PATTERN, counter: 1, year: new Date().getFullYear() });
    const y = new Date().getFullYear();
    if (/\{JJ(JJ)?\}/.test(s.pattern) && s.year !== y) { s.year = y; s.counter = 1; K.store.set(KEY.seq, s); }
    return s;
  }
  function nextNumber(date) { const s = seq(); return C.formatNumber(s.pattern, s.counter, date || K.today()); }
  function blankInvoice() {
    const seller = K.store.get(KEY.seller, { country: 'DE' });
    const issueDate = K.today();
    return {
      type: '380', number: nextNumber(issueDate), issueDate, deliveryMode: 'same', deliveryDate: '', periodStart: '', periodEnd: '',
      orderRef: '', originalNumber: '', originalDate: '', taxMode: 'standard', payment: seller.iban ? 'transfer' : 'transfer', dueDays: 14,
      paymentOther: '', skontoPercent: '', skontoDays: '', prepaid: '', currency: 'EUR', color: seller.color || '#dd0000',
      intro: 'Vielen Dank für Ihren Auftrag. Wir berechnen Ihnen folgende Leistungen:', closing: 'Mit freundlichen Grüßen',
      paymentNote: '', seller, buyer: { country: 'DE' }, items: [{ desc: '', details: '', qty: '1', unit: 'H87', price: '', vat: 19 }],
    };
  }
  let inv = K.store.get(KEY.draft, null) || blankInvoice();
  inv.seller = Object.assign({ country: 'DE' }, K.store.get(KEY.seller, {}), inv.seller || {});
  inv.buyer = Object.assign({ country: 'DE' }, inv.buyer || {});
  if (!Array.isArray(inv.items) || !inv.items.length) inv.items = blankInvoice().items;
  let attempted = false;

  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => (a[k] = a[k] || {}), o)[last] = v; };

  // ── static options ──
  const countries = Object.entries(P.COUNTRIES).sort((a, b) => a[1].localeCompare(b[1], 'de'));
  $$('select[data-countries]').forEach((sel) => {
    countries.forEach(([code, name]) => sel.append(new Option(name, code)));
  });
  Object.entries(C.TAX_MODES).forEach(([k, m]) => $('#taxMode').append(new Option(m.label, k)));
  const TAX_HINTS = {
    standard: 'Wählen Sie den Steuersatz je Position: 19 % (Regelsatz) oder 7 % (ermäßigt, z. B. Bücher, Lebensmittel).',
    kleinunternehmer: 'Keine Umsatzsteuer; der Pflichthinweis nach § 19 UStG wird automatisch eingefügt. Grenzen seit 2025: 25.000 € Vorjahr, 100.000 € laufendes Jahr.',
    reverse: 'Der Kunde schuldet die Umsatzsteuer (z. B. Bauleistungen oder Dienstleistungen an Unternehmen im EU-Ausland). Beide USt-IdNr. sind nötig.',
    eu: 'Lieferung von Waren an ein Unternehmen in einem anderen EU-Land. Beide USt-IdNr. sind nötig; denken Sie an die Zusammenfassende Meldung.',
    export: 'Lieferung von Waren in ein Land außerhalb der EU (z. B. Schweiz, USA). Den Ausfuhrnachweis bitte aufbewahren.',
  };

  // ── binding ──
  function fill() {
    $$('[data-k]').forEach((el) => {
      const v = getPath(inv, el.dataset.k);
      if (el.type === 'radio') el.checked = String(v ?? '') === el.value;
      else el.value = v == null ? '' : v;
    });
    $('#logo-remove').hidden = !inv.seller.logo;
    renderItems(); toggles(); renderCustomers(); renderHistory();
  }
  function toggles() {
    $$('.dm-date').forEach((e) => { e.hidden = inv.deliveryMode !== 'date'; });
    $$('.dm-period').forEach((e) => { e.hidden = inv.deliveryMode !== 'period'; });
    $$('.credit-only').forEach((e) => { e.hidden = inv.type !== '381'; });
    $$('.pay-other').forEach((e) => { e.hidden = inv.payment !== 'other'; });
    $('#taxMode-hint').textContent = TAX_HINTS[inv.taxMode] || '';
    $$('.item .vat').forEach((e) => { e.hidden = inv.taxMode !== 'standard'; });
  }
  document.addEventListener('input', onInput);
  document.addEventListener('change', onInput);
  function onInput(ev) {
    const el = ev.target;
    if (el.dataset && el.dataset.k) {
      if (el.type === 'radio' && !el.checked) return;
      setPath(inv, el.dataset.k, el.value);
      if (el.dataset.k === 'color') inv.seller.color = el.value;
      if (el.dataset.k === 'deliveryMode' || el.dataset.k === 'type' || el.dataset.k === 'payment' || el.dataset.k === 'taxMode') toggles();
      changed();
    } else if (el.dataset && el.dataset.item != null) {
      const it = inv.items[Number(el.dataset.item)];
      if (it) { it[el.dataset.f] = el.value; updateLineSum(Number(el.dataset.item)); changed(); }
    }
  }

  // ── items ──
  function renderItems() {
    const box = $('#items'); box.replaceChildren();
    inv.items.forEach((it, i) => {
      const d = document.createElement('div'); d.className = 'item';
      const unitOpts = C.UNITS.map(([code, name]) => `<option value="${code}"${code === (it.unit || 'H87') ? ' selected' : ''}>${name}</option>`).join('');
      const rate = String(it.vat ?? 19);
      d.innerHTML = `<div class="n"><span>Position ${i + 1}</span><span><button type="button" class="icon-btn" data-move="${i}" aria-label="Position ${i + 1} nach oben" title="Nach oben"${i === 0 ? ' disabled' : ''}>↑</button> <button type="button" class="icon-btn" data-del="${i}" aria-label="Position ${i + 1} löschen" title="Löschen">✕</button></span></div>
        <div class="desc"><label for="it-desc-${i}">Bezeichnung</label><input id="it-desc-${i}" data-item="${i}" data-f="desc" placeholder="z. B. Beratung, Webdesign, Ware …"></div>
        <div class="details"><label for="it-det-${i}">Details <span class="opt">(optional)</span></label><input id="it-det-${i}" data-item="${i}" data-f="details"></div>
        <div class="qty"><label for="it-qty-${i}">Menge</label><input id="it-qty-${i}" data-item="${i}" data-f="qty" inputmode="decimal"></div>
        <div class="unit"><label for="it-unit-${i}">Einheit</label><select id="it-unit-${i}" data-item="${i}" data-f="unit">${unitOpts}</select></div>
        <div class="price"><label for="it-price-${i}">Einzelpreis netto €</label><input id="it-price-${i}" data-item="${i}" data-f="price" inputmode="decimal" placeholder="0,00"></div>
        <div class="vat"${inv.taxMode !== 'standard' ? ' hidden' : ''}><label for="it-vat-${i}">USt.</label><select id="it-vat-${i}" data-item="${i}" data-f="vat"><option value="19"${rate === '19' ? ' selected' : ''}>19 %</option><option value="7"${rate === '7' ? ' selected' : ''}>7 %</option><option value="0"${rate === '0' ? ' selected' : ''}>0 %</option></select></div>
        <div class="sum" id="it-sum-${i}"></div>`;
      $(`#it-desc-${i}`, d).value = it.desc || '';
      $(`#it-det-${i}`, d).value = it.details || '';
      $(`#it-qty-${i}`, d).value = it.qty ?? '1';
      $(`#it-price-${i}`, d).value = it.price ?? '';
      box.append(d);
      updateLineSum(i, d);
    });
  }
  function updateLineSum(i, scope = document) {
    const it = inv.items[i]; const el = $(`#it-sum-${i}`, scope);
    if (el && it) el.textContent = C.money(C.round2(C.num(it.qty === '' ? 1 : it.qty) * C.num(it.price)));
  }
  $('#items').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]'); const mv = e.target.closest('[data-move]');
    if (del) { inv.items.splice(Number(del.dataset.del), 1); if (!inv.items.length) inv.items.push({ qty: '1', unit: 'H87', vat: 19 }); renderItems(); changed(); }
    if (mv) { const i = Number(mv.dataset.move); [inv.items[i - 1], inv.items[i]] = [inv.items[i], inv.items[i - 1]]; renderItems(); changed(); }
  });
  $('#add-item').addEventListener('click', () => {
    const last = inv.items[inv.items.length - 1] || {};
    inv.items.push({ desc: '', details: '', qty: '1', unit: last.unit || 'H87', price: '', vat: last.vat ?? 19 });
    renderItems(); changed(); $(`#it-desc-${inv.items.length - 1}`).focus();
  });

  // ── logo ──
  $('#logo').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { inv.seller.logo = await K.readImage(f, 700, true); $('#logo-remove').hidden = false; changed(); } catch (err) { toast(err.message); }
    e.target.value = '';
  });
  $('#logo-remove').addEventListener('click', () => { delete inv.seller.logo; $('#logo-remove').hidden = true; changed(); });

  // ── numbering ──
  $('#number-settings').addEventListener('click', () => {
    const row = $('#number-pattern-row'); row.hidden = !row.hidden;
    const s = seq(); $('#numberPattern').value = s.pattern; $('#numberCounter').value = s.counter;
  });
  function saveSeq() {
    const s = seq(); s.pattern = $('#numberPattern').value.trim() || DEFAULT_PATTERN; s.counter = Math.max(1, parseInt($('#numberCounter').value, 10) || 1);
    K.store.set(KEY.seq, s); inv.number = nextNumber(inv.issueDate); $('#number').value = inv.number; changed();
  }
  $('#numberPattern').addEventListener('change', saveSeq);
  $('#numberCounter').addEventListener('change', saveSeq);
  function bumpSequence() {
    const s = seq();
    if (inv.number === C.formatNumber(s.pattern, s.counter, inv.issueDate)) { s.counter += 1; K.store.set(KEY.seq, s); }
  }

  // ── customers & history ──
  function renderCustomers() {
    const sel = $('#customer-pick'); const list = K.store.get(KEY.customers, []);
    sel.replaceChildren(new Option('– neuer Kunde –', ''));
    list.forEach((c, i) => sel.append(new Option(`${c.name}${c.city ? ' (' + c.city + ')' : ''}`, String(i))));
    sel.closest('div').hidden = !list.length;
  }
  $('#customer-pick').addEventListener('change', (e) => {
    const list = K.store.get(KEY.customers, []); const c = list[Number(e.target.value)];
    inv.buyer = c ? JSON.parse(JSON.stringify(c)) : { country: 'DE' };
    fill(); changed();
  });
  function saveCustomer() {
    const b = inv.buyer; if (!String(b.name || '').trim()) return;
    const list = K.store.get(KEY.customers, []);
    const i = list.findIndex((c) => c.name === b.name);
    const copy = JSON.parse(JSON.stringify(b));
    if (i >= 0) list[i] = copy; else list.push(copy);
    list.sort((a, b2) => a.name.localeCompare(b2.name, 'de'));
    K.store.set(KEY.customers, list.slice(0, 500));
  }
  function addHistory() {
    const c = C.compute(inv); const h = K.store.get(KEY.history, []);
    const snap = JSON.parse(JSON.stringify(inv)); delete snap.seller.logo;
    const entry = { number: inv.number, date: inv.issueDate, buyer: inv.buyer.name || '', total: c.due, inv: snap };
    const i = h.findIndex((x) => x.number === inv.number);
    if (i >= 0) h.splice(i, 1);
    h.unshift(entry);
    K.store.set(KEY.history, h.slice(0, 100));
  }
  function renderHistory() {
    const box = $('#history'); const h = K.store.get(KEY.history, []);
    box.replaceChildren();
    if (!h.length) { box.innerHTML = '<p class="hint" style="margin:0">Noch keine Rechnungen heruntergeladen.</p>'; return; }
    h.slice(0, 30).forEach((e, i) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line);padding:4px 0';
      const t = document.createElement('span'); t.textContent = `${e.number} · ${C.deDate(e.date)} · ${e.buyer} · ${C.money(e.total)}`;
      const acts = document.createElement('span');
      acts.innerHTML = `<button type="button" class="btn btn-ghost btn-small" data-open="${i}">Öffnen</button> <button type="button" class="btn btn-ghost btn-small" data-dup="${i}">Kopie</button>`;
      row.append(t, acts); box.append(row);
    });
  }
  $('#history').addEventListener('click', (e) => {
    const h = K.store.get(KEY.history, []);
    const o = e.target.closest('[data-open]'); const d = e.target.closest('[data-dup]');
    const entry = h[Number((o || d || {}).dataset ? (o || d).dataset.open ?? (o || d).dataset.dup : -1)];
    if (!entry) return;
    const seller = inv.seller;
    inv = JSON.parse(JSON.stringify(entry.inv)); inv.seller = Object.assign({}, seller);
    if (d) { inv.issueDate = K.today(); inv.number = nextNumber(inv.issueDate); inv.type = '380'; }
    fill(); changed(); window.scrollTo({ top: $('#app').offsetTop - 70, behavior: 'smooth' });
    toast(d ? 'Kopie mit neuer Nummer angelegt.' : `Rechnung ${inv.number} geöffnet.`);
  });
  $('#new-invoice').addEventListener('click', () => newInvoice());
  function newInvoice(msg) {
    const seller = inv.seller; inv = blankInvoice(); inv.seller = seller; inv.color = seller.color || inv.color;
    attempted = false; fill(); changed(); if (msg) toast(msg);
  }
  $('#backup').addEventListener('click', () => {
    const data = { app: 'rechnung.pdfsimpler.com', version: 1, exported: new Date().toISOString() };
    Object.entries(KEY).forEach(([k, key]) => { data[k] = K.store.get(key, null); });
    K.download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `rechnung-sicherung-${K.today()}.json`);
  });
  $('#restore').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'rechnung.pdfsimpler.com') throw new Error('Das ist keine Sicherung von PDF Simpler Rechnung.');
      Object.entries(KEY).forEach(([k, key]) => { if (data[k] != null) K.store.set(key, data[k]); });
      inv = K.store.get(KEY.draft, null) || blankInvoice(); inv.seller = Object.assign({}, K.store.get(KEY.seller, {}), inv.seller);
      fill(); changed(); toast('Sicherung geladen.');
    } catch (err) { toast(err.message || 'Sicherung konnte nicht gelesen werden.'); }
    e.target.value = '';
  });
  $('#wipe').addEventListener('click', () => {
    if (!confirm('Wirklich alle hier gespeicherten Daten löschen (Absender, Kunden, Nummernkreis, Verlauf)?')) return;
    Object.values(KEY).forEach((k) => K.store.del(k));
    inv = blankInvoice(); fill(); changed(); toast('Alle Daten gelöscht.');
  });

  // ── checks, totals, preview ──
  const FIELD_IDS = { items: 'add-item' };
  function fieldEl(field) { return document.getElementById(FIELD_IDS[field] || field); }
  function renderCheck() {
    const r = C.check(inv); const box = $('#check');
    $$('[aria-invalid="true"]').forEach((e) => e.removeAttribute('aria-invalid'));
    if (attempted) r.errors.concat(r.xmlErrors).forEach((x) => { const el = fieldEl(x.field); if (el && el.tagName !== 'BUTTON') el.setAttribute('aria-invalid', 'true'); });
    const list = (arr) => '<ul>' + arr.map((x) => `<li><a href="#${FIELD_IDS[x.field] || x.field}" data-focus="${x.field}">${K.xmlEsc(x.msg)}</a></li>`).join('') + '</ul>';
    let html = '';
    if (r.errors.length) html += `<div class="status err"><strong>Noch nicht vollständig (§ 14 UStG):</strong>${list(r.errors)}</div>`;
    else html += '<div class="status ok"><strong>✓ Alle Pflichtangaben nach § 14 UStG vorhanden.</strong></div>';
    if (!r.errors.length && r.xmlErrors.length) html += `<div class="status warn"><strong>Für die E-Rechnung fehlt noch:</strong>${list(r.xmlErrors)}</div>`;
    else if (!r.errors.length) html += '<div class="status ok">✓ Bereit als E-Rechnung (XRechnung 3.0 / ZUGFeRD EN 16931).</div>';
    if (r.warnings.length) html += `<div class="status warn">${list(r.warnings)}</div>`;
    box.innerHTML = html;
    $('#dl-pdf').disabled = false; $('#dl-xml').disabled = false;
    return r;
  }
  $('#check').addEventListener('click', (e) => {
    const a = e.target.closest('[data-focus]'); if (!a) return;
    e.preventDefault(); const el = fieldEl(a.dataset.focus);
    if (el) { const d = el.closest('details'); if (d) d.open = true; const dd = d && d.parentElement.closest('details'); if (dd) dd.open = true; showTab('form'); el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  });
  function renderTotals() {
    const c = C.compute(inv);
    let h = `<span>Summe netto</span><span>${C.money(c.lineTotal)}</span>`;
    c.groups.filter((g) => g.category === 'S').forEach((g) => { h += `<span>USt. ${String(g.rate).replace('.', ',')} %</span><span>${C.money(g.tax)}</span>`; });
    h += `<span class="grand">Rechnungsbetrag</span><span class="grand">${C.money(c.grand)}</span>`;
    if (c.prepaid) h += `<span>Zahlbetrag</span><span>${C.money(c.due)}</span>`;
    $('#totals').innerHTML = h;
  }
  let lastPdf = null; let building = 0;
  const refreshPreview = K.debounce(async () => {
    const id = ++building;
    try {
      const bytes = await P.build(inv, { zugferd: true });
      if (id !== building) return;
      lastPdf = { bytes, key: JSON.stringify(inv) };
      const n = await K.renderPreview(bytes, $('#preview'));
      $('#page-count').textContent = n === 1 ? '1 Seite' : `${n} Seiten`;
    } catch (err) {
      console.error(err);
      $('#preview').innerHTML = '<div class="empty">Vorschau nicht möglich: ' + K.xmlEsc(err.message || String(err)) + '</div>';
    }
  }, 450);
  function saveNow() {
    K.store.set(KEY.draft, inv);
    const seller = Object.assign({}, inv.seller); seller.color = inv.color; K.store.set(KEY.seller, seller);
  }
  const saveDraft = K.debounce(saveNow, 300);
  // never lose the last keystrokes when the tab is closed or hidden
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
  function changed() { renderTotals(); renderCheck(); saveDraft(); refreshPreview(); }

  // ── downloads ──
  async function pdfBytes() {
    const key = JSON.stringify(inv);
    if (lastPdf && lastPdf.key === key) return lastPdf.bytes;
    return P.build(inv, { zugferd: true });
  }
  function blockOn(errors) {
    attempted = true; const r = renderCheck();
    const list = errors(r);
    if (list.length) {
      showTab('preview');
      $('#check').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      toast('Bitte zuerst die markierten Angaben ergänzen.');
      return true;
    }
    return false;
  }
  function afterDownload() { bumpSequence(); saveCustomer(); addHistory(); renderCustomers(); renderHistory(); }
  $('#dl-pdf').addEventListener('click', async () => {
    if (blockOn((r) => r.errors)) return;
    const btn = $('#dl-pdf'); btn.disabled = true;
    try {
      const bytes = await pdfBytes();
      K.download(bytes, `Rechnung_${K.fileSafe(inv.number)}.pdf`, 'application/pdf');
      afterDownload(); toast(`Rechnung ${inv.number} gespeichert.`); offerNext();
    } catch (err) { console.error(err); toast('PDF konnte nicht erstellt werden: ' + err.message); }
    btn.disabled = false;
  });
  $('#dl-xml').addEventListener('click', () => {
    if (blockOn((r) => r.errors.concat(r.xmlErrors))) return;
    const xml = C.toXml(inv, 'xrechnung');
    K.download(new Blob([xml], { type: 'application/xml' }), `XRechnung_${K.fileSafe(inv.number)}.xml`);
    afterDownload(); toast(`XRechnung ${inv.number} gespeichert.`); offerNext();
  });
  function offerNext() {
    const box = $('#check');
    if ($('#next-invoice', box)) return;
    const d = document.createElement('div'); d.className = 'status ok';
    d.innerHTML = 'Fertig! <button type="button" class="btn btn-ghost btn-small" id="next-invoice">Nächste Rechnung beginnen</button>';
    box.prepend(d);
    $('#next-invoice').addEventListener('click', () => newInvoice('Neue Rechnung mit der nächsten Nummer.'));
  }

  // ── misc UI ──
  let toastTimer;
  function toast(msg) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 3800);
  }
  function showTab(tab) {
    if (window.matchMedia('(min-width: 981px)').matches) return;
    $('.form-col').hidden = tab !== 'form'; $('.preview-col').hidden = tab !== 'preview';
    $$('[data-tab]').forEach((b) => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', on); b.className = 'btn ' + (on ? 'btn-dark' : 'btn-ghost'); });
    if (tab === 'preview') refreshPreview();
  }
  $$('[data-tab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  window.matchMedia('(min-width: 981px)').addEventListener('change', (m) => { if (m.matches) { $('.form-col').hidden = false; $('.preview-col').hidden = false; } else showTab('form'); });
  if (!window.matchMedia('(min-width: 981px)').matches) showTab('form');
  $('#app').addEventListener('submit', (e) => e.preventDefault());

  fill(); changed();
})();
