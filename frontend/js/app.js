/* PDF Simpler – shared layout: header, footer, theme, helpers. */
(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const el = (tag, attrs, ...children) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    children.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
    return e;
  };

  function formatBytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
  }

  /** Keeps ?lang= on internal links so shared URLs stay in the chosen language. */
  function link(href) {
    const lang = I18N.lang;
    if (lang === 'de') return href;
    return href + (href.includes('?') ? '&' : '?') + 'lang=' + lang;
  }

  const LOGO = '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--brand)"/><path d="M10 7h9l5 5v13H10z" fill="#fff"/><path d="M19 7v5h5" fill="#fecaca"/><path d="M13 17h8M13 20.5h8M13 14h4" stroke="var(--brand)" stroke-width="1.8" stroke-linecap="round"/></svg>';

  function renderHeader() {
    const h = $('#site-header');
    if (!h) return;
    h.innerHTML = '';
    const nav = el('nav', { class: 'nav-links', 'aria-label': 'main' },
      el('a', { href: link('/#tools') , text: t('nav.tools') }),
      el('a', { href: link('/tool.html?t=merge-pdf'), text: t('tool.merge-pdf.name') }),
      el('a', { href: link('/tool.html?t=compress-pdf'), text: t('tool.compress-pdf.name') }),
      el('a', { href: link('/tool.html?t=pdf-to-word'), text: t('tool.pdf-to-word.name') }),
      el('a', { href: link('/#faq'), text: t('nav.faq') }));
    const theme = el('button', { class: 'icon-btn', id: 'theme-toggle', 'aria-label': t('nav.theme'), title: t('nav.theme') }, document.body.dataset.theme === 'dark' ? '☀️' : '🌙');
    theme.addEventListener('click', toggleTheme);
    const burger = el('button', { class: 'icon-btn burger', 'aria-label': t('nav.menu') }, '☰');
    burger.addEventListener('click', () => h.classList.toggle('open'));
    h.append(el('div', { class: 'container nav' },
      el('a', { class: 'logo', href: link('/'), html: `${LOGO}<span>PDF<b>Simpler</b></span>` }),
      nav,
      el('div', { class: 'nav-right' }, I18N.switcher(), theme, burger)));
  }

  function renderFooter() {
    const f = $('#site-footer');
    if (!f) return;
    const col = (title, items) => el('div', { class: 'footer-col' }, el('h4', { text: title }),
      ...items.map((id) => el('a', { href: link(`/tool.html?t=${id}`), text: t(`tool.${id}.name`) })));
    f.innerHTML = '';
    f.append(el('div', { class: 'container footer-grid' },
      el('div', { class: 'footer-col about' },
        el('a', { class: 'logo', href: link('/'), html: `${LOGO}<span>PDF<b>Simpler</b></span>` }),
        el('p', { text: t('footer.about') }),
        el('p', { class: 'badge-line', text: '🔒 ' + t('footer.local') })),
      col(t('cat.organize'), ['merge-pdf', 'split-pdf', 'organize-pdf', 'rotate-pdf']),
      col(t('cat.convert_from'), ['pdf-to-word', 'pdf-to-jpg', 'pdf-to-png', 'pdf-to-text']),
      col(t('cat.convert_to'), ['word-to-pdf', 'jpg-to-pdf', 'text-to-pdf', 'ocr-pdf']),
      el('div', { class: 'footer-col' }, el('h4', { text: t('footer.legal') }),
        el('a', { href: link('/impressum.html'), text: t('footer.imprint') }),
        el('a', { href: link('/datenschutz.html'), text: t('footer.privacy') }),
        el('div', { class: 'footer-lang' }, I18N.switcher()))),
      el('div', { class: 'container footer-bottom' }, `© ${new Date().getFullYear()} PDF Simpler · ${t('footer.free')}`));
  }

  function toggleTheme() {
    const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = next;
    localStorage.setItem('theme', next);
    const b = $('#theme-toggle');
    if (b) b.textContent = next === 'dark' ? '☀️' : '🌙';
  }

  function initTheme() {
    const saved = localStorage.getItem('theme');
    const dark = saved ? saved === 'dark' : window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    document.body.dataset.theme = dark ? 'dark' : 'light';
  }

  function toast(msg, kind) {
    let box = $('#toasts');
    if (!box) { box = el('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
    const n = el('div', { class: `toast ${kind || ''}`, text: msg });
    box.append(n);
    setTimeout(() => n.classList.add('hide'), 4200);
    setTimeout(() => n.remove(), 4800);
  }

  initTheme();
  window.App = { $, el, formatBytes, link, toast, LOGO };
  App.ready = I18N.ready.then(() => {
    renderHeader();
    renderFooter();
    I18N.apply();
    document.querySelectorAll('a[data-keep-lang]').forEach((a) => a.setAttribute('href', link(a.getAttribute('href'))));
    document.body.classList.add('ready');
  });
})();
