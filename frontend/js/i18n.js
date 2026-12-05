/* PDF Simpler – i18n core.
 * German (de) is the primary language, English (en) the second.
 * Every other language falls back to English, then German, for missing keys.
 */
(function () {
  const BASE = new URL('.', document.currentScript.src).href; // .../js/

  const LANGS = {
    de: { name: 'Deutsch', flag: '🇩🇪', dir: 'ltr' },
    en: { name: 'English', flag: '🇬🇧', dir: 'ltr' },
    fr: { name: 'Français', flag: '🇫🇷', dir: 'ltr' },
    es: { name: 'Español', flag: '🇪🇸', dir: 'ltr' },
    it: { name: 'Italiano', flag: '🇮🇹', dir: 'ltr' },
    tr: { name: 'Türkçe', flag: '🇹🇷', dir: 'ltr' },
    pl: { name: 'Polski', flag: '🇵🇱', dir: 'ltr' },
    ar: { name: 'العربية', flag: '🇸🇦', dir: 'rtl' },
  };
  const DEFAULT = 'de';
  const FALLBACK = 'en';
  const dicts = {};

  function pickLang() {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS[q]) { localStorage.setItem('lang', q); return q; }
    const saved = localStorage.getItem('lang');
    if (saved && LANGS[saved]) return saved;
    return DEFAULT; // German first, always – the user can switch in the header.
  }

  function loadScript(src) {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = resolve; // a missing language file must never break the page
      document.head.appendChild(s);
    });
  }

  const I18N = {
    langs: LANGS,
    lang: pickLang(),
    add(code, dict) { dicts[code] = Object.assign(dicts[code] || {}, dict); },

    t(key, vars) {
      let s = (dicts[I18N.lang] || {})[key];
      if (s == null) s = (dicts[FALLBACK] || {})[key];
      if (s == null) s = (dicts[DEFAULT] || {})[key];
      if (s == null) return key;
      if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
      return s;
    },

    has(key) {
      return [I18N.lang, FALLBACK, DEFAULT].some((l) => dicts[l] && dicts[l][key] != null);
    },

    apply(root) {
      root = root || document;
      root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = I18N.t(el.dataset.i18n); });
      root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = I18N.t(el.dataset.i18nHtml); });
      root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = I18N.t(el.dataset.i18nPlaceholder); });
      root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = I18N.t(el.dataset.i18nTitle); });
      root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', I18N.t(el.dataset.i18nAria)); });
    },

    setLang(code) {
      if (!LANGS[code]) return;
      localStorage.setItem('lang', code);
      const url = new URL(location.href);
      url.searchParams.set('lang', code);
      location.href = url.toString();
    },

    /** Builds the language <select> used in header and footer. */
    switcher() {
      const sel = document.createElement('select');
      sel.className = 'lang-select';
      sel.setAttribute('aria-label', I18N.t('nav.language'));
      Object.entries(LANGS).forEach(([code, l]) => {
        const o = document.createElement('option');
        o.value = code;
        o.textContent = `${l.flag} ${l.name}`;
        if (code === I18N.lang) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () => I18N.setLang(sel.value));
      return sel;
    },
  };

  const wanted = Array.from(new Set([DEFAULT, FALLBACK, I18N.lang]));
  I18N.ready = Promise.all(wanted.map((l) => loadScript(`${BASE}lang/${l}.js`))).then(() => {
    document.documentElement.lang = I18N.lang;
    document.documentElement.dir = LANGS[I18N.lang].dir;
  });

  window.I18N = I18N;
  window.t = I18N.t;
})();
