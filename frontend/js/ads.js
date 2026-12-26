/* Google AdSense loader – included only on content pages (guides, form library) and only when the server has
 * ADSENSE_CLIENT set. Pro members see no ads. Consent (DSGVO/TCF) is handled by Google's certified CMP, which the
 * AdSense script shows to visitors from the EEA once "Privacy & messaging" is enabled in the AdSense account. */
(function () {
  var meta = document.querySelector('meta[name="google-adsense-account"]');
  var client = meta && meta.content;
  if (!client || !/^ca-pub-\d{10,20}$/.test(client)) return;

  function addConsentLink() {
    var footer = document.querySelector('.site-footer');
    if (!footer || footer.querySelector('.ads-consent-link')) return;
    var a = document.createElement('a');
    a.href = '#'; a.className = 'ads-consent-link';
    a.textContent = document.documentElement.lang === 'de' ? 'Datenschutz-Einstellungen' : 'Privacy settings';
    a.addEventListener('click', function (e) {
      e.preventDefault();
      window.googlefc = window.googlefc || {};
      window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];
      window.googlefc.callbackQueue.push(function () { window.googlefc.showRevocationMessage(); });
    });
    var p = document.createElement('p'); p.className = 'small center'; p.appendChild(a);
    footer.appendChild(p);
  }

  function load() {
    var s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
    document.head.appendChild(s);
    addConsentLink();
  }

  fetch('/api/auth/me', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (d) { if (!(d && d.user && d.user.plan === 'pro')) load(); })
    .catch(load);
})();
