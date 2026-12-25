/* PDF Simpler – small client for the SaaS API (accounts, quota, billing). */
(function () {
  async function call(method, url, body) {
    let res;
    try {
      res = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: Object.assign({ 'X-Requested-With': 'pdfsimpler' }, body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      return { ok: false, status: 0, data: { error: 'network' } };
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* not JSON (e.g. static hosting without backend) */ }
    return { ok: res.ok, status: res.status, data };
  }

  let mePromise = null;
  const Api = {
    get: (u) => call('GET', u),
    post: (u, b) => call('POST', u, b || {}),
    patch: (u, b) => call('PATCH', u, b || {}),
    del: (u, b) => call('DELETE', u, b || {}),

    /** Current user or null. `backend` is false when the site runs without the API. */
    me(force) {
      if (!mePromise || force) {
        mePromise = call('GET', '/api/auth/me').then((r) => ({ user: r.ok ? r.data.user : null, backend: r.ok && r.data.backend !== false }));
      }
      return mePromise;
    },
    usage: () => call('GET', '/api/usage'),

    /** Books one task. Returns {allowed, status}. Fails open only when there is no backend at all. */
    async consume(tool) {
      const r = await call('POST', '/api/usage/consume', { tool });
      if (r.ok) return { allowed: true, status: r.data };
      if (r.status === 402) return { allowed: false, status: r.data };
      if (r.status === 401 && r.data.error === 'signup_required') return { allowed: false, signup: true, status: r.data };
      return { allowed: true, status: null, offline: true };
    },

    /** Per-form fill credit: first fill of each form free, then paid (Pro unlimited). */
    async formConsume(form, title) {
      const r = await call('POST', '/api/forms/consume', { form, title: String(title || '').slice(0, 120) });
      if (r.ok) return { allowed: true, status: r.data };
      if (r.status === 402) return { allowed: false, status: r.data };
      if (r.status === 401) return { allowed: false, signup: true, status: r.data };
      // A paid feature only fails open when the site runs without any backend (static hosting).
      if (r.status === 404 && !r.data.error) return { allowed: true, status: null, offline: true };
      return { allowed: false, status: { error: r.data.error || 'network' } };
    },

    errorText(r) {
      const code = (r && r.data && r.data.error) || 'server';
      const key = `apiErr.${code}`;
      return I18N.has(key) ? t(key) : t('apiErr.server');
    },
  };
  window.Api = Api;
})();
