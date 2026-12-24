/* PDF Simpler – home page: searchable tool grid with category tabs. */
App.ready.then(() => {
  const { $, el, link } = App;
  const grid = $('#tool-grid');
  const tabs = $('#tabs');
  const search = $('#tool-search');
  let cat = 'all';

  function card(tool) {
    return el('a', { class: 'tool-card', href: link(Tools.url(tool.id)), 'data-cat': tool.cat, style: `--c:${tool.color}` },
      el('span', { class: 'tool-icon', 'aria-hidden': 'true', html: Icons.tool(tool.id, 30) }),
      el('span', { class: 'tool-text' },
        el('strong', { text: t(`tool.${tool.id}.name`) }),
        el('small', { text: t(`tool.${tool.id}.desc`) })),
      tool.popular ? el('span', { class: 'pill', text: t('home.popular') }) : null);
  }

  function render() {
    const q = (search.value || '').trim().toLowerCase();
    grid.innerHTML = '';
    const list = Tools.TOOLS.filter((x) => (cat === 'all' || x.cat === cat) &&
      (!q || `${t(`tool.${x.id}.name`)} ${t(`tool.${x.id}.desc`)} ${x.id}`.toLowerCase().includes(q)));
    if (!list.length) grid.append(el('p', { class: 'empty', text: t('home.noResults') }));
    list.forEach((x) => grid.append(card(x)));
  }

  ['all', ...Tools.CATEGORIES].forEach((c) => {
    const b = el('button', { class: `tab${c === 'all' ? ' active' : ''}`, role: 'tab', text: t(`cat.${c}`) });
    b.addEventListener('click', () => {
      cat = c;
      tabs.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
      render();
    });
    tabs.append(b);
  });
  search.addEventListener('input', render);
  // The search box is also a declarative WebMCP tool (form toolname): filter in place instead of reloading.
  const form = $('#tool-search-form');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    render();
    grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const n = grid.querySelectorAll('.tool-card').length;
    if (e.respondWith) e.respondWith(Promise.resolve(`${n} tool(s) match "${search.value}". They are listed on the page.`));
  });
  const q0 = new URLSearchParams(location.search).get('q');
  if (q0) search.value = q0;
  render();

  // Hero dropzone: pick a file, then suggest matching tools.
  const drop = $('#hero-drop');
  const input = $('#hero-file');
  const suggest = $('#hero-suggest');
  const showSuggestions = (files) => {
    if (!files.length) return;
    const f = files[0];
    const pdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
    const img = /^image\//.test(f.type);
    const docx = /\.docx$/i.test(f.name);
    const ids = pdf ? ['compress-pdf', 'merge-pdf', 'split-pdf', 'pdf-to-word', 'sign-pdf', 'pdf-to-jpg', 'organize-pdf', 'ocr-pdf']
      : img ? ['jpg-to-pdf', 'compress-image', 'convert-image', 'resize-image', 'image-to-text']
        : docx ? ['word-to-pdf'] : ['text-to-pdf'];
    suggest.innerHTML = '';
    suggest.append(el('p', { class: 'suggest-title', text: t('home.whatToDo', { name: f.name }) }));
    const row = el('div', { class: 'suggest-row' });
    ids.forEach((id) => {
      const tool = Tools.byId(id);
      const b = App.toolChip(tool, 'button');
      b.addEventListener('click', () => FileHandoff.go(id, files));
      row.append(b);
    });
    suggest.append(row);
    suggest.hidden = false;
    suggest.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => showSuggestions([...input.files]));
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => showSuggestions([...e.dataTransfer.files]));

  // Stats band + closing call-to-action
  const st = $('#stat-tools');
  if (st) st.textContent = Tools.TOOLS.length;
  const cta = $('#cta-start');
  if (cta) cta.addEventListener('click', () => { drop.scrollIntoView({ behavior: 'smooth', block: 'center' }); input.click(); });
});
