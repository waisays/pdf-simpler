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
  if (!$('#tool-icon').firstElementChild) $('#tool-icon').innerHTML = Icons.tool(tool.id, 34, 1.7);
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
    items: [],       // editor: [{type:'text'|'cover', page, x, y, w, h, text, size, color, bold}]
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
    if (tool.prefill && Engine.ops[tool.prefill]) Object.assign(state.values, await Engine.ops[tool.prefill](state.files[0]));
    await renderWork();
  }

  // ── Work area ──
  async function renderWork() {
    show('work');
    const main = $('#work-main');
    main.innerHTML = '';
    if (tool.pageGrid) await renderPageGrid(main);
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

  // ── Editor (text, date, tick / cross, cover-up, form fields) ──
  let edMode = 'text';
  const ED_MODES = [['text', 'T'], ['date', '📅'], ['check', '✓'], ['cross', '✗'], ['cover', '▭']];
  const today = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const ptSize = () => ({ w: placerCanvas.width / 1.5, h: placerCanvas.height / 1.5 });

  async function renderEditor(main) {
    let pdf;
    try { pdf = await ensurePdf(); } catch (e) { return fail(e); }
    const n = pdf.numPages;
    placerPage = Math.min(placerPage, n - 1);
    const go = (d) => { placerPage += d; state.sel = -1; renderWork(); };
    const toolbar = el('div', { class: 'ed-toolbar', role: 'toolbar', 'aria-label': t('ed.tools') },
      ...ED_MODES.map(([m, ic]) => el('button', { type: 'button', class: 'ed-tool' + (edMode === m ? ' active' : ''), 'data-mode': m, 'aria-pressed': String(edMode === m),
        onclick: () => { edMode = m; main.querySelectorAll('.ed-tool').forEach((b) => { const on = b.dataset.mode === m; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); }); hint.textContent = t('ed.hint.' + m); } },
      el('span', { class: 'ed-ic', 'aria-hidden': 'true', text: ic }), el('span', { text: t('ed.' + m) }))));
    const hint = el('p', { class: 'hint ed-hint', text: t('ed.hint.' + edMode) });
    const nav = el('div', { class: 'placer-nav' },
      el('button', { class: 'icon-btn', disabled: placerPage === 0, 'aria-label': t('ui.prevPage'), onclick: () => go(-1) }, '◀'),
      el('span', { text: t('ui.pageOf', { n: placerPage + 1, total: n }) }),
      el('button', { class: 'icon-btn', disabled: placerPage >= n - 1, 'aria-label': t('ui.nextPage'), onclick: () => go(1) }, '▶'));
    const stage = el('div', { class: 'placer-stage ed-stage' }, el('div', { class: 'spinner' }));
    main.append(toolbar, hint, nav, stage);
    const canvas = await Engine.renderPage(pdf, placerPage + 1, 1.5);
    canvas.className = 'placer-canvas';
    placerCanvas = canvas;
    const overlay = el('div', { class: 'placer-overlay', id: 'placer-overlay' });
    stage.replaceChildren(canvas, overlay);

    const frac = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
    };
    let drag = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const p = frac(e);
      const hit = e.target.closest('.ed-item');
      stage.setPointerCapture(e.pointerId);
      if (hit) {
        const i = Number(hit.dataset.i);
        const it = state.items[i];
        state.sel = i;
        drag = { kind: 'move', i, dx: p.x - it.x, dy: p.y - it.y, moved: false };
        drawItems(); renderOptions();
        return;
      }
      if (edMode === 'cover') { drag = { kind: 'cover', x0: p.x, y0: p.y }; return; }
      const sz = ptSize();
      const mark = edMode === 'check' || edMode === 'cross';
      const size = mark ? 16 : 12;
      const it = { type: 'text', page: placerPage, x: p.x, y: p.y, size, color: mark ? '#0a7d2c' : '#111111', bold: false,
        text: edMode === 'date' ? today() : edMode === 'check' ? '✓' : edMode === 'cross' ? '✗' : '' };
      if (edMode === 'cross') it.color = '#c00000';
      if (mark) { it.x = Math.max(0, p.x - (0.32 * size) / sz.w); it.y = Math.max(0, p.y - (0.6 * size) / sz.h); }
      else it.y = Math.max(0, p.y - (0.6 * size) / sz.h);
      state.items.push(it);
      state.sel = state.items.length - 1;
      drawItems(); renderOptions();
      if (edMode === 'text') { const ta = $('#ed-text'); if (ta) ta.focus(); }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = frac(e);
      if (drag.kind === 'move') {
        const it = state.items[drag.i];
        it.x = Math.max(0, Math.min(1 - (it.w || 0), p.x - drag.dx));
        it.y = Math.max(0, Math.min(1 - (it.h || 0), p.y - drag.dy));
        drag.moved = true;
        drawItems();
      } else {
        drag.x1 = p.x; drag.y1 = p.y;
        drawItems(drag);
      }
    });
    const end = () => {
      if (drag && drag.kind === 'cover' && drag.x1 != null) {
        const x = Math.min(drag.x0, drag.x1), y = Math.min(drag.y0, drag.y1), w = Math.abs(drag.x1 - drag.x0), h = Math.abs(drag.y1 - drag.y0);
        if (w > 0.004 && h > 0.003) {
          state.items.push({ type: 'cover', page: placerPage, x, y, w, h, color: '#ffffff' });
          state.sel = state.items.length - 1;
          renderOptions();
        }
      }
      drag = null;
      drawItems();
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    drawItems();
  }

  function drawItems(draft) {
    const ov = $('#placer-overlay');
    if (!ov || !placerCanvas) return;
    ov.innerHTML = '';
    const W = placerCanvas.getBoundingClientRect().width || placerCanvas.width;
    const ptToPx = W / (placerCanvas.width / 1.5);
    state.items.forEach((it, i) => {
      if (it.page !== placerPage) return;
      const style = `left:${it.x * 100}%;top:${it.y * 100}%`;
      const cls = 'ed-item' + (i === state.sel ? ' sel' : '');
      if (it.type === 'cover') {
        ov.append(el('div', { class: cls + ' cover', 'data-i': i, style: `${style};width:${it.w * 100}%;height:${it.h * 100}%;background:${it.color}` }));
      } else {
        ov.append(el('div', { class: cls + ' txt' + (it.text ? '' : ' empty'), 'data-i': i,
          style: `${style};font-size:${it.size * ptToPx}px;color:${it.color};font-weight:${it.bold ? 700 : 400}`, text: it.text || t('ed.typeHere') }));
      }
    });
    if (draft && draft.x1 != null) {
      ov.append(el('div', { class: 'ed-item cover draft', style: `left:${Math.min(draft.x0, draft.x1) * 100}%;top:${Math.min(draft.y0, draft.y1) * 100}%;width:${Math.abs(draft.x1 - draft.x0) * 100}%;height:${Math.abs(draft.y1 - draft.y0) * 100}%` }));
    }
  }

  function editorPanel() {
    const wrap = el('div', { class: 'ed-panel' });
    const it = state.items[state.sel];
    if (it) {
      const del = () => { state.items.splice(state.sel, 1); state.sel = -1; drawItems(); renderOptions(); };
      const box = el('div', { class: 'ed-props' }, el('h3', { text: t(it.type === 'cover' ? 'ed.coverBox' : 'ed.selected') }));
      if (it.type !== 'cover') {
        const ta = el('textarea', { id: 'ed-text', rows: 2, placeholder: t('ed.typeHere') });
        ta.value = it.text;
        ta.addEventListener('input', () => { it.text = ta.value; drawItems(); });
        const size = el('input', { id: 'ed-size', type: 'number', min: 4, max: 144, value: it.size });
        size.addEventListener('input', () => { it.size = Math.max(4, Math.min(144, Number(size.value) || 12)); drawItems(); });
        const bold = el('input', { id: 'ed-bold', type: 'checkbox' });
        bold.checked = !!it.bold;
        bold.addEventListener('change', () => { it.bold = bold.checked; drawItems(); });
        box.append(el('div', { class: 'field' }, el('label', { for: 'ed-text', text: t('opt.text') }), ta),
          el('div', { class: 'ed-row' },
            el('div', { class: 'field' }, el('label', { for: 'ed-size', text: t('opt.fontSize') }), size),
            el('div', { class: 'field' }, el('label', { for: 'ed-color', text: t('opt.color') }), colorInput(it)),
            el('label', { class: 'ed-check' }, bold, ' ', t('opt.bold'))));
      } else {
        box.append(el('div', { class: 'field' }, el('label', { for: 'ed-color', text: t('opt.color') }), colorInput(it)),
          el('p', { class: 'hint', text: t('ed.coverNote') }));
      }
      box.append(el('button', { type: 'button', class: 'btn btn-ghost', id: 'ed-delete', onclick: del, text: '🗑 ' + t('ed.delete') }));
      wrap.append(box);
    } else {
      wrap.append(el('p', { class: 'hint', text: state.items.length ? t('ed.selectHint') : t('ed.startHint') }));
    }
    if (state.items.length) wrap.append(el('p', { class: 'hint', text: t('ed.count', { n: state.items.length }) }));
    const form = state.values.__form || [];
    if (form.length) {
      const list = el('div', { class: 'ed-form' });
      form.forEach((f, i) => {
        const id = `ed-f-${i}`;
        let c;
        if (f.type === 'check') {
          c = el('input', { id, type: 'checkbox' }); c.checked = !!f.value;
          c.addEventListener('change', () => { f.value = c.checked; f.changed = true; });
          list.append(el('label', { class: 'ed-check', for: id }, c, ' ', f.name));
          return;
        }
        if (f.type === 'choice') {
          c = el('select', { id }, el('option', { value: '', text: '–' }), ...f.options.map((x) => el('option', { value: x, selected: x === f.value, text: x })));
          c.addEventListener('change', () => { f.value = c.value; f.changed = true; });
        } else {
          c = f.multiline ? el('textarea', { id, rows: 3 }) : el('input', { id, type: 'text' });
          c.value = f.value;
          c.addEventListener('input', () => { f.value = c.value; f.changed = true; });
        }
        list.append(el('div', { class: 'field' }, el('label', { for: id, text: f.name }), c));
      });
      wrap.append(el('details', { class: 'ed-form-box', open: true }, el('summary', { text: t('ed.formFields', { n: form.length }) }), list));
    }
    return wrap;
  }
  function colorInput(it) {
    const c = el('input', { id: 'ed-color', type: 'color', value: it.color });
    c.addEventListener('input', () => { it.color = c.value; drawItems(); });
    return c;
  }
  document.addEventListener('keydown', (e) => {
    if (!tool.editor || state.sel < 0 || !['Delete', 'Backspace'].includes(e.key)) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    e.preventDefault();
    state.items.splice(state.sel, 1); state.sel = -1; drawItems(); renderOptions();
  });
  window.addEventListener('resize', () => { if (tool.editor) drawItems(); });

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

  // ── Processing ──
  async function process() {
    if (!state.files.length && !tool.optionalFile) { show('upload'); return; }
    // Free plan: one task is booked per run. The server answers 402 once the quota is used up.
    const btn = $('#process-btn');
    if (btn) btn.disabled = true;
    const quota = await Api.consume(tool.id);
    if (btn) btn.disabled = false;
    if (quota.signup) { signupModal(() => process()); return; }
    if (!quota.allowed) { paywall(quota.status); return; }
    if (quota.status) showQuota(quota.status);
    const opts = Object.assign({}, state.values);
    if (tool.pageGrid === 'organize') opts.__pages = state.grid;
    if (tool.pageGrid === 'select') opts.__selected = [...(state.grid || [])];
    if (tool.placer) { opts.__place = state.place; opts.__signature = state.signature; }
    if (tool.editor) opts.__items = state.items.map((it) => ({ ...it }));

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

  Api.usage().then((r) => { if (r.ok) showQuota(r.data); });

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
  if (handed.length) await addFiles(handed);
  else if (tool.optionalFile) { await window.EngineReady; await renderWork(); }
  else show('upload');
});
