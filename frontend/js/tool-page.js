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
    items: [],       // editor items (page fractions, see the editor section)
    pages: null,     // editor: page entries {key, src, rot, del, w, h}
    images: {},      // editor: image id -> {bytes, type, url}
    sel: -1,         // editor: selected item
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
    state.place = null; state.grid = null; state.items = []; state.sel = -1; state.pdf = null;
    if (tool.editor) resetEditor();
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
    else if (tool.editor) await renderEditor(main);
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
    if (o.key === 'flatten' && tool.editor && !(state.values.__form || []).length) return false;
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
    if (tool.editor) box.append(editorPanel());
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

  // ── PDF editor (Acrobat-style) ──
  // Items live in page fractions (0..1, top-left origin, as displayed) and belong to a page entry
  // (state.pages: original pages, maybe rotated / deleted, plus inserted blank pages).
  const RS = 2; // render scale of the editor canvas
  const ED_GROUPS = [
    [['select', '↖'], ['edittext', '✎'], ['text', 'T'], ['date', '📅'], ['check', '✓'], ['cross', '✗']],
    [['ink', '✍'], ['highlight', '🖍'], ['rect', '▢'], ['ellipse', '◯'], ['line', '╱'], ['arrow', '➜']],
    [['cover', '▭'], ['redact', '█']],
    [['image', '🖼'], ['signature', '✒'], ['note', '💬']],
  ];
  const DRAG_TOOLS = new Set(['ink', 'highlight', 'rect', 'ellipse', 'line', 'arrow', 'cover', 'redact']);
  const BOX_TYPES = new Set(['cover', 'highlight', 'rect', 'ellipse', 'redact', 'image']);
  const SVG_TYPES = new Set(['ink', 'line', 'arrow']);
  let edMode = 'select';
  let edKey = 0;
  let edZoom = 1;
  let edCanvas = null;
  let hist = [];
  let histPos = -1;
  let nextKey = 0;
  let imgSeq = 0;
  let searchHits = [];
  let searchPos = -1;
  let searchQuery = '';
  const textCache = new Map();
  const style = { size: 12, color: '#111111', bold: false, stroke: '#d00000', width: 2 };
  const today = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const visPages = () => (state.pages || []).filter((p) => !p.del);
  const ptW = () => edCanvas.width / RS;
  const ptH = () => edCanvas.height / RS;
  const r4 = (v) => Math.round(v * 10000) / 10000;

  function resetEditor() {
    state.pages = null; state.images = {}; edKey = 0; edZoom = 1; edMode = 'select';
    hist = []; histPos = -1; textCache.clear(); searchHits = []; searchPos = -1; searchQuery = '';
  }
  const snapshot = () => JSON.stringify({ items: state.items, pages: state.pages });
  function record() {
    const s = snapshot();
    if (hist[histPos] === s) return;
    hist = hist.slice(0, histPos + 1);
    hist.push(s);
    if (hist.length > 150) hist.shift();
    histPos = hist.length - 1;
    updateUndo();
  }
  function updateUndo() {
    const u = $('#ed-undo'), r = $('#ed-redo');
    if (u) u.disabled = histPos <= 0;
    if (r) r.disabled = histPos >= hist.length - 1;
  }
  function stepHistory(d) {
    const s = hist[histPos + d];
    if (!s) return;
    histPos += d;
    const o = JSON.parse(s);
    const pagesChanged = JSON.stringify(o.pages) !== JSON.stringify(state.pages);
    state.items = o.items; state.pages = o.pages; state.sel = -1;
    if (!visPages().some((p) => p.key === edKey)) edKey = visPages()[0].key;
    if (pagesChanged) renderWork(); else { drawItems(); renderOptions(); updateUndo(); }
  }

  async function renderEditor(main) {
    let pdf;
    try { pdf = await ensurePdf(); } catch (e) { return fail(e); }
    if (!state.pages) {
      state.pages = [...Array(pdf.numPages).keys()].map((i) => ({ key: i, src: i, rot: 0, del: false }));
      nextKey = pdf.numPages; edKey = 0; record();
    }
    const vis = visPages();
    let idx = vis.findIndex((p) => p.key === edKey);
    if (idx < 0) { idx = 0; edKey = vis[0].key; }
    const entry = vis[idx];

    // tool bar
    const hint = el('p', { class: 'hint ed-hint', id: 'ed-hint', text: t('ed.hint.' + edMode) });
    const toolbar = el('div', { class: 'ed-toolbar', role: 'toolbar', 'aria-label': t('ed.tools') });
    ED_GROUPS.forEach((g, gi) => {
      if (gi) toolbar.append(el('span', { class: 'ed-sep', 'aria-hidden': 'true' }));
      g.forEach(([m, ic]) => toolbar.append(el('button', {
        type: 'button', class: 'ed-tool' + (edMode === m ? ' active' : ''), 'data-mode': m, title: t('ed.' + m), 'aria-pressed': String(edMode === m),
        onclick: () => setMode(m),
      }, el('span', { class: 'ed-ic', 'aria-hidden': 'true', text: ic }), el('span', { class: 'ed-lbl', text: t('ed.' + m) }))));
    });

    // page bar
    const goKey = (k) => { edKey = k; state.sel = -1; renderWork(); };
    const ib = (txt, title, onclick, attrs = {}) => el('button', Object.assign({ type: 'button', class: 'icon-btn', title, 'aria-label': title, onclick }, attrs), txt);
    const zoomLbl = el('span', { class: 'ed-zoom', text: Math.round(edZoom * 100) + '%' });
    const setZoom = (z) => { edZoom = Math.max(0.5, Math.min(3, Math.round(z * 100) / 100)); zoomLbl.textContent = Math.round(edZoom * 100) + '%'; layoutPage(); };
    const search = el('input', { type: 'search', class: 'ed-search', placeholder: t('ed.search'), 'aria-label': t('ed.search'), value: searchQuery });
    const searchInfo = el('span', { class: 'ed-search-info', id: 'ed-search-info', text: searchHits.length ? `${searchPos + 1}/${searchHits.length}` : '' });
    search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runSearch(search.value, e.shiftKey ? -1 : 1); } });
    const pagebar = el('div', { class: 'ed-pagebar' },
      el('div', { class: 'ed-group' },
        ib('◀', t('ui.prevPage'), () => goKey(vis[idx - 1].key), { disabled: idx === 0 }),
        el('span', { class: 'ed-pageno', text: t('ui.pageOf', { n: idx + 1, total: vis.length }) }),
        ib('▶', t('ui.nextPage'), () => goKey(vis[idx + 1].key), { disabled: idx >= vis.length - 1 })),
      el('div', { class: 'ed-group' },
        ib('−', t('ed.zoomOut'), () => setZoom(edZoom - 0.25)), zoomLbl, ib('+', t('ed.zoomIn'), () => setZoom(edZoom + 0.25))),
      el('div', { class: 'ed-group' },
        ib('↶', t('ed.undo'), () => stepHistory(-1), { id: 'ed-undo' }), ib('↷', t('ed.redo'), () => stepHistory(1), { id: 'ed-redo' })),
      el('div', { class: 'ed-group' },
        ib('⟳', t('ed.rotatePage'), () => rotatePage(liveEntry())),
        ib('＋', t('ed.addPage'), () => insertBlank(liveEntry())),
        ib('🗑', t('ed.deletePage'), () => deletePage(liveEntry()))),
      el('div', { class: 'ed-group ed-search-box' }, search, searchInfo));

    const stage = el('div', { class: 'ed-stage', id: 'ed-stage' }, el('div', { class: 'spinner' }));
    main.append(toolbar, pagebar, hint, stage);
    updateUndo();

    let canvas;
    if (entry.src == null) {
      const sw = entry.rot % 180 ? entry.h : entry.w, sh = entry.rot % 180 ? entry.w : entry.h;
      canvas = el('canvas', { width: Math.round(sw * RS), height: Math.round(sh * RS) });
      const c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      canvas = await Engine.renderPage(pdf, entry.src + 1, RS, entry.rot);
    }
    if (edKey !== entry.key || !document.body.contains(stage)) return; // navigated away meanwhile
    canvas.className = 'ed-canvas';
    edCanvas = canvas;
    cleanSig = `${entry.key}|${entry.rot}|[]`;
    const overlay = el('div', { class: 'ed-overlay', id: 'placer-overlay' });
    const pageEl = el('div', { class: 'ed-page', id: 'ed-page', 'data-mode': edMode }, canvas, overlay);
    stage.replaceChildren(pageEl);
    layoutPage();
    bindStage(pageEl, canvas);
    drawItems();
  }

  function layoutPage() {
    const stage = $('#ed-stage'), pageEl = $('#ed-page');
    if (!stage || !pageEl || !edCanvas) return;
    const natural = ptW() * (96 / 72);
    const avail = stage.clientWidth - 4;
    pageEl.style.width = Math.round(Math.min(natural, avail) * edZoom) + 'px';
    drawItems();
  }

  function setMode(m) {
    if (m === 'image') { pickImage(); return; }
    if (m === 'signature') { openSignaturePad((blob) => addImage(blob, 0.25)); return; }
    edMode = m;
    document.querySelectorAll('.ed-tool').forEach((b) => { const on = b.dataset.mode === m; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    const h = $('#ed-hint'); if (h) h.textContent = t('ed.hint.' + m);
    const pg = $('#ed-page'); if (pg) pg.dataset.mode = m;
  }

  function bindStage(pageEl, canvas) {
    const frac = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
    };
    let drag = null;
    pageEl.addEventListener('pointerdown', async (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('.ed-field') || e.target.isContentEditable) return;
      const p = frac(e);
      const handle = e.target.closest('.ed-handle');
      const hit = e.target.closest('[data-i]');
      if (handle && state.sel >= 0) {
        pageEl.setPointerCapture(e.pointerId);
        drag = { kind: 'resize', i: state.sel, p0: p, start: { ...state.items[state.sel] } };
        return;
      }
      if (hit && (!DRAG_TOOLS.has(edMode) || Number(hit.dataset.i) === state.sel)) {
        const i = Number(hit.dataset.i);
        if (state.sel !== i) { state.sel = i; drawItems(); renderOptions(); }
        pageEl.setPointerCapture(e.pointerId);
        drag = { kind: 'move', i, p0: p, start: JSON.parse(JSON.stringify(state.items[i])), moved: false };
        return;
      }
      if (edMode === 'select') {
        if (state.sel !== -1) { state.sel = -1; drawItems(); renderOptions(); }
        return;
      }
      if (DRAG_TOOLS.has(edMode)) {
        e.preventDefault();
        pageEl.setPointerCapture(e.pointerId);
        drag = edMode === 'ink' ? { kind: 'ink', pts: [[r4(p.x), r4(p.y)]] } : { kind: 'box', x0: p.x, y0: p.y };
        return;
      }
      e.preventDefault();
      if (edMode === 'edittext') { await editTextAt(p); return; }
      const mark = edMode === 'check' || edMode === 'cross';
      if (edMode === 'note') {
        addItem({ type: 'note', page: edKey, x: r4(p.x), y: r4(p.y), text: '', color: '#ffcc00' });
        setTimeout(() => { const ta = $('#ed-text'); if (ta) ta.focus(); }, 0);
        return;
      }
      const size = mark ? 16 : style.size;
      const it = {
        type: 'text', page: edKey, size, bold: mark ? false : style.bold,
        color: edMode === 'check' ? '#0a7d2c' : edMode === 'cross' ? '#c00000' : style.color,
        text: edMode === 'date' ? today() : edMode === 'check' ? '✓' : edMode === 'cross' ? '✗' : '',
        x: r4(Math.max(0, p.x - (mark ? (0.32 * size) / ptW() : 0))), y: r4(Math.max(0, p.y - (0.6 * size) / ptH())),
      };
      addItem(it);
      if (edMode === 'text') drag = { kind: 'newtext', i: state.items.length - 1 };
    });
    pageEl.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = frac(e);
      if (drag.kind === 'move') {
        const dx = p.x - drag.p0.x, dy = p.y - drag.p0.y;
        if (Math.abs(dx) + Math.abs(dy) > 0.001) drag.moved = true;
        state.items[drag.i] = shifted(drag.start, dx, dy);
        drawItems();
      } else if (drag.kind === 'resize') {
        const it = state.items[drag.i], s = drag.start;
        it.w = r4(Math.max(0.01, s.w + p.x - drag.p0.x));
        it.h = it.type === 'image' ? r4(it.w * (s.h / s.w)) : r4(Math.max(0.005, s.h + p.y - drag.p0.y));
        drag.moved = true;
        drawItems();
      } else if (drag.kind === 'ink') {
        const last = drag.pts[drag.pts.length - 1];
        if (Math.hypot(p.x - last[0], p.y - last[1]) > 0.0015) drag.pts.push([r4(p.x), r4(p.y)]);
        drawItems(drag);
      } else if (drag.kind === 'box') {
        drag.x1 = p.x; drag.y1 = p.y;
        drawItems(drag);
      }
    });
    const end = () => {
      const d = drag;
      drag = null;
      if (!d) return;
      if (d.kind === 'newtext') { beginInlineEdit(d.i); return; }
      if (d.kind === 'move' || d.kind === 'resize') { if (d.moved) { record(); renderOptions(); } return; }
      if (d.kind === 'ink') {
        if (d.pts.length > 1) addItem({ type: 'ink', page: edKey, pts: d.pts, color: style.stroke, width: style.width });
        else drawItems();
        return;
      }
      if (d.kind === 'box' && d.x1 != null) {
        if (edMode === 'line' || edMode === 'arrow') {
          if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) > 0.01) {
            addItem({ type: edMode, page: edKey, x1: r4(d.x0), y1: r4(d.y0), x2: r4(d.x1), y2: r4(d.y1), color: style.stroke, width: style.width });
            return;
          }
        } else {
          const x = Math.min(d.x0, d.x1), y = Math.min(d.y0, d.y1), w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
          if (w > 0.004 && h > 0.003) {
            const it = { type: edMode, page: edKey, x: r4(x), y: r4(y), w: r4(w), h: r4(h) };
            if (edMode === 'cover') it.color = '#ffffff';
            if (edMode === 'highlight') it.color = '#ffeb3b';
            if (edMode === 'rect' || edMode === 'ellipse') { it.color = style.stroke; it.width = style.width; it.fill = ''; }
            addItem(it);
            return;
          }
        }
      }
      drawItems();
    };
    pageEl.addEventListener('pointerup', end);
    pageEl.addEventListener('pointercancel', end);
    pageEl.addEventListener('dblclick', (e) => {
      const hit = e.target.closest('[data-i]');
      if (hit && state.items[Number(hit.dataset.i)] && state.items[Number(hit.dataset.i)].type === 'text') beginInlineEdit(Number(hit.dataset.i));
    });
  }

  function shifted(it, dx, dy) {
    const o = JSON.parse(JSON.stringify(it));
    if (o.type === 'line' || o.type === 'arrow') { o.x1 = r4(o.x1 + dx); o.y1 = r4(o.y1 + dy); o.x2 = r4(o.x2 + dx); o.y2 = r4(o.y2 + dy); }
    else if (o.type === 'ink') o.pts = o.pts.map(([x, y]) => [r4(x + dx), r4(y + dy)]);
    else { o.x = r4(o.x + dx); o.y = r4(o.y + dy); }
    return o;
  }

  function addItem(it) {
    state.items.push(it);
    state.sel = state.items.length - 1;
    drawItems(); renderOptions(); record();
  }
  function removeSelected() {
    if (state.sel < 0) return;
    state.items.splice(state.sel, 1); state.sel = -1;
    drawItems(); renderOptions(); record();
  }
  function duplicateSelected() {
    const it = state.items[state.sel];
    if (!it) return;
    const c = shifted(it, 0.02, 0.02);
    delete c.bg; delete c.hide; delete c.hideFound;
    addItem(c);
  }

  function beginInlineEdit(i) {
    const it = state.items[i];
    const d = document.querySelector(`#placer-overlay [data-i="${i}"]`);
    if (!it || !d) return;
    d.textContent = it.text;
    d.classList.remove('empty');
    d.classList.add('editing');
    d.contentEditable = 'true';
    d.spellcheck = false;
    d.focus();
    const range = document.createRange(); range.selectNodeContents(d); range.collapse(false);
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    d.addEventListener('input', () => { it.text = d.innerText.replace(/\n$/, ''); const ta = $('#ed-text'); if (ta) ta.value = it.text; });
    d.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') d.blur(); });
    d.addEventListener('blur', () => { d.contentEditable = 'false'; d.classList.remove('editing'); drawItems(); record(); }, { once: true });
  }

  // ── existing text: pdf.js text runs of a page, merged into lines ──
  async function pageText(entry) {
    if (entry.src == null) return null;
    if (textCache.has(entry.src)) return textCache.get(entry.src);
    const pdf = await ensurePdf();
    const page = await pdf.getPage(entry.src + 1);
    const tc = await page.getTextContent();
    const res = { page, items: tc.items.filter((x) => x.str != null && x.transform) };
    textCache.set(entry.src, res);
    return res;
  }
  // Groups pdf.js text items into editable lines. Whitespace items are ignored (some PDFs report
  // absurd widths for them); single characters at a regular pitch form a "comb" run (one per box).
  function lineRuns(items) {
    const hz = items.filter((x) => x.str && x.str.trim() && Math.abs(x.transform[1]) < 1e-3 && Math.abs(x.transform[2]) < 1e-3 && x.transform[0] > 0);
    hz.sort((a, b) => (b.transform[5] - a.transform[5]) || (a.transform[4] - b.transform[4]));
    const runs = [];
    for (const x of hz) {
      const s = Math.abs(x.transform[3]) || x.height || 10;
      const e = x.transform[4], f = x.transform[5];
      const short = x.str.trim().length === 1;
      const r = runs.find((q) => {
        if (Math.abs(q.f - f) >= 0.3 * q.s || Math.abs(q.s - s) >= 0.2 * q.s || e < q.end - 0.5 * q.s) return false;
        const gap = e - q.end;
        if (short && q.lastShort && q.comb !== false && gap < 3 * q.s && (q.pitch == null || Math.abs(e - q.lastE - q.pitch) < 0.3 * q.pitch) && (q.pitch != null || gap > 0.3 * q.s)) return true;
        return gap < 1.0 * q.s && !q.comb;
      });
      if (r) {
        const gap = e - r.end;
        if (short && r.lastShort && r.comb !== false && (r.comb || gap > 0.3 * r.s) && gap < 3 * r.s) {
          if (r.pitch == null) r.pitch = e - r.lastE;
          r.comb = true;
          r.str += x.str.trim();
        } else {
          if (gap > 0.2 * s && !/\s$/.test(r.str) && !/^\s/.test(x.str)) r.str += ' ';
          r.str += x.str;
          r.comb = false;
        }
        r.end = Math.max(r.end, e + x.width);
        r.lastE = e; r.lastShort = short;
      } else runs.push({ e0: e, f, s, end: e + x.width, str: x.str, font: x.fontName, lastE: e, lastShort: short, pitch: null, comb: null });
    }
    return runs.filter((r) => r.str.trim());
  }
  async function editTextAt(p) {
    const entry = liveEntry();
    const pt = await pageText(entry);
    if (!pt) { toast(t('ed.noText'), 'error'); return; }
    const rotation = ((pt.page.rotate + entry.rot) % 360 + 360) % 360;
    if (rotation) { toast(t('ed.editTextRot'), 'error'); return; }
    const vp = pt.page.getViewport({ scale: 1 });
    const px = p.x * vp.width, py = p.y * vp.height;
    let best = null;
    for (const r of lineRuns(pt.items)) {
      const [x1, y1, x2, y2] = vp.convertToViewportRectangle([r.e0, r.f - 0.25 * r.s, r.end, r.f + 0.95 * r.s]);
      const rx0 = Math.min(x1, x2), rx1 = Math.max(x1, x2), ry0 = Math.min(y1, y2), ry1 = Math.max(y1, y2);
      if (px >= rx0 - 2 && px <= rx1 + 2 && py >= ry0 - 2 && py <= ry1 + 2) { best = { r, rx0, rx1, ry0, ry1 }; break; }
    }
    if (!best) { toast(t('ed.noTextHere')); return; }
    const W = vp.width, H = vp.height, pad = 1;
    const hide = { x: r4((best.rx0 - pad) / W), y: r4((best.ry0 - pad) / H), w: r4((best.rx1 - best.rx0 + 2 * pad) / W), h: r4((best.ry1 - best.ry0 + 2 * pad) / H) };
    const existing = state.items.findIndex((it) => it.page === edKey && it.hide && Math.abs(it.hide.x - hide.x) < 0.002 && Math.abs(it.hide.y - hide.y) < 0.002);
    if (existing >= 0) { state.sel = existing; drawItems(); renderOptions(); beginInlineEdit(existing); return; }
    let bold = false;
    try { if (pt.page.commonObjs.has(best.r.font)) bold = /bold|black|heavy|semibold|demi/i.test(pt.page.commonObjs.get(best.r.font).name || ''); } catch (e) { /* unknown font */ }
    const base = vp.convertToViewportPoint(best.r.e0, best.r.f);
    const size = Math.round(best.r.s * 10) / 10;
    // comb / letter-spaced text (e.g. one digit per box): keep the original character pitch
    const chars = best.r.str.replace(/\s+/g, '');
    const avg = chars.length > 1 ? (best.r.end - best.r.e0) / chars.length : 0;
    const pitch = best.r.comb ? Math.round(best.r.pitch * 100) / 100 : (!/\s/.test(best.r.str.trim()) && avg > 1.3 * best.r.s ? Math.round(avg * 100) / 100 : 0);
    const it = { type: 'text', page: edKey, x: r4(best.rx0 / W), y: r4((base[1] - 0.8 * size) / H), size, color: '#000000', autoColor: true, bold, text: pitch ? chars : best.r.str.replace(/\s+$/, ''), hide };
    if (pitch) it.pitch = pitch;
    else { it.orig = it.text; it.origW = Math.round((best.r.end - best.r.e0) * 100) / 100; }
    addItem(it);
    beginInlineEdit(state.items.length - 1);
  }

  async function runSearch(q, dir) {
    q = (q || '').trim();
    const info = $('#ed-search-info');
    if (!q) { searchHits = []; searchQuery = ''; if (info) info.textContent = ''; drawItems(); return; }
    if (q !== searchQuery) {
      searchQuery = q; searchHits = []; searchPos = -1;
      const needle = q.toLocaleLowerCase();
      for (const entry of visPages()) {
        const pt = await pageText(entry);
        if (!pt) continue;
        const vp = pt.page.getViewport({ scale: 1, rotation: ((pt.page.rotate + entry.rot) % 360 + 360) % 360 });
        for (const x of pt.items) {
          if (!x.str || !x.str.toLocaleLowerCase().includes(needle)) continue;
          const s = Math.hypot(x.transform[2], x.transform[3]) || 10;
          const e = x.transform[4], f = x.transform[5];
          const [x1, y1, x2, y2] = vp.convertToViewportRectangle([e, f - 0.25 * s, e + x.width, f + 0.95 * s]);
          searchHits.push({ key: entry.key, x: Math.min(x1, x2) / vp.width, y: Math.min(y1, y2) / vp.height, w: Math.abs(x2 - x1) / vp.width, h: Math.abs(y2 - y1) / vp.height });
        }
      }
    }
    if (!searchHits.length) { if (info) info.textContent = t('ed.notFound'); drawItems(); return; }
    searchPos = (searchPos + dir + searchHits.length) % searchHits.length;
    const hit = searchHits[searchPos];
    if (hit.key !== edKey) { edKey = hit.key; state.sel = -1; await renderWork(); }
    const i2 = $('#ed-search-info'); if (i2) i2.textContent = `${searchPos + 1}/${searchHits.length}`;
    drawItems();
    const mark = document.querySelector('.ed-hit.cur');
    if (mark) mark.scrollIntoView({ block: 'center', inline: 'nearest' });
  }

  // ── page tools ──
  const liveEntry = () => state.pages.find((p) => p.key === edKey);
  function rotatePage(entry) {
    // keep items on the page where they were (physically): rotate their positions 90° clockwise
    const W = ptW(), H = ptH(); // before rotation
    state.items.forEach((it) => {
      if (it.page !== entry.key) return;
      const pt = ([x, y]) => [r4(1 - y), r4(x)];
      if (it.type === 'line' || it.type === 'arrow') { [it.x1, it.y1] = pt([it.x1, it.y1]); [it.x2, it.y2] = pt([it.x2, it.y2]); return; }
      if (it.type === 'ink') { it.pts = it.pts.map(pt); return; }
      const rotBox = (b) => {
        const cx = b.x + (b.w || 0) / 2, cy = b.y + (b.h || 0) / 2;
        const w2 = (b.w || 0) * (W / H), h2 = (b.h || 0) * (H / W);
        const [ncx, ncy] = pt([cx, cy]);
        return { x: r4(ncx - w2 / 2), y: r4(ncy - h2 / 2), w: r4(w2), h: r4(h2) };
      };
      if (BOX_TYPES.has(it.type)) Object.assign(it, rotBox(it));
      else { [it.x, it.y] = pt([it.x, it.y]); }
      if (it.bg) it.bg = Object.assign(it.bg, rotBox(it.bg));
      if (it.hide) it.hide = Object.assign(it.hide, rotBox(it.hide));
    });
    entry.rot = (entry.rot + 90) % 360;
    state.sel = -1; record(); renderWork();
  }
  function insertBlank(entry) {
    // a blank page takes the displayed size of the current one
    const blank = { key: nextKey++, src: null, rot: 0, del: false, w: Math.round(ptW() * 100) / 100, h: Math.round(ptH() * 100) / 100 };
    state.pages.splice(state.pages.indexOf(entry) + 1, 0, blank);
    edKey = blank.key; state.sel = -1; record(); renderWork();
  }
  function deletePage(entry) {
    const vis = visPages();
    if (vis.length <= 1) { toast(t('err.allPagesDeleted'), 'error'); return; }
    const i = vis.indexOf(entry);
    entry.del = true;
    edKey = (vis[i + 1] || vis[i - 1]).key;
    state.sel = -1; record(); renderWork();
    toast(t('ed.pageDeleted'));
  }

  // ── images & signatures ──
  function pickImage() {
    const inp = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp' });
    inp.addEventListener('change', () => { if (inp.files[0]) addImage(inp.files[0], 0.3); });
    inp.click();
  }
  async function addImage(blob, wFrac) {
    if (!edCanvas) return;
    let bmp;
    try { bmp = await createImageBitmap(blob); } catch (e) { toast(t('err.wrongType'), 'error'); return; }
    let type = blob.type === 'image/jpeg' ? 'jpg' : 'png';
    let data = blob;
    if (blob.type !== 'image/png' && blob.type !== 'image/jpeg') {
      const c = el('canvas', { width: bmp.width, height: bmp.height });
      c.getContext('2d').drawImage(bmp, 0, 0);
      data = await Engine.canvasToBlob(c, 'image/png'); type = 'png';
    }
    const id = 'img' + (++imgSeq);
    state.images[id] = { bytes: await Engine.blobBytes(data), type, url: URL.createObjectURL(data) };
    const w = wFrac, h = w * (bmp.height / bmp.width) * (edCanvas.width / edCanvas.height);
    addItem({ type: 'image', page: edKey, img: id, x: r4((1 - w) / 2), y: r4(Math.max(0, (1 - h) / 2)), w: r4(w), h: r4(Math.min(h, 1)) });
    setMode('select');
  }

  // Edited lines keep the original line length (like Acrobat): the replacement font is squeezed.
  let measureCtx = null;
  function squeezeOf(it) {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    measureCtx.font = `${it.bold ? 700 : 400} 100px "DejaVu Sans", Verdana, sans-serif`;
    const w = (measureCtx.measureText(it.orig).width / 100) * it.size;
    return w > 0 ? Math.max(0.6, Math.min(1, it.origW / w)) : 1;
  }

  // ── page preview without the original text of edited lines ──
  let cleanSig = '';
  const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  async function refreshCanvas() {
    const entry = liveEntry();
    if (!entry || entry.src == null || !edCanvas) return;
    const list = state.items.filter((it) => it.page === entry.key && it.type === 'text' && it.hide);
    const sig = `${entry.key}|${entry.rot}|${JSON.stringify(list.map((it) => it.hide))}`;
    if (sig === cleanSig) return;
    cleanSig = sig;
    const target = edCanvas;
    let fresh;
    try {
      if (!list.length) fresh = await Engine.renderPage(await ensurePdf(), entry.src + 1, RS, entry.rot);
      else {
        const r = await Engine.ops.renderWithoutText(state.files[0], entry.src, entry.rot, list.map((it) => it.hide), RS);
        fresh = r.canvas;
        list.forEach((it, k) => { it.hideFound = r.found[k]; if (it.autoColor && r.colors[k]) it.color = toHex(r.colors[k]); });
      }
    } catch (e) { return; }
    if (sig !== cleanSig || target !== edCanvas) return;
    target.getContext('2d').drawImage(fresh, 0, 0, target.width, target.height);
    drawItems();
  }

  // ── drawing the overlay ──
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const n = document.createElementNS(SVGNS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); return n; };

  function drawItems(draft) {
    const ov = $('#placer-overlay');
    if (!ov || !edCanvas) return;
    if (ov.querySelector('.editing')) return; // do not disturb inline typing
    const W = ov.clientWidth || 1, H = ov.clientHeight || 1;
    const k = W / ptW(); // css px per pt
    ov.innerHTML = '';
    // form fields that sit on this page
    const entry = liveEntry();
    if (entry && entry.src != null && !entry.rot) {
      (state.values.__form || []).forEach((f, fi) => (f.widgets || []).forEach((w) => {
        if (w.page !== entry.src) return;
        ov.append(fieldWidget(f, fi, w, k));
      }));
    }
    const svg = svgEl('svg', { class: 'ed-svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H });
    ov.append(svg);
    const sel = state.items[state.sel];
    state.items.forEach((it, i) => {
      if (it.page !== edKey) return;
      const pos = (x, y) => `left:${x * 100}%;top:${y * 100}%`;
      const box = (b) => `${pos(b.x, b.y)};width:${b.w * 100}%;height:${b.h * 100}%`;
      const isSel = i === state.sel;
      const cls = 'ed-item ' + it.type + (isSel ? ' sel' : '');
      if (SVG_TYPES.has(it.type)) {
        const g = svgEl('g', { 'data-i': i, class: 'ed-svg-item' + (isSel ? ' sel' : '') });
        const lw = Math.max(1, it.width * k);
        let d;
        if (it.type === 'ink') d = it.pts.map(([x, y], j) => `${j ? 'L' : 'M'}${x * W} ${y * H}`).join(' ');
        else {
          const ax = it.x1 * W, ay = it.y1 * H, bx = it.x2 * W, by = it.y2 * H;
          d = `M${ax} ${ay} L${bx} ${by}`;
          if (it.type === 'arrow') {
            const ang = Math.atan2(by - ay, bx - ax), len = Math.max(8 * k, it.width * 4 * k);
            [Math.PI * 0.85, -Math.PI * 0.85].forEach((dd) => { d += ` M${bx} ${by} L${bx + len * Math.cos(ang + dd)} ${by + len * Math.sin(ang + dd)}`; });
          }
        }
        g.append(svgEl('path', { d, class: 'ed-hitpath', 'stroke-width': lw + 10 }));
        g.append(svgEl('path', { d, stroke: it.color, 'stroke-width': lw, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
        svg.append(g);
        return;
      }
      if (it.type === 'text') {
        if (it.bg) ov.append(el('div', { class: 'ed-bg', style: `${box(it.bg)};background:${it.bg.color || '#fff'}` }));
        if (it.hide && it.hideFound === false) ov.append(el('div', { class: 'ed-bg', style: `${box(it.hide)};background:#fff` }));
        let spacing = it.pitch ? `;letter-spacing:${Math.max(0, (it.pitch - it.size * 0.636) * k)}px` : '';
        if (it.origW && it.orig) spacing += `;transform:scaleX(${squeezeOf(it)});transform-origin:0 0`;
        ov.append(el('div', { class: cls + (it.text ? '' : ' empty') + (it.hide ? ' edited' : ''), 'data-i': i,
          style: `${pos(it.x, it.y)};font-size:${it.size * k}px;color:${it.color};font-weight:${it.bold ? 700 : 400}${spacing}`, text: it.text || t('ed.typeHere') }));
        return;
      }
      if (it.type === 'note') {
        ov.append(el('div', { class: cls, 'data-i': i, title: it.text || '', style: `${pos(it.x, it.y)};background:${it.color}` }, '💬'));
        return;
      }
      let st = box(it);
      if (it.type === 'cover') st += `;background:${it.color}`;
      if (it.type === 'highlight') st += `;background:${it.color}`;
      if (it.type === 'rect' || it.type === 'ellipse') st += `;border:${Math.max(1, it.width * k)}px solid ${it.color};background:${it.fill || 'transparent'}`;
      const d = el('div', { class: cls, 'data-i': i, style: st });
      if (it.type === 'image') d.append(el('img', { src: (state.images[it.img] || {}).url || '', alt: '', draggable: 'false' }));
      if (isSel) d.append(el('span', { class: 'ed-handle', title: t('ed.resize') }));
      ov.append(d);
    });
    // selection frame for drawn shapes
    if (sel && sel.page === edKey && SVG_TYPES.has(sel.type)) {
      const xs = sel.type === 'ink' ? sel.pts.map((q) => q[0]) : [sel.x1, sel.x2];
      const ys = sel.type === 'ink' ? sel.pts.map((q) => q[1]) : [sel.y1, sel.y2];
      const x0 = Math.min(...xs), y0 = Math.min(...ys);
      ov.append(el('div', { class: 'ed-selframe', style: `left:${x0 * 100}%;top:${y0 * 100}%;width:${(Math.max(...xs) - x0) * 100}%;height:${(Math.max(...ys) - y0) * 100}%` }));
    }
    // search hits
    searchHits.forEach((h, j) => {
      if (h.key !== edKey) return;
      ov.append(el('div', { class: 'ed-hit' + (j === searchPos ? ' cur' : ''), style: `left:${h.x * 100}%;top:${h.y * 100}%;width:${h.w * 100}%;height:${h.h * 100}%` }));
    });
    refreshCanvas();
    // draft while dragging
    if (draft) {
      if (draft.kind === 'ink') {
        svg.append(svgEl('path', { d: draft.pts.map(([x, y], j) => `${j ? 'L' : 'M'}${x * W} ${y * H}`).join(' '), stroke: style.stroke, 'stroke-width': Math.max(1, style.width * k), fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      } else if (draft.x1 != null) {
        if (edMode === 'line' || edMode === 'arrow') {
          svg.append(svgEl('path', { d: `M${draft.x0 * W} ${draft.y0 * H} L${draft.x1 * W} ${draft.y1 * H}`, stroke: style.stroke, 'stroke-width': Math.max(1, style.width * k), 'stroke-linecap': 'round' }));
        } else {
          ov.append(el('div', { class: 'ed-draft ' + edMode, style: `left:${Math.min(draft.x0, draft.x1) * 100}%;top:${Math.min(draft.y0, draft.y1) * 100}%;width:${Math.abs(draft.x1 - draft.x0) * 100}%;height:${Math.abs(draft.y1 - draft.y0) * 100}%` }));
        }
      }
    }
  }

  // An on-page input for a form field widget (like Acrobat's "Ausfüllen").
  function fieldWidget(f, fi, w, k) {
    const st = `left:${w.x * 100}%;top:${w.y * 100}%;width:${w.w * 100}%;height:${w.h * 100}%`;
    const fs = Math.max(8, Math.min(w.hPt * 0.62, 16) * k);
    const sync = () => { f.changed = true; const side = $(`#ed-f-${fi}`); if (side) { if (side.type === 'checkbox') side.checked = !!f.value; else side.value = f.value; } };
    let c;
    if (f.type === 'check') {
      c = el('input', { type: 'checkbox', class: 'ed-field', style: st, title: f.name, 'aria-label': f.name });
      c.checked = !!f.value;
      c.addEventListener('change', () => { f.value = c.checked; sync(); });
    } else if (f.type === 'radio') {
      const opt = f.options[w.k];
      c = el('input', { type: 'radio', name: `ed-r-${fi}`, class: 'ed-field', style: st, title: `${f.name}: ${opt}`, 'aria-label': `${f.name}: ${opt}` });
      c.checked = f.value === opt;
      c.addEventListener('change', () => { if (c.checked) { f.value = opt; sync(); } });
    } else if (f.type === 'choice') {
      c = el('select', { class: 'ed-field', style: `${st};font-size:${fs}px`, title: f.name, 'aria-label': f.name }, el('option', { value: '', text: '' }), ...f.options.map((x) => el('option', { value: x, selected: x === f.value, text: x })));
      c.addEventListener('change', () => { f.value = c.value; sync(); });
    } else {
      c = el(f.multiline ? 'textarea' : 'input', { class: 'ed-field', style: `${st};font-size:${fs}px`, title: f.name, 'aria-label': f.name, maxlength: f.max || null, spellcheck: 'false' });
      if (!f.multiline) c.type = 'text';
      c.value = f.value;
      if (f.comb && f.max) {
        const cell = (w.w * (edCanvas ? $('#placer-overlay').clientWidth : 0)) / f.max;
        const cw = fs * 0.6;
        c.classList.add('comb');
        c.style.letterSpacing = Math.max(0, cell - cw) + 'px';
        c.style.paddingLeft = Math.max(0, (cell - cw) / 2) + 'px';
      }
      c.addEventListener('input', () => { f.value = c.value; sync(); });
    }
    c.id = `ed-w-${fi}-${w.k}`;
    return c;
  }

  // ── side panel ──
  function editorPanel() {
    const wrap = el('div', { class: 'ed-panel' });
    const it = state.items[state.sel];
    if (it) {
      const box = el('div', { class: 'ed-props' }, el('h3', { text: t('ed.type.' + it.type) }));
      const redraw = () => drawItems();
      const field = (label, control) => el('div', { class: 'field' }, el('label', { for: control.id, text: label }), control);
      const color = (key, id) => {
        const c = el('input', { id, type: 'color', value: it[key] || '#000000' });
        c.addEventListener('input', () => { it[key] = c.value; if (key === 'color') delete it.autoColor; if (key === 'color' && it.type === 'text' && !it.bg) style.color = c.value; if (key === 'color' && (it.type === 'ink' || SVG_TYPES.has(it.type) || it.type === 'rect' || it.type === 'ellipse')) style.stroke = c.value; redraw(); });
        c.addEventListener('change', record);
        return c;
      };
      const num = (key, id, min, max, step, onSet) => {
        const n = el('input', { id, type: 'number', min, max, step, value: it[key] });
        n.addEventListener('input', () => { const v = Number(n.value); if (!Number.isFinite(v)) return; it[key] = Math.max(min, Math.min(max, v)); if (onSet) onSet(it[key]); redraw(); });
        n.addEventListener('change', record);
        return n;
      };
      if (it.type === 'text' || it.type === 'note') {
        const ta = el('textarea', { id: 'ed-text', rows: it.type === 'note' ? 4 : 2, placeholder: t(it.type === 'note' ? 'ed.notePh' : 'ed.typeHere') });
        ta.value = it.text;
        ta.addEventListener('input', () => { it.text = ta.value; redraw(); });
        ta.addEventListener('change', record);
        box.append(field(t(it.type === 'note' ? 'ed.comment' : 'opt.text'), ta));
      }
      if (it.type === 'text') {
        const bold = el('input', { id: 'ed-bold', type: 'checkbox' });
        bold.checked = !!it.bold;
        bold.addEventListener('change', () => { it.bold = bold.checked; style.bold = bold.checked; redraw(); record(); });
        box.append(el('div', { class: 'ed-row' },
          field(t('opt.fontSize'), num('size', 'ed-size', 4, 144, 0.5, (v) => { style.size = v; })),
          field(t('opt.color'), color('color', 'ed-color')),
          el('label', { class: 'ed-check' }, bold, ' ', t('opt.bold'))));
        if (it.hide) box.append(el('p', { class: 'hint', text: t('ed.editedNote') }));
      } else if (SVG_TYPES.has(it.type) || it.type === 'rect' || it.type === 'ellipse') {
        box.append(el('div', { class: 'ed-row' },
          field(t('opt.color'), color('color', 'ed-color')),
          field(t('ed.lineWidth'), num('width', 'ed-width', 0.5, 20, 0.5, (v) => { style.width = v; }))));
        if (it.type === 'rect' || it.type === 'ellipse') {
          const on = el('input', { id: 'ed-fill-on', type: 'checkbox' });
          on.checked = !!it.fill;
          const fc = el('input', { id: 'ed-fill', type: 'color', value: it.fill || '#ffeb3b' });
          on.addEventListener('change', () => { it.fill = on.checked ? fc.value : ''; redraw(); record(); });
          fc.addEventListener('input', () => { if (on.checked) { it.fill = fc.value; redraw(); } });
          fc.addEventListener('change', record);
          box.append(el('div', { class: 'ed-row' }, el('label', { class: 'ed-check' }, on, ' ', t('ed.fill')), fc));
        }
      } else if (it.type === 'cover' || it.type === 'highlight' || it.type === 'note') {
        box.append(field(t('opt.color'), color('color', 'ed-color')));
        if (it.type === 'cover') box.append(el('p', { class: 'hint', text: t('ed.coverNote') }));
      } else if (it.type === 'redact') {
        box.append(el('p', { class: 'hint', text: t('ed.redactNote') }));
      } else if (it.type === 'image') {
        box.append(el('p', { class: 'hint', text: t('ed.imageNote') }));
      }
      box.append(el('div', { class: 'ed-row' },
        el('button', { type: 'button', class: 'btn btn-ghost', id: 'ed-dup', onclick: duplicateSelected, text: '⧉ ' + t('ed.duplicate') }),
        el('button', { type: 'button', class: 'btn btn-ghost', id: 'ed-delete', onclick: removeSelected, text: '🗑 ' + t('ed.delete') })));
      wrap.append(box);
    } else {
      wrap.append(el('p', { class: 'hint', text: state.items.length ? t('ed.selectHint') : t('ed.startHint') }));
    }
    const changedPages = (state.pages || []).filter((p) => p.del || p.rot || p.src == null).length;
    if (state.items.length || changedPages) wrap.append(el('p', { class: 'hint', text: t('ed.count', { n: state.items.length }) + (changedPages ? ` · ${t('ed.pagesChanged', { n: changedPages })}` : '') }));
    const form = state.values.__form || [];
    if (form.length) {
      const list = el('div', { class: 'ed-form' });
      form.forEach((f, i) => {
        const id = `ed-f-${i}`;
        const onPage = () => (f.widgets || []).forEach((w) => {
          const n = document.getElementById(`ed-w-${i}-${w.k}`);
          if (!n) return;
          if (f.type === 'check') n.checked = !!f.value; else if (f.type === 'radio') n.checked = f.value === f.options[w.k]; else n.value = f.value;
        });
        let c;
        if (f.type === 'check') {
          c = el('input', { id, type: 'checkbox' }); c.checked = !!f.value;
          c.addEventListener('change', () => { f.value = c.checked; f.changed = true; onPage(); });
          list.append(el('label', { class: 'ed-check', for: id }, c, ' ', f.name));
          return;
        }
        if (f.type === 'choice' || f.type === 'radio') {
          c = el('select', { id }, el('option', { value: '', text: '–' }), ...f.options.map((x) => el('option', { value: x, selected: x === f.value, text: x })));
          c.addEventListener('change', () => { f.value = c.value; f.changed = true; onPage(); });
        } else {
          c = f.multiline ? el('textarea', { id, rows: 3 }) : el('input', { id, type: 'text', maxlength: f.max || null });
          c.value = f.value;
          c.addEventListener('input', () => { f.value = c.value; f.changed = true; onPage(); });
        }
        list.append(el('div', { class: 'field' }, el('label', { for: id, text: f.name }), c));
      });
      wrap.append(el('details', { class: 'ed-form-box' }, el('summary', { text: t('ed.formFields', { n: form.length }) }), list));
    }
    return wrap;
  }

  document.addEventListener('keydown', (e) => {
    if (!tool.editor || !edCanvas) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !typing && e.key.toLowerCase() === 'z') { e.preventDefault(); stepHistory(e.shiftKey ? 1 : -1); return; }
    if (mod && !typing && e.key.toLowerCase() === 'y') { e.preventDefault(); stepHistory(1); return; }
    if (typing || state.sel < 0) return;
    if (['Delete', 'Backspace'].includes(e.key)) { e.preventDefault(); removeSelected(); return; }
    const step = e.shiftKey ? 0.01 : 0.002;
    const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) { e.preventDefault(); state.items[state.sel] = shifted(state.items[state.sel], mv[0], mv[1]); drawItems(); record(); }
    if (e.key === 'Escape') { state.sel = -1; drawItems(); renderOptions(); }
  });
  window.addEventListener('resize', () => { if (tool.editor) layoutPage(); });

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

  function openSignaturePad(onUse) {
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
      if (typeof onUse === 'function') { dlg.close(); onUse(blob); return; }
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
    if (tool.editor) {
      opts.__items = JSON.parse(JSON.stringify(state.items));
      opts.__pages = (state.pages || []).map((p) => ({ ...p }));
      opts.__images = {};
      for (const [id, im] of Object.entries(state.images || {})) opts.__images[id] = { bytes: im.bytes, type: im.type };
    }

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
