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

  const LOGO = '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><clipPath id="ps-logo-clip"><rect width="32" height="32" rx="8"/></clipPath><g clip-path="url(#ps-logo-clip)"><rect width="32" height="32" fill="#dd0000"/><rect y="26" width="32" height="6" fill="#000"/><rect y="29" width="32" height="3" fill="#ffcc00"/></g><path d="M10 6h9l5 5v13H10z" fill="#fff"/><path d="M19 6v5h5" fill="#ffcc00"/><path d="M13 16h8M13 19.5h8M13 13h4" stroke="#000" stroke-width="1.8" stroke-linecap="round"/></svg>';

  /** Small icon element for a tool id or an icon name. */
  const icon = (name, size = 20) => el('span', { class: 'ic-wrap', 'aria-hidden': 'true', html: window.Tools && Tools.byId(name) ? Icons.tool(name, size) : Icons.svg(name, size) });
  /** Pill link to a tool, with its icon. */
  const toolChip = (x, tag = 'a', attrs = {}) => el(tag, { class: 'chip', href: tag === 'a' ? link(Tools.url(x.id)) : null, style: `--c:${x.color}`, ...attrs },
    icon(x.id, 18), el('span', { text: t(`tool.${x.id}.name`) }));

  /** Desktop "Alle Werkzeuge ▾" dropdown listing every tool by category. */
  function megaMenu() {
    const wrap = el('div', { class: 'mega' });
    const btn = el('button', { class: 'mega-btn', type: 'button', 'aria-expanded': 'false', 'aria-haspopup': 'true' },
      el('span', { text: t('nav.tools') }), icon('chevron', 16));
    const grid = el('div', { class: 'container mega-grid' },
      ...Tools.CATEGORIES.map((c) => el('div', { class: 'mega-col' }, el('p', { class: 'col-h', text: t(`cat.${c}`) }),
        ...Tools.TOOLS.filter((x) => x.cat === c).map((x) => el('a', { href: link(Tools.url(x.id)), style: `--c:${x.color}` },
          el('span', { class: 'mega-ic', html: Icons.tool(x.id, 18) }), el('span', { text: t(`tool.${x.id}.name`) }))))));
    const panel = el('div', { class: 'mega-panel', role: 'menu' }, grid);
    const set = (open) => { wrap.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); set(!wrap.classList.contains('open')); });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
    wrap.append(btn, panel);
    return wrap;
  }

  function renderHeader() {
    const h = $('#site-header');
    if (!h) return;
    h.innerHTML = '';
    const nav = el('nav', { class: 'nav-links', 'aria-label': 'main' },
      megaMenu(),
      el('a', { class: 'nav-tools-m', href: link('/#tools'), text: t('nav.tools') }),
      el('a', { href: link(Tools.url('merge-pdf')), text: t('tool.merge-pdf.name') }),
      el('a', { class: 'nav-opt', href: link(Tools.url('compress-pdf')), text: t('tool.compress-pdf.name') }),
      el('a', { href: '/formulare', text: t('nav.forms') }),
      el('a', { href: link('/pricing.html'), text: t('nav.pricing') }),
      el('button', { class: 'nav-theme', type: 'button', text: t('nav.theme') }));
    nav.lastChild.addEventListener('click', toggleTheme);
    const theme = el('button', { class: 'icon-btn', id: 'theme-toggle', 'aria-label': t('nav.theme'), title: t('nav.theme') }, document.body.dataset.theme === 'dark' ? '☀️' : '🌙');
    theme.addEventListener('click', toggleTheme);
    const burger = el('button', { class: 'icon-btn burger', 'aria-label': t('nav.menu') }, '☰');
    burger.addEventListener('click', () => h.classList.toggle('open'));
    h.append(el('div', { class: 'container nav' },
      el('a', { class: 'logo', href: link('/'), html: `${LOGO}<span>PDF<b>Simpler</b></span>` }),
      nav,
      el('div', { class: 'nav-right' }, I18N.switcher(), theme, el('span', { class: 'user-slot', id: 'user-slot' }), burger)));
    renderUserSlot();
  }

  /** Login/Register buttons or the account chip – filled once /api/auth/me answers. */
  async function renderUserSlot() {
    const slot = $('#user-slot');
    if (!slot || !window.Api) return;
    const { user, backend } = await Api.me();
    slot.innerHTML = '';
    if (!backend) return;
    if (user) {
      const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
      slot.append(el('a', { class: 'user-chip', href: link('/account.html'), title: user.email },
        el('span', { class: 'avatar', text: initial }),
        el('span', { class: 'user-chip-label', text: t('nav.account') }),
        user.plan === 'pro' ? el('span', { class: 'pro-badge', text: 'PRO' }) : null));
    } else {
      slot.append(el('a', { class: 'btn btn-ghost sm nav-login', href: link('/login.html'), text: t('nav.login') }),
        el('a', { class: 'btn btn-primary sm nav-register', href: link('/register.html'), text: t('nav.register') }));
    }
  }

  function renderFooter() {
    const f = $('#site-footer');
    if (!f) return;
    const col = (title, items) => el('div', { class: 'footer-col' }, el('p', { class: 'col-h', text: title }),
      ...items.map((id) => el('a', { href: link(Tools.url(id)), text: t(`tool.${id}.name`) })));
    f.innerHTML = '';
    f.append(el('div', { class: 'container footer-grid' },
      el('div', { class: 'footer-col about' },
        el('a', { class: 'logo', href: link('/'), html: `${LOGO}<span>PDF<b>Simpler</b></span>` }),
        el('p', { text: t('footer.about') }),
        el('p', { class: 'badge-line' }, icon('shield', 18), el('span', { text: t('footer.local') })),
        el('p', { class: 'col-h footer-apps-h', text: t('footer.apps') }),
        el('a', { href: 'https://rechnung.pdfsimpler.com/', text: t('footer.appInvoice') }),
        el('a', { href: 'https://lebenslauf.pdfsimpler.com/', text: t('footer.appCv') })),
      col(t('cat.organize'), ['merge-pdf', 'split-pdf', 'organize-pdf', 'rotate-pdf']),
      col(t('cat.convert_from'), ['pdf-to-word', 'pdf-to-jpg', 'pdf-to-png', 'pdf-to-text']),
      col(t('cat.convert_to'), ['word-to-pdf', 'jpg-to-pdf', 'text-to-pdf', 'ocr-pdf']),
      el('div', { class: 'footer-col' }, el('p', { class: 'col-h', text: t('footer.legal') }),
        el('a', { href: link('/ueber-uns'), text: t('footer.aboutUs') }),
        el('a', { href: link('/kontakt'), text: t('footer.contact') }),
        el('a', { href: link('/impressum.html'), text: t('footer.imprint') }),
        el('a', { href: link('/datenschutz.html'), text: t('footer.privacy') }),
        el('a', { href: link('/agb.html'), text: t('footer.terms') }),
        el('a', { href: link('/widerruf.html'), text: t('footer.withdrawal') }),
        el('a', { class: 'footer-cancel', href: link('/kuendigen.html'), text: t('footer.cancel') }),
        el('a', { href: link('/pricing.html'), text: t('nav.pricing') }),
        el('a', { href: '/ratgeber', text: t('footer.guides') }),
        el('a', { href: '/formulare', text: t('footer.forms') }),
        el('div', { class: 'footer-lang' }, I18N.switcher()))),
      el('div', { class: 'container footer-bottom' }, `© ${new Date().getFullYear()} PDF Simpler · ${t('footer.freeTier')}`));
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
  window.App = { $, el, formatBytes, link, toast, LOGO, renderUserSlot, icon, toolChip };
  App.ready = I18N.ready.then(() => {
    renderHeader();
    renderFooter();
    I18N.apply();
    Icons.fill();
    // FAQ accordions (home, tool pages, pricing)
    document.querySelectorAll('.faq-item button').forEach((b) => b.addEventListener('click', () => {
      const open = b.parentElement.classList.toggle('open');
      b.setAttribute('aria-expanded', open);
    }));
    document.querySelectorAll('a[data-keep-lang]').forEach((a) => a.setAttribute('href', link(a.getAttribute('href'))));
    document.body.classList.add('ready');
  });
})();
