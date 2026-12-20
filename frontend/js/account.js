/* PDF Simpler – login, registration, password reset, account, pricing and admin pages. */
App.ready.then(async () => {
  const { $, el, link, toast } = App;
  const page = document.body.dataset.page;
  const params = new URLSearchParams(location.search);

  const money = (cents, currency) => new Intl.NumberFormat(I18N.lang, { style: 'currency', currency: (currency || 'eur').toUpperCase() }).format(cents / 100);
  const dateTime = (iso) => (iso ? new Date(iso).toLocaleString(I18N.lang, { dateStyle: 'medium', timeStyle: 'short' }) : '–');
  const date = (iso) => (iso ? new Date(iso).toLocaleDateString(I18N.lang, { dateStyle: 'medium' }) : '–');
  /** Only same-site paths are accepted as redirect targets. */
  const safeNext = (fallback) => {
    const n = params.get('next');
    // Only same-site paths: "/x" but not "//host" or "/\\host" (browsers treat \ like /).
    return n && /^\/(?![\/\\])[^\s\\]*$/.test(n) ? n : fallback;
  };

  function formMsg(form, text, kind) {
    const box = form.querySelector('.form-msg');
    box.className = `form-msg${text ? ` alert ${kind || 'error'}` : ''}`;
    box.textContent = text || '';
  }

  /** Wires a form to an API call: disables the button while busy and shows API errors. */
  function bindForm(handler) {
    const form = $('#auth-form');
    if (!form) return;
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      formMsg(form, '');
      btn.disabled = true;
      try { await handler(form, new FormData(form)); } finally { btn.disabled = false; }
    });
  }

  async function requireBackend(root) {
    const { user, backend } = await Api.me();
    if (!backend && root) {
      root.innerHTML = '';
      root.append(el('p', { class: 'alert info', text: t('apiErr.backend_disabled') }));
    }
    return { user, backend };
  }

  // ── Login ──
  if (page === 'login') {
    const { user } = await Api.me();
    if (user) { location.replace(link(safeNext('/account.html'))); return; }
    bindForm(async (form, fd) => {
      const r = await Api.post('/api/auth/login', { email: fd.get('email'), password: fd.get('password') });
      if (!r.ok) return formMsg(form, Api.errorText(r));
      location.href = link(safeNext('/account.html'));
    });
  }

  // ── Register ──
  if (page === 'register') {
    const { user } = await Api.me();
    if (user) { location.replace(link(safeNext('/account.html'))); return; }
    bindForm(async (form, fd) => {
      if (!form.acceptTerms.checked) return formMsg(form, t('apiErr.terms_required'));
      if (String(fd.get('password') || '').length < 8) return formMsg(form, t('apiErr.weak_password'));
      const r = await Api.post('/api/auth/register', {
        name: fd.get('name'),
        email: fd.get('email'),
        password: fd.get('password'),
        acceptTerms: true,
        marketingOptIn: form.marketingOptIn.checked,
        lang: I18N.lang,
      });
      if (!r.ok) return formMsg(form, Api.errorText(r));
      location.href = link(safeNext('/account.html?welcome=1'));
    });
  }

  // ── Forgot password ──
  if (page === 'forgot') {
    bindForm(async (form, fd) => {
      const r = await Api.post('/api/auth/forgot', { email: fd.get('email') });
      if (!r.ok) return formMsg(form, Api.errorText(r));
      formMsg(form, r.data && r.data.mail === false ? t('auth.forgotNoMail') : t('auth.forgotSent'), 'info');
      form.reset();
    });
  }

  // ── Reset password ──
  if (page === 'reset') {
    const token = params.get('token') || '';
    if (!token) formMsg($('#auth-form'), t('apiErr.invalid_token'));
    bindForm(async (form, fd) => {
      const r = await Api.post('/api/auth/reset', { token, password: fd.get('password') });
      if (!r.ok) return formMsg(form, Api.errorText(r));
      toast(t('auth.resetDone'), 'ok');
      location.href = link('/account.html');
    });
  }

  // ── Pricing ──
  if (page === 'pricing') {
    let interval = 'month';
    const r = await Api.get('/api/billing/plans');
    const plans = r.ok ? r.data : { currency: 'eur', monthly: 599, yearly: 4799, freeLimit: 20, windowHours: 24, paymentsEnabled: false };
    $('#free-limit').textContent = t('pricing.feat.freeLimit', { n: plans.freeLimit, h: plans.windowHours });
    $('#free-desc').textContent = t('pricing.freeDesc');
    const save = Math.round((1 - plans.yearly / (plans.monthly * 12)) * 100);
    $('#year-save').textContent = save > 0 ? `−${save}%` : '';
    const draw = () => {
      document.querySelectorAll('.interval-toggle .seg').forEach((b) => b.classList.toggle('active', b.dataset.interval === interval));
      if (interval === 'month') {
        $('#pro-price').textContent = money(plans.monthly, plans.currency);
        $('#pro-per').textContent = t('pricing.perMonth');
        $('#pro-sub').textContent = t('pricing.billedMonthly');
      } else {
        $('#pro-price').textContent = money(Math.round(plans.yearly / 12), plans.currency);
        $('#pro-per').textContent = t('pricing.perMonth');
        $('#pro-sub').textContent = t('pricing.billedYearly', { p: money(plans.yearly, plans.currency) });
      }
    };
    document.querySelectorAll('.interval-toggle .seg').forEach((b) => b.addEventListener('click', () => { interval = b.dataset.interval; draw(); }));
    draw();
    if (params.get('checkout') === 'cancel') toast(t('pricing.cancelled'));

    const msg = $('#pricing-msg');
    const say = (text, kind) => { msg.className = `form-msg${text ? ` alert ${kind || 'error'}` : ''}`; msg.textContent = text || ''; };
    const { user } = await Api.me();
    const buy = $('#buy-btn');
    if (user && user.plan === 'pro') {
      buy.textContent = t('pricing.youArePro');
      buy.disabled = true;
    }
    buy.addEventListener('click', async () => {
      say('');
      const me = (await Api.me(true)).user;
      if (!me) { location.href = link(`/register.html?next=${encodeURIComponent('/pricing.html')}`); return; }
      if (!$('#waiver').checked) { say(t('pricing.waiverRequired')); return; }
      buy.disabled = true;
      const res = await Api.post('/api/billing/checkout', { interval });
      buy.disabled = false;
      if (res.ok && res.data.url) { location.href = res.data.url; return; }
      say(Api.errorText(res));
    });
  }

  // ── Account ──
  if (page === 'account') {
    const root = $('#account-root');
    // Back from Stripe Checkout: activate Pro right away (the webhook may still be on its way).
    if (params.get('checkout') === 'success' && params.get('session_id')) {
      await Api.post('/api/billing/sync', { session_id: params.get('session_id') });
      await Api.me(true);
    }
    const { user, backend } = await requireBackend(root);
    if (!backend) return;
    if (!user) { location.replace(link(`/login.html?next=${encodeURIComponent('/account.html')}`)); return; }
    renderAccount(root, user);
  }

  async function renderAccount(root, user) {
    root.innerHTML = '';
    const pro = user.plan === 'pro';
    if (params.get('welcome')) root.append(el('p', { class: 'alert info', text: t('account.welcome') }));
    if (params.get('checkout') === 'success') root.append(el('p', { class: 'alert info', text: t('account.checkoutSuccess') }));
    if (params.get('verified') === '1') root.append(el('p', { class: 'alert info', text: t('account.verifiedOk') }));
    if (params.get('verified') === '0') root.append(el('p', { class: 'alert error', text: t('apiErr.invalid_token') }));

    root.append(el('div', { class: 'account-head' },
      el('div', {},
        el('h1', { text: t('account.title') }),
        el('p', { class: 'muted', text: user.email })),
      el('button', { class: 'btn btn-ghost', id: 'logout-btn', type: 'button', text: t('nav.logout') })));
    $('#logout-btn').addEventListener('click', async () => {
      await Api.post('/api/auth/logout');
      location.href = link('/');
    });

    if (!user.emailVerified) {
      const resend = el('button', { class: 'btn btn-ghost sm', type: 'button', text: t('account.resendVerify') });
      resend.addEventListener('click', async () => {
        resend.disabled = true;
        const r = await Api.post('/api/auth/resend-verify');
        toast(r.ok ? t('account.verifySent') : Api.errorText(r), r.ok ? 'ok' : 'error');
      });
      root.append(el('div', { class: 'alert info row-between' }, el('span', { text: t('account.notVerified') }), resend));
    }

    // Plan & usage
    const planCard = el('section', { class: 'card account-card' }, el('h2', { text: t('account.plan') }));
    const planLine = el('p', { class: 'plan-line' },
      el('span', { class: `plan-pill ${pro ? 'pro' : ''}`, text: pro ? 'PRO' : t('pricing.freeName') }));
    if (pro && user.planUntil) planLine.append(el('span', { class: 'muted', text: ` ${t('account.renews', { d: date(user.planUntil) })}` }));
    planCard.append(planLine);
    const u = await Api.usage();
    if (!pro && u.ok) planCard.append(quotaMeter(u.data));
    const actions = el('div', { class: 'btn-row' });
    if (!pro) actions.append(el('a', { class: 'btn btn-primary', href: link('/pricing.html'), text: t('quota.upgrade') }));
    if (user.hasBilling) {
      const portal = el('button', { class: 'btn btn-ghost', type: 'button', text: t('account.manageBilling') });
      portal.addEventListener('click', async () => {
        portal.disabled = true;
        const r = await Api.post('/api/billing/portal');
        portal.disabled = false;
        if (r.ok && r.data.url) location.href = r.data.url; else toast(Api.errorText(r), 'error');
      });
      actions.append(portal);
    }
    planCard.append(actions);
    root.append(planCard);

    // Profile
    const langSel = el('select', { name: 'lang' });
    Object.entries(I18N.langs).forEach(([code, l]) => {
      const o = el('option', { value: code, text: `${l.flag} ${l.name}` });
      if (code === (user.lang || I18N.lang)) o.selected = true;
      langSel.append(o);
    });
    const nameIn = el('input', { type: 'text', name: 'name', maxlength: '120', value: user.name || '' });
    const news = el('input', { type: 'checkbox', name: 'marketingOptIn' });
    news.checked = !!user.marketingOptIn;
    const profile = el('form', { class: 'card account-card form', id: 'profile-form' },
      el('h2', { text: t('account.profile') }),
      el('label', {}, el('span', { text: t('auth.name') }), nameIn),
      el('label', {}, el('span', { text: t('nav.language') }), langSel),
      el('label', { class: 'check' }, news, el('span', { text: t('auth.newsletter') })),
      el('div', { class: 'form-msg', role: 'alert' }),
      el('button', { class: 'btn btn-primary', type: 'submit', text: t('account.save') }));
    profile.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const r = await Api.patch('/api/account', { name: nameIn.value, lang: langSel.value, marketingOptIn: news.checked });
      if (!r.ok) return formMsg(profile, Api.errorText(r));
      toast(t('account.saved'), 'ok');
      if (langSel.value !== I18N.lang) I18N.setLang(langSel.value);
    });
    root.append(profile);

    // Password
    const cur = el('input', { type: 'password', autocomplete: 'current-password', required: '' });
    const nxt = el('input', { type: 'password', autocomplete: 'new-password', minlength: '8', required: '' });
    const pw = el('form', { class: 'card account-card form' },
      el('h2', { text: t('account.changePassword') }),
      el('label', {}, el('span', { text: t('account.currentPassword') }), cur),
      el('label', {}, el('span', { text: t('auth.newPassword') }), nxt),
      el('div', { class: 'form-msg', role: 'alert' }),
      el('button', { class: 'btn btn-ghost', type: 'submit', text: t('account.save') }));
    pw.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const r = await Api.patch('/api/account', { currentPassword: cur.value, newPassword: nxt.value });
      if (!r.ok) return formMsg(pw, Api.errorText(r));
      pw.reset();
      formMsg(pw, '');
      toast(t('account.saved'), 'ok');
    });
    root.append(pw);

    // History
    const hist = el('section', { class: 'card account-card' }, el('h2', { text: t('account.history') }));
    const h = await Api.get('/api/account/history');
    const items = (h.ok && h.data.items) || [];
    if (!items.length) hist.append(el('p', { class: 'muted', text: t('account.noHistory') }));
    else {
      const list = el('ul', { class: 'history' });
      items.forEach((it) => {
        const key = `tool.${it.tool}.name`;
        list.append(el('li', {}, el('span', { text: I18N.has(key) ? t(key) : it.tool }), el('span', { class: 'muted small', text: dateTime(it.at) })));
      });
      hist.append(list);
    }
    hist.append(el('p', { class: 'small muted', text: t('account.historyNote') }));
    root.append(hist);

    // Privacy: export + delete
    const del = el('button', { class: 'btn btn-ghost danger', type: 'button', text: t('account.delete') });
    del.addEventListener('click', async () => {
      const password = prompt(t('account.deleteConfirm'));
      if (!password) return;
      const r = await Api.del('/api/account', { password });
      if (!r.ok) { toast(Api.errorText(r), 'error'); return; }
      toast(t('account.deleted'), 'ok');
      location.href = link('/');
    });
    const priv = el('section', { class: 'card account-card' },
      el('h2', { text: t('account.privacy') }),
      el('p', { class: 'muted', text: t('account.privacyText') }),
      el('div', { class: 'btn-row' },
        el('a', { class: 'btn btn-ghost', href: '/api/account/export', download: 'pdfsimpler-daten.json', text: t('account.export') }),
        del));
    root.append(priv);
    if (user.isAdmin) root.append(el('p', { class: 'center' }, el('a', { href: link('/admin.html'), text: t('nav.admin') })));
  }

  // ── Admin ──
  if (page === 'admin') {
    const root = $('#admin-root');
    const { user, backend } = await requireBackend(root);
    if (!backend) return;
    if (!user) { location.replace(link(`/login.html?next=${encodeURIComponent('/admin.html')}`)); return; }
    const r = await Api.get('/api/admin/stats');
    root.innerHTML = '';
    if (!r.ok) { root.append(el('p', { class: 'alert error', text: Api.errorText(r) })); return; }
    const s = r.data;
    const tile = (label, value) => el('div', { class: 'stat card' }, el('b', { text: String(value) }), el('span', { class: 'muted small', text: label }));
    root.append(el('div', { class: 'stat-grid' },
      tile(t('admin.users'), s.users.total), tile('Pro', s.users.pro), tile(t('admin.newsletter'), s.users.newsletter),
      tile(t('admin.new7d'), s.users.new7d), tile(t('admin.tasksToday'), s.usage.today), tile(t('admin.tasksWeek'), s.usage.week),
      tile(t('admin.activeToday'), s.usage.activeToday)));
    const table = (title, rows, a, b) => {
      const tb = el('tbody');
      rows.forEach((row) => tb.append(el('tr', {}, el('td', { text: String(row[a]).slice(0, 10) }), el('td', { class: 'num', text: String(row[b]) }))));
      return el('section', { class: 'card account-card' }, el('h2', { text: title }), el('table', { class: 'tbl' }, tb));
    };
    root.append(el('div', { class: 'admin-cols' },
      table(t('admin.topTools'), s.tools, 'tool', 'n'),
      table(t('admin.daily'), s.daily, 'day', 'n'),
      table(t('admin.signups'), s.signups, 'day', 'n')));
    root.append(el('p', {}, el('a', { class: 'btn btn-ghost', href: '/api/admin/newsletter.csv', text: t('admin.exportNewsletter') })),
      el('p', { class: 'small muted', text: t('admin.newsletterNote') }));
  }

  /** "12 of 20 free tasks left" bar, shared with the tool page. */
  function quotaMeter(q) {
    const pct = q.limit ? Math.round((q.used / q.limit) * 100) : 0;
    return el('div', { class: 'quota' },
      el('div', { class: 'quota-text' },
        el('span', { text: t('quota.left', { n: q.remaining, limit: q.limit, h: q.windowHours }) }),
        q.resetAt && q.remaining < q.limit ? el('span', { class: 'muted small', text: t('quota.resetAt', { time: dateTime(q.resetAt) }) }) : null),
      el('div', { class: 'quota-bar' }, el('i', { style: `width:${pct}%` })));
  }
});
