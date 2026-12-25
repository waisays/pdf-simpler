/* PDF Simpler – generic tool page, served at clean URLs like /pdf-zusammenfuegen (body[data-tool]). */

/* The PDF engine (~1.3 MB of libraries) is loaded after first paint so the page itself shows instantly.
 * window.EngineReady resolves once Engine and PDFLib are available. */
window.EngineReady = (() => {
  const libs = ['/vendor/pdf-lib.min.js', '/vendor/fontkit.umd.min.js', '/vendor/jszip.min.js',
    '/vendor/mammoth.browser.min.js', '/vendor/tesseract/tesseract.min.js', '/js/engine.js'];
  const load = (src) => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = resolve; s.onerror = () => reject(new Error(`load ${src}`));
    document.head.append(s);
  });
  return new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })))
    .then(() => Promise.all(libs.map(load)));
})();
App.ready.then(async () => {
  const { $, el, formatBytes, link, toast } = App;
  const params = new URLSearchParams(location.search);
  const tool = Tools.byId(document.body.dataset.tool) || Tools.byId(params.get('t')) || Tools.byId('merge-pdf');
  const T = (k, v) => t(`tool.${tool.id}.${k}`, v);

  // ── Page header / SEO ──
  // Server-rendered tool pages (body[data-tool]) already carry the keyword title and description from
  // server/seo.js – keep them, because Google indexes the rendered page. Only the bare tool.html fills them in.
  if (!document.body.dataset.tool) {
    document.title = `${T('name')} – ${t('meta.toolTitleSuffix')}`;
    const md = document.querySelector('meta[name=description]');
    if (md) md.content = T('desc');
  }
  // The server already renders icon, title and lead text; only fill them in when missing or different
  // (rewriting identical text would count as a new paint and delay LCP).
  const setText = (sel, v) => { const n = $(sel); if (n.textContent !== v) n.textContent = v; };
  if (!$('#tool-icon').firstElementChild) $('#tool-icon').innerHTML = Icons.tool(tool.id, 42, 1.6);
  $('#tool-icon').style.setProperty('--c', tool.color);
  setText('#tool-name', T('name'));
  setText('#tool-desc', T('desc'));

  const state = {
    files: [],
    values: {},
    grid: null,      // organize: [{index, rotation}] / select: Set
    place: null,     // {page, x, y}
    signature: null, // Uint8Array png
    pdf: null,       // pdf.js doc for previews
    form: null,      // fill-form: {fields, fingerprint, pages}
    formValues: {},  // fill-form: field name → value
  };
  (tool.options || []).forEach((o) => {
    state.values[o.key] = o.i18nDefault && I18N.has(o.i18nDefault) ? t(o.i18nDefault) : o.default;
  });

  const stages = { upload: $('#stage-upload'), work: $('#stage-work'), progress: $('#stage-progress'), result: $('#stage-result') };
  const show = (name) => Object.entries(stages).forEach(([k, s]) => { s.hidden = k !== name; });

  // ── Dropzone ──
  const input = $('#file-input');
  input.accept = tool.accept;
  input.multiple = !!tool.multiple;
  setText('#drop-title', t(tool.multiple ? 'upload.chooseFiles' : 'upload.chooseFile'));
  setText('#drop-hint', t('upload.hint'));
  const drop = $('#dropzone');
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => addFiles([...e.dataTransfer.files]));
  input.addEventListener('change', () => { addFiles([...input.files]); input.value = ''; });

  function accepts(f) {
    const parts = tool.accept.split(',').map((s) => s.trim().toLowerCase());
    const name = f.name.toLowerCase();
    return parts.some((p) => (p.startsWith('.') ? name.endsWith(p) : p.endsWith('/*') ? f.type.startsWith(p.slice(0, -1)) : f.type === p));
  }

  async function addFiles(list) {
    await window.EngineReady;
    const ok = list.filter(accepts);
    if (ok.length < list.length) toast(t('err.wrongType'), 'error');
    if (!ok.length) return;
    state.files = tool.multiple ? state.files.concat(ok) : [ok[0]];
    state.place = null; state.grid = null;
    if (tool.prefill && Engine.ops[tool.prefill]) Object.assign(state.values, await Engine.ops[tool.prefill](state.files[0]));
    if (tool.formFill) {
      try { state.form = await Engine.ops.readForm(state.files[0]); } catch (e) { state.files = []; fail(e); return; }
      state.formValues = {};
      state.form.fields.forEach((f) => { state.formValues[f.name] = f.value; });
      const saved = FormResume.values(state.form.fingerprint);
      if (saved) Object.assign(state.formValues, saved);
    }
    await renderWork();
  }

  // ── Work area ──
  async function renderWork() {
    show('work');
    const main = $('#work-main');
    main.innerHTML = '';
    if (tool.formFill) renderFormFields(main);
    else if (tool.pageGrid) await renderPageGrid(main);
    else if (tool.placer) await renderPlacer(main);
    else renderFileList(main);
    renderOptions();
  }

  function renderFileList(main) {
    if (!state.files.length && tool.optionalFile) {
      main.append(el('div', { class: 'mini-drop' }, el('button', { class: 'btn btn-ghost', onclick: () => input.click(), text: '📎 ' + t('upload.orChooseFile') })));
      return;
    }
    const ul = el('ul', { class: 'file-list' });
    state.files.forEach((f, i) => {
      const li = el('li', { class: 'file-item' },
        el('span', { class: 'file-ico', text: /pdf$/i.test(f.name) ? '📕' : /docx$/i.test(f.name) ? '📘' : /^image/.test(f.type) ? '🖼️' : '📄' }),
        el('span', { class: 'file-name', title: f.name, text: f.name }),
        el('span', { class: 'file-size', text: formatBytes(f.size) }),
        tool.sortable && state.files.length > 1 ? el('span', { class: 'file-move' },
          el('button', { class: 'icon-btn sm', 'aria-label': t('ui.moveUp'), disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
          el('button', { class: 'icon-btn sm', 'aria-label': t('ui.moveDown'), disabled: i === state.files.length - 1, onclick: () => move(i, 1) }, '↓')) : null,
        el('button', { class: 'icon-btn sm danger', 'aria-label': t('ui.remove'), onclick: () => removeFile(i) }, '✕'));
      if (/^image\//.test(f.type)) {
        const thumb = el('img', { class: 'file-thumb', alt: '' });
        thumb.src = URL.createObjectURL(f);
        li.querySelector('.file-ico').replaceWith(thumb);
      }
      ul.append(li);
    });
    main.append(ul);
    if (tool.multiple) main.append(el('button', { class: 'btn btn-ghost add-more', onclick: () => input.click(), text: '＋ ' + t('upload.addMore') }));
    if (tool.sortable && state.files.length > 1) main.append(el('p', { class: 'hint', text: t('ui.orderHint') }));
  }
  function move(i, d) { const f = state.files; [f[i], f[i + d]] = [f[i + d], f[i]]; renderWork(); }
  function removeFile(i) {
    state.files.splice(i, 1);
    if (!state.files.length && !tool.optionalFile) show('upload'); else renderWork();
  }

  // ── Options ──
  function visible(o) {
    if (!o.showIf) return true;
    return Object.entries(o.showIf).every(([k, v]) => (Array.isArray(v) ? v.includes(state.values[k]) : state.values[k] === v));
  }
  function renderOptions() {
    const box = $('#options');
    box.innerHTML = '';
    if (state.files.length) {
      box.append(el('div', { class: 'opt-files', text: state.files.length === 1 ? state.files[0].name : t('ui.nFiles', { n: state.files.length }) }));
    }
    (tool.options || []).filter(visible).forEach((o) => {
      const id = `opt-${o.key}`;
      const label = el('label', { for: id, text: t(`opt.${o.key}`) + (o.unit ? ` (${o.unit})` : '') });
      let control;
      const val = state.values[o.key];
      if (o.type === 'select') {
        control = el('select', { id });
        o.choices.forEach((c) => control.append(el('option', { value: c, selected: String(val) === c, text: t(`choice.${o.key}.${c}`) !== `choice.${o.key}.${c}` ? t(`choice.${o.key}.${c}`) : t(`choice.${c}`) })));
      } else if (o.type === 'textarea') {
        control = el('textarea', { id, rows: o.key === 'text' && tool.id === 'text-to-pdf' ? 10 : 3, placeholder: o.placeholder ? t(o.placeholder) : '' });
        control.value = val || '';
      } else if (o.type === 'range') {
        const out = el('output', { text: `${val}${o.unit || ''}` });
        control = el('input', { id, type: 'range', min: o.min, max: o.max, value: val });
        control.addEventListener('input', () => { out.textContent = `${control.value}${o.unit || ''}`; });
        label.append(' ', out);
      } else {
        control = el('input', { id, type: o.type, value: val == null ? '' : val, min: o.min, max: o.max, placeholder: o.placeholder ? t(o.placeholder) : '', autocomplete: o.type === 'password' ? 'new-password' : 'off' });
      }
      const sync = () => {
        state.values[o.key] = control.value;
        if ((tool.options || []).some((x) => x.showIf && o.key in x.showIf)) renderOptions();
        if (tool.placer) updateOverlay();
      };
      control.addEventListener(o.type === 'select' ? 'change' : 'input', sync);
      box.append(el('div', { class: 'field' }, label, control, o.help ? el('small', { class: 'help', text: t(o.help) }) : null));
    });
    if (tool.placer === 'signature') {
      box.append(el('button', { class: 'btn btn-ghost full', onclick: openSignaturePad, text: state.signature ? '✍️ ' + t('sign.change') : '✍️ ' + t('sign.create') }));
    }
    if (tool.placer) box.append(el('p', { class: 'hint', text: state.place ? '✅ ' + t('place.done') : '👆 ' + t('place.hint') }));
    const go = el('button', { class: 'btn btn-primary btn-lg full', id: 'process-btn' }, `${T('action')} →`);
    go.addEventListener('click', process);
    box.append(go);
  }

  // ── Page grid (organize / select pages) ──
  async function ensurePdf() {
    if (!state.pdf) state.pdf = await Engine.openPdfjs(state.files[0]);
    return state.pdf;
  }

  async function renderPageGrid(main) {
    let pdf;
    try { pdf = await ensurePdf(); } catch (e) { return fail(e); }
    const n = pdf.numPages;
    const organize = tool.pageGrid === 'organize';
    if (!state.grid) state.grid = organize ? [...Array(n).keys()].map((i) => ({ index: i, rotation: 0 })) : new Set();
    const bar = el('div', { class: 'grid-bar' });
    if (organize) {
      bar.append(el('span', { class: 'hint', text: t('grid.organizeHint') }),
        el('button', { class: 'btn btn-ghost sm', onclick: () => { state.grid = null; renderWork(); }, text: '↺ ' + t('grid.reset') }));
    } else {
      const rangeInput = el('input', { type: 'text', class: 'range-input', placeholder: t('ph.selectRange') });
      rangeInput.addEventListener('change', () => {
        try {
          const idx = parseRangesUI(rangeInput.value, n);
          state.grid = new Set(idx); renderWork();
        } catch (e) { toast(t('err.badRange', { range: rangeInput.value }), 'error'); }
      });
      bar.append(el('span', { class: 'hint', text: t(tool.id === 'delete-pages' ? 'grid.deleteHint' : 'grid.extractHint') }), rangeInput,
        el('button', { class: 'btn btn-ghost sm', onclick: () => { state.grid = new Set([...Array(n).keys()]); renderWork(); }, text: t('grid.all') }),
        el('button', { class: 'btn btn-ghost sm', onclick: () => { state.grid = new Set(); renderWork(); }, text: t('grid.none') }));
    }
    main.append(bar);
    const grid = el('div', { class: `page-grid ${organize ? 'organize' : 'select'}` });
    main.append(grid);
    const items = organize ? state.grid : [...Array(n).keys()].map((i) => ({ index: i, rotation: 0 }));
    items.forEach((it, pos) => {
      const holder = el('div', { class: 'thumb-holder' }, el('div', { class: 'spinner sm' }));
      const card = el('div', { class: 'page-card', 'data-pos': pos, tabindex: 0 }, holder, el('span', { class: 'page-no', text: it.index + 1 }));
      if (organize) {
        card.draggable = true;
        card.append(el('div', { class: 'page-actions' },
          el('button', { class: 'icon-btn sm', title: t('grid.moveLeft'), disabled: pos === 0, onclick: () => swap(pos, pos - 1) }, '◀'),
          el('button', { class: 'icon-btn sm', title: t('grid.rotateLeft'), onclick: () => { it.rotation = (it.rotation + 270) % 360; renderWork(); } }, '⟲'),
          el('button', { class: 'icon-btn sm', title: t('grid.rotateRight'), onclick: () => { it.rotation = (it.rotation + 90) % 360; renderWork(); } }, '⟳'),
          el('button', { class: 'icon-btn sm danger', title: t('ui.remove'), onclick: () => { state.grid.splice(pos, 1); renderWork(); } }, '✕'),
          el('button', { class: 'icon-btn sm', title: t('grid.moveRight'), disabled: pos === items.length - 1, onclick: () => swap(pos, pos + 1) }, '▶')));
        card.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', String(pos)); card.classList.add('dragging'); });
        card.addEventListener('dragend', () => card.classList.remove('dragging'));
        card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('drop-target'); });
        card.addEventListener('dragleave', () => card.classList.remove('drop-target'));
        card.addEventListener('drop', (e) => {
          e.preventDefault();
          const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
          const [moved] = state.grid.splice(from, 1);
          state.grid.splice(pos, 0, moved);
          renderWork();
        });
      } else {
        const toggle = () => {
          if (state.grid.has(it.index)) state.grid.delete(it.index); else state.grid.add(it.index);
          card.classList.toggle('selected', state.grid.has(it.index));
          updateCount();
        };
        card.classList.toggle('selected', state.grid.has(it.index));
        card.addEventListener('click', toggle);
        card.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
      }
      grid.append(card);
      thumbQueue.push(() => Engine.renderPage(pdf, it.index + 1, 0.35, it.rotation).then((c) => { c.className = 'thumb'; holder.replaceChildren(c); }));
    });
    if (!organize) {
      const cnt = el('p', { class: 'hint count' });
      main.append(cnt);
      var updateCount = () => { cnt.textContent = t('grid.selected', { n: state.grid.size, total: n }); };
      updateCount();
    }
    runThumbQueue();
  }
  function swap(a, b) { const g = state.grid; [g[a], g[b]] = [g[b], g[a]]; renderWork(); }
  const thumbQueue = [];
  let thumbRunning = false;
  async function runThumbQueue() {
    if (thumbRunning) return;
    thumbRunning = true;
    while (thumbQueue.length) { try { await thumbQueue.shift()(); } catch (e) { /* ignore */ } }
    thumbRunning = false;
  }
  function parseRangesUI(str, total) {
    const out = new Set();
    for (const part of str.split(/[,;\s]+/).filter(Boolean)) {
      const m = part.match(/^(\d*)-(\d*)$/);
      if (m) { for (let i = +(m[1] || 1); i <= +(m[2] || total); i++) if (i >= 1 && i <= total) out.add(i - 1); }
      else if (/^\d+$/.test(part) && +part >= 1 && +part <= total) out.add(+part - 1);
      else throw new Error('range');
    }
    return [...out];
  }

  // ── Placer (signature / text) ──
  let placerPage = 0;
  let placerCanvas = null;
  async function renderPlacer(main) {
    let pdf;
    try { pdf = await ensurePdf(); } catch (e) { return fail(e); }
    const n = pdf.numPages;
    placerPage = Math.min(placerPage, n - 1);
    const nav = el('div', { class: 'placer-nav' },
      el('button', { class: 'icon-btn', disabled: placerPage === 0, 'aria-label': t('ui.prevPage'), onclick: () => { placerPage--; state.place = null; renderWork(); } }, '◀'),
      el('span', { text: t('ui.pageOf', { n: placerPage + 1, total: n }) }),
      el('button', { class: 'icon-btn', disabled: placerPage >= n - 1, 'aria-label': t('ui.nextPage'), onclick: () => { placerPage++; state.place = null; renderWork(); } }, '▶'));
    const stage = el('div', { class: 'placer-stage' }, el('div', { class: 'spinner' }));
    main.append(nav, stage);
    const canvas = await Engine.renderPage(pdf, placerPage + 1, 1.5);
    canvas.className = 'placer-canvas';
    placerCanvas = canvas;
    const overlay = el('div', { class: 'placer-overlay', id: 'placer-overlay' });
    stage.replaceChildren(canvas, overlay);
    stage.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      state.place = { page: placerPage, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      updateOverlay();
      renderOptions();
    });
    updateOverlay();
    if (tool.placer === 'signature' && !state.signature) openSignaturePad();
  }

  let sigUrl = null;
  function updateOverlay() {
    const ov = $('#placer-overlay');
    if (!ov || !placerCanvas) return;
    ov.innerHTML = '';
    if (!state.place) return;
    const W = placerCanvas.getBoundingClientRect().width || placerCanvas.width;
    const left = `${state.place.x * 100}%`, top = `${state.place.y * 100}%`;
    if (tool.placer === 'signature' && sigUrl) {
      const w = W * (parseInt(state.values.size, 10) || 25) / 100;
      ov.append(el('img', { class: 'placed sig', src: sigUrl, style: `left:${left};top:${top};width:${w}px;transform:translate(-50%,-50%)` }));
    } else if (tool.placer === 'text') {
      const ptToPx = W / (placerCanvas.width / 1.5);
      const fs = (parseInt(state.values.fontSize, 10) || 14) * ptToPx;
      ov.append(el('div', { class: 'placed txt', style: `left:${left};top:${top};font-size:${fs}px;color:${state.values.color};font-weight:${state.values.bold === 'yes' ? 700 : 400}`, text: state.values.text || t('place.preview') }));
    } else {
      ov.append(el('div', { class: 'placed dot', style: `left:${left};top:${top}` }));
    }
  }
  window.addEventListener('resize', () => updateOverlay());

  function openSignaturePad() {
    const dlg = $('#sig-dialog');
    const pad = $('#sig-pad');
    const ctx = pad.getContext('2d');
    const typed = $('#sig-typed');
    const fontSel = $('#sig-font');
    const colorSel = $('#sig-color');
    let mode = 'draw', drawing = false, dirty = false;
    const resize = () => {
      const r = pad.getBoundingClientRect();
      pad.width = r.width * 2; pad.height = r.height * 2;
      ctx.scale(2, 2); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.6;
      dirty = false;
    };
    const pos = (e) => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    pad.onpointerdown = (e) => { drawing = true; dirty = true; pad.setPointerCapture(e.pointerId); ctx.strokeStyle = colorSel.value; ctx.beginPath(); ctx.moveTo(...pos(e)); };
    pad.onpointermove = (e) => { if (!drawing) return; ctx.lineTo(...pos(e)); ctx.stroke(); };
    pad.onpointerup = () => { drawing = false; };
    $('#sig-clear').onclick = () => { ctx.clearRect(0, 0, pad.width, pad.height); dirty = false; };
    dlg.querySelectorAll('[data-sig-mode]').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.sigMode;
        dlg.querySelectorAll('[data-sig-mode]').forEach((x) => x.classList.toggle('active', x === b));
        $('#sig-draw-box').hidden = mode !== 'draw';
        $('#sig-type-box').hidden = mode !== 'type';
        if (mode === 'type') typed.focus();
      };
    });
    const preview = () => { typed.style.fontFamily = fontSel.value; typed.style.color = colorSel.value; };
    fontSel.onchange = preview; colorSel.onchange = preview; preview();
    $('#sig-cancel').onclick = () => dlg.close();
    $('#sig-use').onclick = async () => {
      let canvas;
      if (mode === 'draw') {
        if (!dirty) { toast(t('err.noSignature'), 'error'); return; }
        canvas = trim(pad);
      } else {
        if (!typed.value.trim()) { toast(t('err.noSignature'), 'error'); return; }
        canvas = document.createElement('canvas');
        const c = canvas.getContext('2d');
        const font = `96px ${fontSel.value}`;
        c.font = font;
        canvas.width = Math.ceil(c.measureText(typed.value).width) + 40; canvas.height = 150;
        c.font = font; c.fillStyle = colorSel.value; c.textBaseline = 'middle';
        c.fillText(typed.value, 20, 75);
        canvas = trim(canvas);
      }
      const blob = await Engine.canvasToBlob(canvas, 'image/png');
      state.signature = await Engine.blobBytes(blob);
      if (sigUrl) URL.revokeObjectURL(sigUrl);
      sigUrl = URL.createObjectURL(blob);
      dlg.close();
      if (!state.place) state.place = { page: placerPage, x: 0.7, y: 0.85 };
      updateOverlay();
      renderOptions();
    };
    dlg.showModal();
    requestAnimationFrame(resize);
  }

  function trim(src) {
    const ctx = src.getContext('2d');
    const { width, height } = src;
    const data = ctx.getImageData(0, 0, width, height).data;
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 <= x0 || y1 <= y0) return src;
    const pad = 6;
    const out = document.createElement('canvas');
    out.width = x1 - x0 + pad * 2; out.height = y1 - y0 + pad * 2;
    out.getContext('2d').drawImage(src, x0 - pad, y0 - pad, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }


  // ── Fill form (AcroForm fields as a phone-friendly form) ──
  function renderFormFields(main) {
    const fields = state.form ? state.form.fields : [];
    main.append(el('div', { class: 'file-item ff-file' }, el('span', { class: 'file-ico', text: '📋' }),
      el('span', { class: 'file-name', title: state.files[0].name, text: state.files[0].name }),
      el('button', { class: 'icon-btn sm danger', 'aria-label': t('ui.remove'), onclick: () => removeFile(0) }, '✕')));
    if (!fields.length) {
      main.append(el('div', { class: 'alert info', role: 'status' }, el('p', { text: t('ff.noFields') }),
        el('a', { class: 'btn btn-ghost', href: link(Tools.url('add-text')), text: t('tool.add-text.name') + ' →' })));
      return;
    }
    const filled = () => fields.filter((f) => { const v = state.formValues[f.name]; return f.kind === 'check' ? v === true : v != null && String(v).trim() !== ''; }).length;
    const counter = el('span', { class: 'ff-count' });
    const upd = () => { counter.textContent = t('ff.progress', { n: filled(), total: fields.length }); };
    const search = el('input', { type: 'search', class: 'search ff-search', placeholder: t('ff.search'), 'aria-label': t('ff.search') });
    const wrap = el('div', { class: 'ff-wrap' });
    main.append(el('div', { class: 'ff-bar' }, search, counter), el('p', { class: 'hint', text: t('ff.hint') }), wrap);
    let fs = null; let lastPage = -1; let n = 0;
    fields.forEach((f) => {
      if (f.page !== lastPage) {
        lastPage = f.page;
        fs = el('fieldset', { class: 'ff-page' }, el('legend', { text: t('ff.page', { n: f.page + 1, total: state.form.pages }) }));
        wrap.append(fs);
      }
      const id = `ff-${n++}`;
      const set = (v) => { state.formValues[f.name] = v; FormResume.keep(state.form.fingerprint, state.formValues); upd(); };
      let row;
      if (f.kind === 'check') {
        const cb = el('input', { type: 'checkbox', id, checked: state.formValues[f.name] === true });
        cb.addEventListener('change', () => set(cb.checked));
        row = el('label', { class: 'check ff-check', for: id }, cb, ' ', el('span', { text: f.label }));
      } else if (f.kind === 'radio') {
        const box = el('div', { class: 'ff-radios', role: 'radiogroup', 'aria-label': f.label });
        f.options.forEach((opt, i) => {
          const r = el('input', { type: 'radio', name: id, id: `${id}-${i}`, value: opt, checked: state.formValues[f.name] === opt });
          r.addEventListener('change', () => set(opt));
          box.append(el('label', { class: 'check', for: `${id}-${i}` }, r, ' ', el('span', { text: opt })));
        });
        const clr = el('button', { type: 'button', class: 'btn btn-ghost sm', text: t('ff.clear'), onclick: () => { box.querySelectorAll('input').forEach((x) => { x.checked = false; }); set(''); } });
        row = el('div', { class: 'field' }, el('span', { class: 'ff-label', text: f.label }), box, clr);
      } else if (f.kind === 'select' || f.kind === 'list') {
        const sel = el('select', { id });
        sel.append(el('option', { value: '', text: '—' }));
        f.options.forEach((opt) => sel.append(el('option', { value: opt, selected: state.formValues[f.name] === opt, text: opt })));
        sel.addEventListener('change', () => set(sel.value));
        row = el('div', { class: 'field' }, el('label', { for: id, text: f.label }), sel);
      } else {
        const isDate = /TT\.?\s?MM\.?\s?(JJ)?JJ|datum/i.test(f.label);
        const ctl = f.multiline
          ? el('textarea', { id, rows: 3 })
          : el('input', { id, type: 'text', autocomplete: 'off', inputmode: isDate ? 'numeric' : null, placeholder: isDate ? 'TT.MM.JJJJ' : '', maxlength: f.maxLength || null });
        ctl.value = state.formValues[f.name] || '';
        ctl.addEventListener('input', () => set(ctl.value));
        row = el('div', { class: 'field' }, el('label', { for: id, text: f.label }), ctl, f.maxLength ? el('small', { class: 'help', text: t('ff.max', { n: f.maxLength }) }) : null);
      }
      row.dataset.q = `${f.label} ${f.name}`.toLowerCase();
      fs.append(row);
    });
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      wrap.querySelectorAll('[data-q]').forEach((r) => { r.hidden = q && !r.dataset.q.includes(q); });
      wrap.querySelectorAll('fieldset').forEach((x) => { x.hidden = q && ![...x.querySelectorAll('[data-q]')].some((r) => !r.hidden); });
    });
    upd();
  }

  /** Per-form pricing: first fill of each form free, then one paid fill (Pro: unlimited). */
  function formPaywall(q) {
    const close = () => dlg.remove();
    const price = new Intl.NumberFormat(I18N.lang, { style: 'currency', currency: (q.currency || 'eur').toUpperCase() }).format((q.price || 100) / 100);
    const msg = el('div', { class: 'form-msg', role: 'alert' });
    const waive = el('input', { type: 'checkbox', id: 'ff-waive' });
    const buy = el('button', { class: 'btn btn-primary btn-lg full', type: 'button', text: t('ff.buy', { price }) });
    buy.addEventListener('click', async () => {
      if (!waive.checked) { msg.textContent = t('ff.waiveRequired'); return; }
      buy.disabled = true;
      const r = await Api.post('/api/forms/checkout', { form: state.form.fingerprint, title: (state.form.title || state.files[0].name).slice(0, 120), path: location.pathname, waiver: true });
      if (!r.ok || !r.data.url) { buy.disabled = false; msg.textContent = Api.errorText(r); return; }
      await FormResume.park(state.files, state.form.fingerprint, state.formValues, state.values);
      location.href = r.data.url;
    });
    const dlg = el('div', { class: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ffpay-title' },
      el('div', { class: 'modal card' },
        el('button', { class: 'modal-x', type: 'button', 'aria-label': t('ui.cancel'), text: '×', onclick: close }),
        el('div', { class: 'paywall-icon', text: '📋' }),
        el('h2', { id: 'ffpay-title', text: t('ff.payTitle') }),
        el('p', { text: t('ff.payText', { price }) }),
        el('p', { class: 'price-big', text: price }),
        el('p', { class: 'muted small', text: t('ff.priceNote') }),
        el('label', { class: 'check small', for: 'ff-waive' }, waive, ' ', el('span', { text: t('ff.waive') })),
        msg,
        q.paymentsEnabled === false ? el('p', { class: 'alert info', text: t('apiErr.payments_not_configured') }) : buy,
        el('a', { class: 'btn btn-ghost full', href: link('/pricing.html'), text: t('ff.orPro') }),
        el('p', { class: 'muted small center', html: t('ff.legal') })));
    dlg.addEventListener('click', (ev) => { if (ev.target === dlg) close(); });
    document.body.append(dlg);
  }

  // ── Processing ──
  async function process() {
    if (!state.files.length && !tool.optionalFile) { show('upload'); return; }
    // Free plan: one task is booked per run. The server answers 402 once the quota is used up.
    const btn = $('#process-btn');
    if (btn) btn.disabled = true;
    if (tool.formFill && (!state.form || !state.form.fields.length)) { if (btn) btn.disabled = false; toast(t('ff.noFields'), 'error'); return; }
    const quota = tool.formFill ? await Api.formConsume(state.form.fingerprint, state.form.title || state.files[0].name) : await Api.consume(tool.id);
    if (btn) btn.disabled = false;
    if (quota.signup) { signupModal(() => process()); return; }
    if (!quota.allowed) {
      if (!tool.formFill) paywall(quota.status);
      else if (quota.status && quota.status.error === 'payment_required') formPaywall(quota.status);
      else toast(Api.errorText({ data: quota.status }), 'error');
      return;
    }
    if (quota.status && !tool.formFill) showQuota(quota.status);
    if (tool.formFill && quota.status && quota.status.kind === 'free') toast(t('ff.freeUsed'));
    const opts = Object.assign({}, state.values);
    if (tool.formFill) opts.__form = { values: state.formValues };
    if (tool.pageGrid === 'organize') opts.__pages = state.grid;
    if (tool.pageGrid === 'select') opts.__selected = [...(state.grid || [])];
    if (tool.placer) { opts.__place = state.place; opts.__signature = state.signature; }

    show('progress');
    const bar = $('#progress-bar');
    const label = $('#progress-label');
    bar.style.width = '3%';
    label.textContent = t('progress.working');
    const p = (frac, msg, sub) => {
      if (frac != null) bar.style.width = `${Math.max(3, Math.min(100, frac * 100))}%`;
      else if (sub != null) bar.style.width = `${Math.max(3, sub * 100)}%`;
      if (msg) label.textContent = msg;
    };
    const started = performance.now();
    try {
      const res = await Engine.ops[tool.op](state.files, opts, p, tool.format);
      bar.style.width = '100%';
      if (tool.formFill) FormResume.forget(state.form.fingerprint);
      await showResult(res, performance.now() - started);
    } catch (e) { fail(e); }
  }

  // ── Free quota ──
  const when = (iso) => new Date(iso).toLocaleString(I18N.lang, { dateStyle: 'medium', timeStyle: 'short' });

  function showQuota(q) {
    let bar = $('#quota-note');
    if (!q || (q.plan !== 'free' && q.plan !== 'guest')) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = el('div', { id: 'quota-note', class: 'quota-note' });
      const host = $('#tool-head') || $('main');
      host.append(bar);
    }
    bar.innerHTML = '';
    if (q.plan === 'guest') {
      bar.classList.remove('low');
      bar.append(el('span', { text: t('quota.guest', { limit: q.limit }) }), ' ',
        el('a', { href: '#', text: t('auth.registerLink'), onclick: (e) => { e.preventDefault(); signupModal(() => { Api.usage().then((r) => r.ok && showQuota(r.data)); }); } }));
      return;
    }
    bar.classList.toggle('low', q.remaining <= 3);
    bar.append(el('span', { text: t('quota.left', { n: q.remaining, limit: q.limit, h: q.windowHours }) }), ' ',
      el('a', { href: link('/pricing.html'), text: t('quota.unlimited') }));
  }

  function paywall(q) {
    const close = () => dlg.remove();
    const user = q && q.loggedIn;
    const dlg = el('div', { class: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'paywall-title' },
      el('div', { class: 'modal card' },
        el('div', { class: 'paywall-icon', text: '⏳' }),
        el('h2', { id: 'paywall-title', text: t('paywall.title') }),
        el('p', { text: t('paywall.text', { limit: q.limit, h: q.windowHours }) }),
        q.resetAt ? el('p', { class: 'muted small', text: t('quota.resetAt', { time: when(q.resetAt) }) }) : null,
        el('div', { class: 'btn-col' },
          el('a', { class: 'btn btn-primary btn-lg full', href: link('/pricing.html'), text: t('paywall.upgrade') }),
          user ? null : el('a', { class: 'btn btn-ghost full', href: link(`/login.html?next=${encodeURIComponent(location.pathname + location.search)}`), text: t('paywall.login') }),
          el('button', { class: 'btn btn-ghost full', type: 'button', text: t('paywall.later'), onclick: close }))));
    dlg.addEventListener('click', (ev) => { if (ev.target === dlg) close(); });
    document.addEventListener('keydown', function esc(ev) { if (ev.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
    document.body.append(dlg);
    dlg.querySelector('a.btn').focus();
  }

  /**
   * Sign-up / login without leaving the page, so the chosen files stay loaded.
   * Marketing consent is a separate, optional box (DSGVO Art. 7(4), UWG § 7) – never part of the terms.
   */
  function signupModal(onDone) {
    let mode = 'register';
    const close = () => dlg.remove();
    const msg = el('div', { class: 'form-msg', role: 'alert' });
    const field = (name, type, label, ac) => el('label', {}, el('span', { text: label }), el('input', { type, name, autocomplete: ac, required: name !== 'name' }));
    const terms = el('label', { class: 'check reg-only' }, el('input', { type: 'checkbox', name: 'acceptTerms' }), ' ', el('span', { html: t('auth.terms') }));
    const news = el('label', { class: 'check reg-only' }, el('input', { type: 'checkbox', name: 'marketingOptIn' }), ' ', el('span', { text: t('auth.newsletter') }));
    const submit = el('button', { class: 'btn btn-primary btn-lg full', type: 'submit' });
    const form = el('form', { class: 'form', novalidate: true },
      field('email', 'email', t('auth.email'), 'email'),
      field('password', 'password', t('auth.password'), 'new-password'),
      terms, news, msg, submit,
      el('a', { class: 'small login-only', href: link('/forgot.html'), target: '_blank', text: t('auth.forgot') }));
    const tabs = el('div', { class: 'signup-tabs' },
      el('button', { type: 'button', 'data-m': 'register', text: t('signup.tabRegister') }),
      el('button', { type: 'button', 'data-m': 'login', text: t('signup.tabLogin') }));
    const setMode = (m) => {
      mode = m;
      tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.m === m));
      form.querySelectorAll('.reg-only').forEach((n) => { n.hidden = m !== 'register'; });
      form.querySelectorAll('.login-only').forEach((n) => { n.hidden = m !== 'login'; });
      form.password.autocomplete = m === 'register' ? 'new-password' : 'current-password';
      submit.textContent = m === 'register' ? t('signup.registerBtn') : t('auth.loginBtn');
      msg.textContent = '';
    };
    tabs.addEventListener('click', (e) => { if (e.target.dataset.m) setMode(e.target.dataset.m); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      msg.textContent = '';
      const email = form.email.value.trim();
      const password = form.password.value;
      if (mode === 'register') {
        if (!form.acceptTerms.checked) { msg.textContent = t('apiErr.terms_required'); return; }
        if (password.length < 8) { msg.textContent = t('apiErr.weak_password'); return; }
      }
      submit.disabled = true;
      const r = mode === 'register'
        ? await Api.post('/api/auth/register', { email, password, acceptTerms: true, marketingOptIn: form.marketingOptIn.checked, lang: I18N.lang })
        : await Api.post('/api/auth/login', { email, password });
      submit.disabled = false;
      if (!r.ok) { msg.textContent = Api.errorText(r); return; }
      await Api.me(true);
      App.renderUserSlot();
      close();
      toast(t(mode === 'register' ? 'signup.welcome' : 'signup.loggedIn'));
      if (onDone) onDone();
    });
    const dlg = el('div', { class: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'signup-title' },
      el('div', { class: 'modal card signup-modal' },
        el('button', { class: 'modal-x', type: 'button', 'aria-label': t('ui.cancel'), text: '×', onclick: close }),
        el('h2', { id: 'signup-title', text: t('signup.title') }),
        el('p', { class: 'muted', text: t('signup.text', { limit: 20 }) }),
        tabs, form));
    dlg.addEventListener('click', (ev) => { if (ev.target === dlg) close(); });
    document.body.append(dlg);
    setMode('register');
    form.email.focus();
  }

  if (!tool.formFill) Api.usage().then((r) => { if (r.ok) showQuota(r.data); });

  function fail(e) {
    console.warn('[tool error]', e && (e.stack || e.message || e));
    const msg = e && e.key ? t(e.key, e.vars) : t('err.generic');
    toast(msg, 'error');
    if (state.files.length || tool.optionalFile) renderWork(); else show('upload');
    const box = $('#options');
    if (box) box.prepend(el('div', { class: 'alert error', role: 'alert', text: msg }));
  }

  let lastUrls = [];
  async function showResult(res, ms) {
    lastUrls.forEach((u) => URL.revokeObjectURL(u));
    lastUrls = [];
    show('result');
    const box = $('#result-box');
    box.innerHTML = '';
    const files = res.files || [];
    box.append(el('div', { class: 'result-head' },
      el('div', { class: 'result-check', text: '✓' }),
      el('h2', { text: t('result.title') }),
      el('p', { class: 'muted', text: t('result.local', { s: (ms / 1000).toFixed(1) }) })));
    if (res.stats) {
      const saved = Math.round((1 - res.stats.after / res.stats.before) * 100);
      box.append(el('p', { class: 'stats', html: `${formatBytes(res.stats.before)} → <b>${formatBytes(res.stats.after)}</b>${saved > 0 ? ` <span class="save">−${saved}%</span>` : ''}` }));
    }
    if (res.note) box.append(el('p', { class: 'alert info', text: res.note }));
    const actions = el('div', { class: 'result-actions' });
    const dl = (f) => {
      const u = URL.createObjectURL(f.blob); lastUrls.push(u);
      return el('a', { class: 'btn btn-primary btn-lg', href: u, download: f.name }, `⬇ ${t('result.download')}`);
    };
    if (files.length === 1) actions.append(dl(files[0]));
    else if (files.length > 1) {
      const zipBtn = el('button', { class: 'btn btn-primary btn-lg' }, `⬇ ${t('result.downloadZip', { n: files.length })}`);
      zipBtn.addEventListener('click', async () => {
        zipBtn.disabled = true;
        const z = await Engine.zipFiles(files, `${tool.id}.zip`);
        const u = URL.createObjectURL(z.blob); lastUrls.push(u);
        const a = el('a', { href: u, download: z.name }); document.body.append(a); a.click(); a.remove();
        zipBtn.disabled = false;
      });
      actions.append(zipBtn);
    }
    actions.append(el('button', { class: 'btn btn-ghost', onclick: () => { renderWork(); }, text: '← ' + t('result.back') }),
      el('button', { class: 'btn btn-ghost', onclick: () => { state.files = []; state.grid = null; state.place = null; state.pdf = null; tool.optionalFile ? renderWork() : show('upload'); }, text: '↻ ' + t('result.again') }));
    box.append(actions);
    if (files.length > 1) {
      const ul = el('ul', { class: 'file-list compact' });
      files.forEach((f) => {
        const u = URL.createObjectURL(f.blob); lastUrls.push(u);
        ul.append(el('li', { class: 'file-item' }, el('span', { class: 'file-name', text: f.name }), el('span', { class: 'file-size', text: formatBytes(f.blob.size) }), el('a', { class: 'btn btn-ghost sm', href: u, download: f.name, text: '⬇' })));
      });
      box.append(ul);
    } else if (files.length === 1) {
      box.append(el('p', { class: 'muted center', text: `${files[0].name} · ${formatBytes(files[0].blob.size)}` }));
    }
    if (res.text != null && res.text !== '') {
      const ta = el('textarea', { class: 'text-out', readonly: true, rows: 12 });
      ta.value = res.text;
      box.append(ta, el('button', { class: 'btn btn-ghost', onclick: async () => { await navigator.clipboard.writeText(res.text); toast(t('result.copied')); }, text: '📋 ' + t('result.copy') }));
    }
    const next = el('div', { class: 'next-tools' }, el('h3', { text: t('result.continue') }));
    const row = el('div', { class: 'suggest-row' });
    Tools.TOOLS.filter((x) => x.id !== tool.id && x.popular).slice(0, 6).forEach((x) => row.append(App.toolChip(x)));
    next.append(row);
    box.append(next);
  }

  // ── Info section: how-to + related tools ──
  $('#howto-title').textContent = t('tool.howTo', { name: T('name') });
  const steps = $('#howto-steps');
  steps.textContent = '';
  [t('steps.upload'), I18N.has(`tool.${tool.id}.step`) ? T('step') : t('steps.options'), t('steps.download')].forEach((s, i) => steps.append(el('li', {}, el('b', { text: `${i + 1}` }), el('span', { text: s }))));
  const related = $('#related');
  related.textContent = '';
  Tools.TOOLS.filter((x) => x.cat === tool.cat && x.id !== tool.id).forEach((x) => related.append(App.toolChip(x)));

  // ── Start ──
  const handed = params.get('from') === 'home' ? await FileHandoff.take() : [];
  if (tool.formFill && params.get('formpaid')) {
    // Back from Stripe: restore the parked file + entries (they never left this device), confirm, then fill.
    const parked = await FormResume.unpark();
    history.replaceState(null, '', location.pathname);
    await Api.post('/api/forms/confirm', { session: params.get('formpaid') });
    if (parked) {
      await addFiles(parked.files);
      Object.assign(state.values, parked.options || {});
      Object.assign(state.formValues, parked.values || {});
      await renderWork();
      toast(t('ff.paid'));
      process();
      return;
    }
  }
  const vorlage = params.get('vorlage');
  if (tool.formFill && vorlage && /^[a-z0-9-]{2,60}$/.test(vorlage)) {
    try {
      const r = await fetch(`/formulare/vorlagen/${vorlage}.pdf`);
      if (r.ok) { await addFiles([new File([await r.blob()], `${vorlage}.pdf`, { type: 'application/pdf' })]); return; }
    } catch (e) { /* fall through to upload */ }
  }
  if (handed.length) await addFiles(handed);
  else if (tool.optionalFile) { await window.EngineReady; await renderWork(); }
  else show('upload');
});
