/* PDF Simpler Lebenslauf – form, live preview and downloads. Data stays in this browser (localStorage). */
(function () {
  'use strict';
  const P = window.LebenslaufPdf; const K = window.DocKit;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEY = 'lb.cv';
  const MAX_MAPPE = 5 * 1024 * 1024;

  const LETTER_BODY = 'mit großem Interesse habe ich Ihre Stellenanzeige [auf … / vom …] gelesen. Als [Ihre Berufsbezeichnung] mit [X] Jahren Erfahrung in [Bereich] möchte ich meine Kenntnisse gern in Ihr Team einbringen.\n\n'
    + 'In meiner aktuellen Position bei [Arbeitgeber] bin ich verantwortlich für [Aufgaben]. Besonders stolz bin ich darauf, dass [konkreter Erfolg, möglichst mit Zahl]. Dabei kommen mir meine Stärken in [Stärke 1] und [Stärke 2] zugute.\n\n'
    + 'Ihr Unternehmen reizt mich, weil [konkreter Grund: Produkt, Werte, Projekt]. [Was Sie dort bewegen möchten.]\n\n'
    + 'Über eine Einladung zu einem persönlichen Gespräch freue ich mich sehr. Mein frühestmöglicher Eintrittstermin ist der [Datum].';

  const LISTS = {
    experience: { blank: () => ({ from: '', to: '', current: false, position: '', company: '', place: '', tasks: '' }), title: 'Station' },
    education: { blank: () => ({ from: '', to: '', degree: '', school: '', place: '', grade: '', details: '' }), title: 'Ausbildung' },
    training: { blank: () => ({ date: '', title: '', provider: '' }), title: 'Weiterbildung' },
    languages: { blank: () => ({ name: '', level: 'B2 – sehr gut' }), inline: true },
    skills: { blank: () => ({ name: '', level: 3 }), inline: true },
  };

  function blankCv() {
    return {
      template: 'modern', color: '#0f4c5c', showPhoto: true, showSignature: false, signature: '',
      person: { firstName: '', lastName: '', title: '', street: '', zip: '', city: '', phone: '', email: '', linkedin: '', web: '', birth: '', birthPlace: '', nationality: '', family: '', photo: '' },
      profile: '', experience: [LISTS.experience.blank()], education: [LISTS.education.blank()], training: [],
      languages: [{ name: 'Deutsch', level: 'Muttersprache' }, { name: 'Englisch', level: 'B2 – sehr gut' }], skills: [LISTS.skills.blank()],
      extras: { license: '', interests: '', volunteer: '', other: '' }, place: '', date: K.today(),
      letter: { company: '', department: '', contactSalutation: '', contactName: '', street: '', zip: '', city: '', position: '', reference: '', body: LETTER_BODY, closing: 'Mit freundlichen Grüßen', attachments: 'Lebenslauf' },
    };
  }
  function normalise(raw) {
    const b = blankCv(); const cv = Object.assign(b, raw || {});
    cv.person = Object.assign(blankCv().person, cv.person || {});
    cv.extras = Object.assign(blankCv().extras, cv.extras || {});
    cv.letter = Object.assign(blankCv().letter, cv.letter || {});
    Object.keys(LISTS).forEach((k) => { if (!Array.isArray(cv[k])) cv[k] = []; });
    return cv;
  }
  let cv = normalise(K.store.get(KEY, null));
  let attachments = []; // { name, type, bytes, size } – memory only
  let doc = 'cv';
  let storageWarned = false;

  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => (a[k] = a[k] || {}), o)[last] = v; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const has = (v) => String(v == null ? '' : v).trim() !== '';

  // ── save ──
  function saveNow() {
    if (!K.store.set(KEY, cv) && !storageWarned) { storageWarned = true; toast('Speicher des Browsers ist voll – bitte eine Sicherung herunterladen.'); }
  }
  const save = K.debounce(saveNow, 400);
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });

  // ── simple fields ──
  function fill() {
    $$('[data-k]').forEach((el) => {
      const v = getPath(cv, el.dataset.k);
      if (el.type === 'radio') el.checked = el.value === v;
      else if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v == null ? '' : v;
    });
    Object.keys(LISTS).forEach(renderList);
    renderPhoto(); renderSignatureWrap(); applyAccent();
  }
  $$('[data-k]').forEach((el) => {
    const ev = el.type === 'radio' || el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(ev, () => {
      if (el.type === 'radio' && !el.checked) return;
      setPath(cv, el.dataset.k, el.type === 'checkbox' ? el.checked : el.value);
      if (el.dataset.k === 'color') applyAccent();
      if (el.dataset.k === 'showSignature') renderSignatureWrap();
      changed();
    });
  });
  function applyAccent() { document.documentElement.style.setProperty('--accent', cv.color || '#0f4c5c'); }

  // ── repeatable lists ──
  const field = (k, i, name, label, cls, extra = '') => `<div class="${cls}"><label for="${k}-${i}-${name}">${label}</label><input id="${k}-${i}-${name}" data-f="${name}" value="${esc(cv[k][i][name])}" ${extra}></div>`;
  const area = (k, i, name, label, cls, rows, ph) => `<div class="${cls}"><label for="${k}-${i}-${name}">${label}</label><textarea id="${k}-${i}-${name}" data-f="${name}" rows="${rows}" placeholder="${esc(ph)}">${esc(cv[k][i][name])}</textarea></div>`;
  const tools = (k, i) => `<div class="tools"><button type="button" class="icon-btn" data-move="-1" aria-label="nach oben" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="icon-btn" data-move="1" aria-label="nach unten" ${i === cv[k].length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="icon-btn" data-del aria-label="entfernen">✕</button></div>`;
  function itemHtml(k, i) {
    const e = cv[k][i];
    if (k === 'experience') {
      return `<div class="n"><span>${LISTS[k].title} ${i + 1}</span>${tools(k, i)}</div>`
        + field(k, i, 'position', 'Position', 'f6') + field(k, i, 'company', 'Arbeitgeber', 'f6')
        + field(k, i, 'from', 'von (MM/JJJJ)', 'f3', 'placeholder="04/2021" inputmode="numeric"')
        + `<div class="f3"><label for="${k}-${i}-to">bis</label><input id="${k}-${i}-to" data-f="to" value="${esc(e.to)}" placeholder="03/2024" inputmode="numeric" ${e.current ? 'disabled' : ''}><label class="current"><input type="checkbox" data-f="current" ${e.current ? 'checked' : ''}> bis heute</label></div>`
        + field(k, i, 'place', 'Ort', 'f6')
        + area(k, i, 'tasks', 'Aufgaben & Erfolge (ein Punkt pro Zeile)', 'f12', 3, 'z. B. Leitung eines Teams von 6 Personen\nUmsatz um 15 % gesteigert');
    }
    if (k === 'education') {
      return `<div class="n"><span>${LISTS[k].title} ${i + 1}</span>${tools(k, i)}</div>`
        + field(k, i, 'degree', 'Abschluss / Studiengang', 'f6', 'placeholder="z. B. Bachelor BWL, Abitur"') + field(k, i, 'school', 'Schule / Hochschule / Betrieb', 'f6')
        + field(k, i, 'from', 'von', 'f3', 'placeholder="10/2015"') + field(k, i, 'to', 'bis', 'f3', 'placeholder="09/2018"')
        + field(k, i, 'place', 'Ort', 'f3') + field(k, i, 'grade', 'Note (opt.)', 'f3', 'placeholder="1,7"')
        + field(k, i, 'details', 'Schwerpunkt / Abschlussarbeit (optional)', 'f12');
    }
    if (k === 'training') {
      return `<div class="n"><span>${LISTS[k].title} ${i + 1}</span>${tools(k, i)}</div>`
        + field(k, i, 'title', 'Kurs / Zertifikat', 'f8') + field(k, i, 'date', 'Datum', 'f4', 'placeholder="05/2024"')
        + field(k, i, 'provider', 'Anbieter (optional)', 'f12');
    }
    if (k === 'languages') {
      const opts = P.LEVELS.map((l) => `<option ${l === e.level ? 'selected' : ''}>${esc(l)}</option>`).join('');
      return `<div><label for="${k}-${i}-name">Sprache</label><input id="${k}-${i}-name" data-f="name" value="${esc(e.name)}"></div>`
        + `<div><label for="${k}-${i}-level">Niveau</label><select id="${k}-${i}-level" data-f="level">${opts}</select></div>${tools(k, i)}`;
    }
    const lv = Number(e.level) || 0;
    const dots = [1, 2, 3, 4, 5].map((n) => `<button type="button" class="${n <= lv ? 'on' : ''}" data-level="${n}" aria-label="Stufe ${n} von 5" aria-pressed="${n <= lv}"></button>`).join('');
    return `<div><label for="${k}-${i}-name">Kenntnis</label><input id="${k}-${i}-name" data-f="name" value="${esc(e.name)}" placeholder="z. B. Excel, SAP, Python"></div>`
      + `<div><span class="hint">Niveau</span><div class="dots" role="group" aria-label="Niveau">${dots}</div></div>${tools(k, i)}`;
  }
  function renderList(k) {
    const box = $(`[data-list="${k}"]`); if (!box) return;
    box.replaceChildren(...cv[k].map((_, i) => {
      const d = document.createElement('div');
      d.className = 'item' + (LISTS[k].inline ? ' inline' : ''); d.dataset.i = i;
      d.innerHTML = itemHtml(k, i);
      return d;
    }));
  }
  $$('[data-list]').forEach((box) => {
    const k = box.dataset.list;
    box.addEventListener('input', (e) => {
      const it = e.target.closest('.item'); const f = e.target.dataset.f; if (!it || !f || e.target.type === 'checkbox') return;
      cv[k][+it.dataset.i][f] = e.target.value; changed();
    });
    box.addEventListener('change', (e) => {
      const it = e.target.closest('.item'); const f = e.target.dataset.f; if (!it || !f) return;
      const row = cv[k][+it.dataset.i];
      if (e.target.type === 'checkbox') { row[f] = e.target.checked; const to = $('[data-f="to"]', it); if (to) to.disabled = e.target.checked; } else row[f] = e.target.value;
      changed();
    });
    box.addEventListener('click', (e) => {
      const it = e.target.closest('.item'); if (!it) return; const i = +it.dataset.i;
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.level) { cv[k][i].level = cv[k][i].level === +b.dataset.level ? +b.dataset.level - 1 : +b.dataset.level; renderList(k); changed(); return; }
      if (b.hasAttribute('data-del')) { cv[k].splice(i, 1); renderList(k); changed(); return; }
      if (b.dataset.move) { const j = i + +b.dataset.move; if (j < 0 || j >= cv[k].length) return; [cv[k][i], cv[k][j]] = [cv[k][j], cv[k][i]]; renderList(k); changed(); }
    });
  });
  $$('[data-add]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.add; cv[k].push(LISTS[k].blank()); renderList(k); changed();
    const last = $(`[data-list="${k}"] .item:last-child input`); if (last) last.focus();
  }));

  // ── photo ──
  function renderPhoto() {
    const box = $('#photo-box');
    if (cv.person.photo) { const img = new Image(); img.src = cv.person.photo; img.alt = 'Ihr Bewerbungsfoto'; box.replaceChildren(img); } else box.innerHTML = '<span>Kein Foto</span>';
    $('#photo-remove').hidden = !cv.person.photo;
  }
  $('#photo').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { cv.person.photo = await P.cropPortrait(await K.readImage(f, 1600)); cv.showPhoto = true; $('#showPhoto').checked = true; renderPhoto(); changed(); } catch (err) { toast(err.message); }
  });
  $('#photo-remove').addEventListener('click', () => { cv.person.photo = ''; renderPhoto(); changed(); });

  // ── signature pad ──
  const sig = $('#sig'); const sctx = sig.getContext('2d'); let drawing = false; let drawn = false;
  function renderSignatureWrap() {
    $('#sig-wrap').hidden = !cv.showSignature;
    sctx.clearRect(0, 0, sig.width, sig.height); drawn = false;
    if (cv.signature) { const img = new Image(); img.onload = () => { const k = Math.min(sig.width / img.width, sig.height / img.height); sctx.drawImage(img, 0, 0, img.width * k, img.height * k); }; img.src = cv.signature; }
  }
  const pos = (e) => { const r = sig.getBoundingClientRect(); return [(e.clientX - r.left) * sig.width / r.width, (e.clientY - r.top) * sig.height / r.height]; };
  sig.addEventListener('pointerdown', (e) => {
    if (!drawn) { sctx.clearRect(0, 0, sig.width, sig.height); drawn = true; }
    drawing = true; sig.setPointerCapture(e.pointerId);
    sctx.lineWidth = 3; sctx.lineCap = 'round'; sctx.lineJoin = 'round'; sctx.strokeStyle = '#1a2b6d';
    sctx.beginPath(); sctx.moveTo(...pos(e));
  });
  sig.addEventListener('pointermove', (e) => { if (!drawing) return; sctx.lineTo(...pos(e)); sctx.stroke(); });
  const endSig = () => { if (!drawing) return; drawing = false; cv.signature = sig.toDataURL('image/png'); changed(); };
  sig.addEventListener('pointerup', endSig); sig.addEventListener('pointercancel', endSig);
  $('#sig-clear').addEventListener('click', () => { cv.signature = ''; renderSignatureWrap(); changed(); });
  $('#sig-file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { cv.signature = await K.readImage(f, 900, true); renderSignatureWrap(); changed(); } catch (err) { toast(err.message); }
  });

  // ── attachments (memory only) ──
  function renderAttachments() {
    const ol = $('#attachments');
    ol.replaceChildren(...attachments.map((a, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<div><span>${esc(a.name)} <span class="meta">${K.formatBytes(a.size)}</span></span><span class="tools"><button type="button" class="icon-btn" data-amove="-1" data-i="${i}" aria-label="nach oben" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="icon-btn" data-amove="1" data-i="${i}" aria-label="nach unten" ${i === attachments.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="icon-btn" data-adel data-i="${i}" aria-label="${esc(a.name)} entfernen">✕</button></span></div>`;
      return li;
    }));
    const total = attachments.reduce((s, a) => s + a.size, 0);
    $('#attach-size').textContent = attachments.length ? `Anlagen zusammen: ${K.formatBytes(total)}` + (total > MAX_MAPPE ? ' – mehr als 5 MB. Viele Portale nehmen nur bis 5 MB an; große Scans vorher komprimieren.' : '') : '';
  }
  $('#attach').addEventListener('change', async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    for (const f of files) {
      if (!/^(application\/pdf|image\/(jpeg|png))$/.test(f.type)) { toast(`${f.name}: nur PDF, JPG oder PNG.`); continue; }
      attachments.push({ name: f.name, type: f.type, size: f.size, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
    renderAttachments();
  });
  $('#attachments').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i;
    if (b.hasAttribute('data-adel')) attachments.splice(i, 1);
    else if (b.dataset.amove) { const j = i + +b.dataset.amove; if (j >= 0 && j < attachments.length) [attachments[i], attachments[j]] = [attachments[j], attachments[i]]; }
    renderAttachments();
  });

  // ── data for the PDF ──
  function pdfData() {
    const d = JSON.parse(JSON.stringify(cv));
    d.letter.place = cv.place || cv.person.city; d.letter.date = cv.date;
    d.experience = d.experience.map((e) => (e.current ? Object.assign(e, { to: '' }) : e));
    return d;
  }

  // ── checks ──
  function checks() {
    const p = cv.person; const l = cv.letter; const err = []; const warn = [];
    if (!has(p.firstName) || !has(p.lastName)) err.push('Vor- und Nachname fehlen.');
    if (!has(p.email) && !has(p.phone)) err.push('Bitte E-Mail oder Telefon angeben – sonst kann man Sie nicht erreichen.');
    else if (has(p.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())) err.push('Die E-Mail-Adresse sieht unvollständig aus.');
    if (!cv.experience.some((e) => has(e.position) || has(e.company)) && !cv.education.some((e) => has(e.degree) || has(e.school))) err.push('Mindestens eine Station bei Berufserfahrung oder Ausbildung eintragen.');
    const badDate = [...cv.experience, ...cv.education].some((e) => [e.from, e.current ? '' : e.to].some((v) => has(v) && !/^(\d{1,2}[./]\d{4}|\d{4}(-\d{2})?|heute)$/i.test(String(v).trim())));
    if (badDate) warn.push('Zeiträume am besten als MM/JJJJ angeben (z. B. 04/2021).');
    if (cv.experience.some((e) => (has(e.position) || has(e.company)) && !has(e.from))) warn.push('Bei einer Station fehlt der Zeitraum.');
    if (/mail\.ru|^(cool|sexy|hasi|maus|baby)/i.test(p.email || '')) warn.push('Für Bewerbungen eine seriöse E-Mail-Adresse verwenden (vorname.nachname@…).');
    const letterErr = [];
    if (!has(l.position)) letterErr.push('Stelle für den Betreff fehlt.');
    if (!has(l.company)) letterErr.push('Unternehmen fehlt.');
    if (/\[[^\]]{1,80}\]/.test(l.body || '')) letterErr.push('Im Text stehen noch Platzhalter in [eckigen Klammern].');
    if (has(l.contactSalutation) && l.contactSalutation !== '' && !has(l.contactName)) letterErr.push('Name der Ansprechperson fehlt.');
    return { err, warn, letterErr };
  }
  function renderChecks() {
    const r = checks();
    const list = (a) => '<ul>' + a.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>';
    let html = r.err.length ? `<div class="status err"><strong>Lebenslauf noch unvollständig:</strong>${list(r.err)}</div>` : '<div class="status ok"><strong>✓ Lebenslauf vollständig.</strong></div>';
    if (r.warn.length) html += `<div class="status warn">${list(r.warn)}</div>`;
    if (doc !== 'cv' || has(cv.letter.position) || has(cv.letter.company)) {
      html += r.letterErr.length ? `<div class="status warn"><strong>Anschreiben:</strong>${list(r.letterErr)}</div>` : '<div class="status ok">✓ Anschreiben bereit.</div>';
    }
    $('#check').innerHTML = html;
    return r;
  }

  // ── preview ──
  let previewToken = 0;
  async function refreshPreview() {
    const token = ++previewToken;
    const box = $('#preview');
    if (box.offsetParent === null) return; // hidden (mobile form tab)
    try {
      const d = pdfData();
      const bytes = doc === 'letter' ? await P.buildLetter(d) : doc === 'cover' ? await P.buildCover(d) : await P.buildCv(d);
      if (token !== previewToken) return;
      const n = await K.renderPreview(bytes, box);
      if (token === previewToken) $('#page-count').textContent = n === 1 ? '1 Seite' : `${n} Seiten`;
    } catch (e) { console.error(e); box.innerHTML = '<div class="empty">Vorschau konnte nicht erstellt werden.</div>'; }
  }
  const schedulePreview = K.debounce(refreshPreview, 450);
  $$('[data-doc]').forEach((b) => b.addEventListener('click', () => {
    doc = b.dataset.doc;
    $$('[data-doc]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
    renderChecks(); refreshPreview();
  }));
  function changed() { save(); renderChecks(); schedulePreview(); }

  // ── downloads ──
  const baseName = () => K.fileSafe([cv.person.firstName, cv.person.lastName].filter(has).join('_') || 'Bewerbung');
  async function withBusy(btn, fn) {
    const old = btn.textContent; btn.disabled = true; btn.textContent = '… wird erstellt';
    try { await fn(); } catch (e) { console.error(e); toast('PDF konnte nicht erstellt werden: ' + e.message); } finally { btn.disabled = false; btn.textContent = old; }
  }
  function needsCv() { const r = renderChecks(); if (r.err.length) { toast('Bitte zuerst die rot markierten Angaben ergänzen.'); $('#check').scrollIntoView({ block: 'nearest' }); return false; } return true; }
  function needsLetter() {
    const r = renderChecks(); if (!r.letterErr.length) return true;
    $('#sec-letter').open = true;
    return window.confirm('Im Anschreiben fehlt noch etwas:\n\n– ' + r.letterErr.join('\n– ') + '\n\nTrotzdem herunterladen?');
  }
  $('#dl-cv').addEventListener('click', (e) => { if (!needsCv()) return; withBusy(e.currentTarget, async () => { K.download(await P.buildCv(pdfData()), `Lebenslauf_${baseName()}.pdf`, 'application/pdf'); toast('Lebenslauf gespeichert.'); }); });
  $('#dl-letter').addEventListener('click', (e) => { if (!needsLetter()) return; withBusy(e.currentTarget, async () => { K.download(await P.buildLetter(pdfData()), `Anschreiben_${baseName()}.pdf`, 'application/pdf'); toast('Anschreiben gespeichert.'); }); });
  $('#dl-cover').addEventListener('click', (e) => withBusy(e.currentTarget, async () => { K.download(await P.buildCover(pdfData()), `Deckblatt_${baseName()}.pdf`, 'application/pdf'); }));
  $('#dl-mappe').addEventListener('click', (e) => {
    const parts = { letter: $('#mappe\\.letter').checked, cover: $('#mappe\\.cover').checked, cv: $('#mappe\\.cv').checked };
    if (!parts.letter && !parts.cover && !parts.cv && !attachments.length) { $('#sec-mappe').open = true; toast('Bitte mindestens einen Teil für die Mappe auswählen.'); return; }
    if (parts.cv && !needsCv()) return;
    if (parts.letter && !needsLetter()) return;
    withBusy(e.currentTarget, async () => {
      const r = await P.buildApplication(pdfData(), parts, attachments);
      K.download(r.bytes, `Bewerbung_${baseName()}.pdf`, 'application/pdf');
      const size = r.bytes.length;
      const msgs = [`Bewerbungsmappe gespeichert: ${r.pages} Seiten, ${K.formatBytes(size)}.`];
      if (size > MAX_MAPPE) msgs.push('Größer als 5 MB – für Online-Portale ggf. mit „PDF komprimieren“ verkleinern.');
      if (r.problems.length) msgs.push('Nicht angehängt: ' + r.problems.join(' '));
      showResult(msgs, r.problems.length || size > MAX_MAPPE ? 'warn' : 'ok');
    });
  });
  function showResult(msgs, kind) {
    const d = document.createElement('div'); d.className = 'status ' + kind; d.setAttribute('role', 'status');
    d.innerHTML = msgs.map(esc).join('<br>') + (kind === 'warn' ? ' <a href="https://pdfsimpler.com/pdf-komprimieren">PDF komprimieren</a>' : '');
    $('#check').prepend(d);
  }

  // ── backup / example / wipe ──
  $('#backup').addEventListener('click', () => K.download(new Blob([JSON.stringify({ app: 'lebenslauf.pdfsimpler.com', version: 1, cv }, null, 1)], { type: 'application/json' }), `Lebenslauf-Sicherung_${K.today()}.json`));
  $('#restore').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || typeof data.cv !== 'object') throw new Error('Das ist keine Sicherung dieses Lebenslauf-Generators.');
      cv = normalise(data.cv); fill(); changed(); toast('Sicherung geladen.');
    } catch (err) { toast(err.message || 'Sicherung konnte nicht gelesen werden.'); }
  });
  $('#example').addEventListener('click', () => {
    if (hasContent() && !window.confirm('Ihre aktuellen Angaben werden durch ein Beispiel ersetzt. Vorher eine Sicherung herunterladen?\n\nOK = Beispiel laden (Ihre Angaben gehen verloren)')) return;
    cv = normalise(example()); fill(); changed(); toast('Beispiel geladen – ersetzen Sie die Angaben durch Ihre eigenen.');
  });
  $('#wipe').addEventListener('click', () => {
    if (!window.confirm('Alle Angaben, Foto und Unterschrift in diesem Browser löschen?')) return;
    K.store.del(KEY); cv = blankCv(); attachments = []; renderAttachments(); fill(); changed(); toast('Alle Daten gelöscht.');
  });
  function hasContent() { const p = cv.person; return has(p.firstName) || has(p.lastName) || has(p.email) || cv.experience.some((e) => has(e.position)); }
  function example() {
    return {
      template: cv.template, color: cv.color, showPhoto: false, showSignature: false,
      person: { firstName: 'Max', lastName: 'Mustermann', title: 'Kaufmann für Büromanagement', street: 'Musterstraße 1', zip: '12345', city: 'Musterstadt', phone: '+49 170 0000000', email: 'max.mustermann@example.de' },
      profile: 'Kaufmann für Büromanagement mit 6 Jahren Erfahrung in Buchhaltung und Office-Organisation. Strukturiert, zuverlässig und sicher im Umgang mit DATEV und MS Office.',
      experience: [
        { from: '08/2021', current: true, position: 'Sachbearbeiter Buchhaltung', company: 'Muster GmbH', place: 'Musterstadt', tasks: 'Kreditoren- und Debitorenbuchhaltung für 3 Gesellschaften\nVorbereitung der Monatsabschlüsse in DATEV\nEinführung digitaler Belegprüfung, Bearbeitungszeit um 40 % verkürzt' },
        { from: '08/2018', to: '07/2021', position: 'Ausbildung Kaufmann für Büromanagement', company: 'Beispiel AG', place: 'Musterstadt', tasks: 'Stationen: Einkauf, Personal, Rechnungswesen' },
      ],
      education: [{ from: '2012', to: '2018', degree: 'Fachhochschulreife', school: 'Berufskolleg Musterstadt', place: 'Musterstadt', grade: '2,3' }],
      training: [{ date: '2023', title: 'Lohn- und Gehaltsabrechnung', provider: 'IHK' }],
      languages: [{ name: 'Deutsch', level: 'Muttersprache' }, { name: 'Englisch', level: 'B2 – sehr gut' }],
      skills: [{ name: 'DATEV', level: 4 }, { name: 'MS Excel', level: 4 }, { name: 'SAP FI', level: 2 }],
      extras: { license: 'Klasse B', interests: 'Fußball, Kochen' }, place: 'Musterstadt', date: K.today(),
      letter: { company: 'Beispielfirma GmbH', department: 'Personalabteilung', contactSalutation: 'Frau', contactName: 'Schmidt', street: 'Hauptstraße 5', zip: '54321', city: 'Beispielstadt', position: 'Sachbearbeiter Buchhaltung (m/w/d)',
        body: 'mit großem Interesse habe ich Ihre Stellenanzeige auf Ihrer Website gelesen. Als Kaufmann für Büromanagement mit sechs Jahren Erfahrung in der Buchhaltung möchte ich meine Kenntnisse gern in Ihr Team einbringen.\n\nBei der Muster GmbH betreue ich die Kreditoren- und Debitorenbuchhaltung für drei Gesellschaften und bereite die Monatsabschlüsse vor. Durch die Einführung einer digitalen Belegprüfung konnten wir die Bearbeitungszeit um 40 % verkürzen.\n\nIhr Unternehmen reizt mich, weil Sie stark wachsen und Prozesse konsequent digitalisieren – genau dabei möchte ich mitwirken.\n\nÜber eine Einladung zu einem persönlichen Gespräch freue ich mich sehr. Mein frühestmöglicher Eintrittstermin ist der 1. März.',
        closing: 'Mit freundlichen Grüßen', attachments: 'Lebenslauf\nArbeitszeugnis Muster GmbH\nAbschlusszeugnis IHK' },
    };
  }

  // ── misc UI ──
  let toastTimer;
  function toast(msg) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 4200);
  }
  function showTab(tab) {
    if (window.matchMedia('(min-width: 981px)').matches) return;
    $('.form-col').hidden = tab !== 'form'; $('.preview-col').hidden = tab !== 'preview';
    $$('[data-tab]').forEach((b) => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', on); b.className = 'btn ' + (on ? 'btn-dark' : 'btn-ghost'); });
    if (tab === 'preview') refreshPreview();
  }
  $$('[data-tab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  window.matchMedia('(min-width: 981px)').addEventListener('change', (m) => { if (m.matches) { $('.form-col').hidden = false; $('.preview-col').hidden = false; refreshPreview(); } else showTab('form'); });
  if (!window.matchMedia('(min-width: 981px)').matches) showTab('form');
  $('#app').addEventListener('submit', (e) => e.preventDefault());

  fill(); renderAttachments(); changed();
})();
