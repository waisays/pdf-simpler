/*
 * Search-engine side of the site: clean German tool URLs (/pdf-zusammenfuegen), titles and
 * descriptions rendered into the HTML for every language, hreflang links, canonical URLs,
 * structured data (JSON-LD), robots.txt and sitemap.xml.
 * Language variants live at the same path with ?lang=xx; German (no parameter) is the default.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const config = require('./config');

const PUBLIC = path.join(__dirname, '..', 'frontend');
const LANGS = ['de', 'en', 'fr', 'es', 'it', 'tr', 'pl', 'ar'];
const OG_LOCALE = { de: 'de_DE', en: 'en_GB', fr: 'fr_FR', es: 'es_ES', it: 'it_IT', tr: 'tr_TR', pl: 'pl_PL', ar: 'ar_AR' };

// ── Load the browser's language files and tool registry into Node ──
const dicts = {};
const i18nSandbox = { I18N: { add(code, d) { dicts[code] = Object.assign(dicts[code] || {}, d); } } };
vm.createContext(i18nSandbox);
for (const l of LANGS) {
  const file = path.join(PUBLIC, 'js', 'lang', `${l}.js`);
  if (fs.existsSync(file)) vm.runInContext(fs.readFileSync(file, 'utf8'), i18nSandbox, { filename: file });
}
const toolSandbox = {};
vm.createContext(toolSandbox);
vm.runInContext(fs.readFileSync(path.join(PUBLIC, 'js', 'tools.js'), 'utf8'), toolSandbox);
const Tools = toolSandbox.Tools;
const iconSandbox = { window: {}, document: { readyState: 'complete', querySelectorAll: () => [] } };
vm.createContext(iconSandbox);
vm.runInContext(fs.readFileSync(path.join(PUBLIC, 'js', 'icons.js'), 'utf8'), iconSandbox);
const Icons = iconSandbox.window.Icons;
const CONTENT = require('./seo-content');
const GUIDES = require('./guides');
const org = require('./org');

function t(lang, key, vars) {
  let s = (dicts[lang] || {})[key];
  if (s == null) s = (dicts.en || {})[key];
  if (s == null) s = (dicts.de || {})[key];
  if (s == null) return key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return s;
}
const strip = (s) => String(s).replace(/<[^>]*>/g, '');
const esc = (s) => strip(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

const base = () => config.baseUrl;
const urlFor = (p, lang) => `${base()}${p}${lang && lang !== 'de' ? `?lang=${lang}` : ''}`;
const langOf = (req) => (LANGS.includes(req.query.lang) ? req.query.lang : 'de');

// Cache-busting version for /js and /css links in rendered pages: a hash of those files' contents.
const crypto = require('crypto');
const ASSET_V = (() => {
  const h = crypto.createHash('sha1');
  for (const dir of ['js', 'js/lang', 'css']) {
    const d = path.join(PUBLIC, dir);
    for (const f of fs.readdirSync(d).sort()) if (/\.(js|css)$/.test(f)) h.update(fs.readFileSync(path.join(d, f)));
  }
  return h.digest('hex').slice(0, 10);
})();

const templates = {};
const tpl = (name) => {
  if (!templates[name] || !config.production) templates[name] = fs.readFileSync(path.join(PUBLIC, name), 'utf8');
  return templates[name];
};

/**
 * Fills data-i18n texts on the server, so ?lang=en etc. ship translated HTML (search engines index the first
 * HTML, not only what i18n.js writes later). Elements with child tags under data-i18n are left to the browser.
 */
function translateDom(h, lang) {
  const has = (key) => t(lang, key) !== key;
  h = h.replace(/<([a-z][a-z0-9]*)(\s[^>]*?)?\sdata-i18n="([^"]+)"([^>]*)>([^<]*)<\/\1>/g,
    (m, tag, a = '', key, b) => (has(key) ? `<${tag}${a} data-i18n="${key}"${b}>${esc(t(lang, key))}</${tag}>` : m));
  h = h.replace(/<([a-z][a-z0-9]*)(\s[^>]*?)?\sdata-i18n-html="([^"]+)"([^>]*)>([\s\S]*?)<\/\1>/g,
    (m, tag, a = '', key, b) => (has(key) ? `<${tag}${a} data-i18n-html="${key}"${b}>${t(lang, key)}</${tag}>` : m));
  for (const [attr, target] of [['placeholder', 'placeholder'], ['title', 'title'], ['aria', 'aria-label']]) {
    h = h.replace(new RegExp(`<[a-z][^>]*\\sdata-i18n-${attr}="([^"]+)"[^>]*>`, 'g'), (tagStr, key) => {
      if (!has(key)) return tagStr;
      const v = esc(t(lang, key));
      const re = new RegExp(`\\s${target}="[^"]*"`);
      return re.test(tagStr) ? tagStr.replace(re, ` ${target}="${v}"`) : tagStr.replace(/\s*\/?>$/, (end) => ` ${target}="${v}"${end}`);
    });
  }
  return h;
}

/** Rewrites <html lang>, <title>, description and adds canonical, hreflang, Open Graph and JSON-LD. */
function render(name, { lang, pathName, title, desc, jsonLd = [], body, langs = LANGS, ogType = 'website' }) {
  let h = tpl(name);
  h = h.replace(/<html lang="[^"]*"[^>]*>/, `<html lang="${lang}"${lang === 'ar' ? ' dir="rtl"' : ''}>`);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  if (/<meta name="description"[^>]*>/.test(h)) h = h.replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}">`);
  else h = h.replace('</title>', `</title>\n  <meta name="description" content="${esc(desc)}">`);
  const canonical = urlFor(pathName, lang);
  const head = [
    `<link rel="canonical" href="${canonical}">`,
    ...langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${urlFor(pathName, l)}">`),
    `<link rel="alternate" hreflang="x-default" href="${urlFor(pathName, 'de')}">`,
    `<meta property="og:type" content="${ogType}">`,
    `<meta property="og:site_name" content="PDF Simpler">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${base()}/og.png">`,
    `<meta property="og:locale" content="${OG_LOCALE[lang]}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    process.env.BING_SITE_VERIFICATION ? `<meta name="msvalidate.01" content="${esc(process.env.BING_SITE_VERIFICATION)}">` : '',
    process.env.GOOGLE_SITE_VERIFICATION ? `<meta name="google-site-verification" content="${esc(process.env.GOOGLE_SITE_VERIFICATION)}">` : '',
    ...jsonLd.map(ld),
  ].filter(Boolean).join('\n  ');
  h = h.replace('</head>', `  ${head}\n</head>`);
  if (body) h = body(h);
  h = translateDom(h, lang);
  h = h.replace('<footer id="site-footer" class="site-footer"></footer>', staticFooter(lang));
  if (!h.includes('/js/webmcp.js')) h = h.replace('</body>', '  <script src="/js/webmcp.js" defer></script>\n</body>');
  if (config.production) h = h.replace(/(src|href)="(\/(?:js|css)\/[^"?]+\.(?:js|css))"/g, `$1="$2?v=${ASSET_V}"`);
  return h;
}

/** Full Organization node: contact details from server/org.js so agents need not guess. */
function organization() {
  const o = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${base()}/#organization`,
    name: org.name,
    url: `${base()}/`,
    logo: `${base()}/og.png`,
    email: org.email,
    telephone: org.telephone || undefined,
    vatID: org.vatID || undefined,
    address: { '@type': 'PostalAddress', ...org.address },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: org.email,
      telephone: org.telephone || undefined,
      url: `${base()}/kontakt`,
      availableLanguage: ['de', 'en'],
    },
    sameAs: org.sameAs.length ? org.sameAs : undefined,
  };
  return JSON.parse(JSON.stringify(o)); // drops the undefined fields
}

/** Plain-HTML footer links so crawlers and agents see them without JavaScript (app.js replaces it in the browser). */
function staticFooter(lang) {
  const q = lang && lang !== 'de' ? `?lang=${lang}` : '';
  const links = [
    // English alias paths (301 to the German pages) so agents recognise about / contact / terms / privacy.
    ['/about', t(lang, 'footer.aboutUs')],
    ['/contact', t(lang, 'footer.contact')],
    ['/impressum.html', t(lang, 'footer.imprint')],
    ['/terms', t(lang, 'footer.terms')],
    ['/privacy', t(lang, 'footer.privacy')],
    ['/pricing.html', t(lang, 'nav.pricing')],
  ].map(([href, label]) => `<a href="${href}${q}">${esc(label)}</a>`).join(' · ');
  const tel = org.telephone ? ` · <a href="tel:${org.telephone.replace(/[^+\d]/g, '')}">${esc(org.telephone)}</a>` : '';
  return `<footer id="site-footer" class="site-footer"><nav class="container footer-static" aria-label="${esc(t(lang, 'footer.legal'))}">${links} · <a href="mailto:${org.email}">${org.email}</a>${tel}</nav></footer>`;
}

const send = (res, html) => { res.set('Cache-Control', 'no-cache'); res.type('html').send(html); };
const faq = (lang, ids) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: ids.map((i) => ({ '@type': 'Question', name: strip(t(lang, `faq.${i}.q`)), acceptedAnswer: { '@type': 'Answer', text: strip(t(lang, `faq.${i}.a`)) } })),
});

function home(req, res) {
  const lang = langOf(req);
  send(res, render('index.html', {
    lang,
    pathName: '/',
    title: t(lang, 'meta.homeTitle'),
    desc: t(lang, 'meta.homeDesc'),
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: 'PDF Simpler', url: `${base()}/`, inLanguage: lang },
      organization(),
      faq(lang, [1, 2, 3, 4, 5, 6]),
    ],
    // Server-render the tool grid so every tool link is crawlable without JavaScript (home.js re-renders it).
    body: (h) => h.replace('<div class="tool-grid" id="tool-grid"></div>', `<div class="tool-grid" id="tool-grid">${Tools.TOOLS.map((x) =>
      `<a class="tool-card" href="${urlFor(`/${x.slug}`, lang).replace(base(), '')}" data-cat="${x.cat}" style="--c:${x.color}"><span class="tool-icon" aria-hidden="true">${Icons.tool(x.id, 24)}</span><span class="tool-text"><strong>${esc(t(lang, `tool.${x.id}.name`))}</strong><small>${esc(t(lang, `tool.${x.id}.desc`))}</small></span>${x.popular ? `<span class="pill">${esc(t(lang, 'home.popular'))}</span>` : ''}</a>`).join('')}</div>`),
  }));
}

function pricing(req, res) {
  const lang = langOf(req);
  send(res, render('pricing.html', { lang, pathName: '/pricing.html', title: t(lang, 'meta.pricingTitle'), desc: t(lang, 'meta.pricingDesc') }));
}

function tool(req, res, next) {
  const x = Tools.bySlug(req.params.slug);
  if (!x) return next();
  const lang = langOf(req);
  const name = t(lang, `tool.${x.id}.name`);
  const c = (CONTENT[x.id] || {})[lang] || (CONTENT[x.id] || {}).en || null;
  const desc = `${t(lang, `tool.${x.id}.desc`)} ${t(lang, 'meta.toolDescSuffix')}`;
  const url = urlFor(`/${x.slug}`, lang);
  // Keyword title first; the brand suffix only while the whole title stays within ~60 characters (Google truncates longer ones).
  const withBrand = (s) => (s.length <= 46 ? `${s} | PDF Simpler` : s);
  const title = c && (lang === 'de' || lang === 'en') ? withBrand(c.title) : `${name} – ${t(lang, 'meta.toolTitleSuffix')}`;
  const toolFaq = c ? c.faq : [];
  const generalFaq = [1, 2, 3, 4].map((i) => [t(lang, `faq.${i}.q`), t(lang, `faq.${i}.a`)]);
  const allFaq = [...toolFaq, ...generalFaq];
  const step = t(lang, `tool.${x.id}.step`) !== `tool.${x.id}.step` ? t(lang, `tool.${x.id}.step`) : t(lang, 'steps.options');
  const steps = [t(lang, 'steps.upload'), step, t(lang, 'steps.download')];
  const related = Tools.TOOLS.filter((y) => y.cat === x.cat && y.id !== x.id)
    .map((y) => `<a class="chip" href="${urlFor(`/${y.slug}`, lang).replace(base(), '')}" style="--c:${y.color}">${Icons.tool(y.id, 18)}<span>${esc(t(lang, `tool.${y.id}.name`))}</span></a>`).join('');
  const faqHtml = toolFaq.map(([q, a]) => `<div class="faq-item"><button aria-expanded="false">${esc(q)}</button><p>${esc(a)}</p></div>`).join('\n        ');
  const seoBlock = c ? `<section class="tool-seo card"><h2>${esc(c.kw)} – ${esc(t(lang, 'seo.howEasy'))}</h2><p>${esc(c.intro)}</p></section>\n\n      ` : '';
  // German pages link to the Ratgeber articles that use this tool (internal links help both rank).
  const guides = lang === 'de' ? GUIDES.GUIDES.filter((g) => g.tools.includes(x.id)).slice(0, 3) : [];
  const guideBlock = guides.length ? `<section class="tool-guides card"><h2>Passende Anleitungen</h2><ul>${guides.map((g) => `<li><a href="/ratgeber/${g.slug}">${esc(g.title)}</a></li>`).join('')}</ul></section>\n\n      ` : '';
  send(res, render('tool.html', {
    lang,
    pathName: `/${x.slug}`,
    title,
    desc,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `${name} – PDF Simpler`,
        url,
        description: strip(desc),
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any (web browser)',
        browserRequirements: 'Requires JavaScript',
        inLanguage: lang,
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        publisher: { '@type': 'Organization', name: 'PDF Simpler', url: `${base()}/` },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'PDF Simpler', item: urlFor('/', lang) },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: allFaq.map(([q, a]) => ({ '@type': 'Question', name: strip(q), acceptedAnswer: { '@type': 'Answer', text: strip(a) } })),
      },
    ],
    body: (h) => h
      .replace('<body>', `<body data-tool="${x.id}">`)
      .replace('<span class="tool-icon big" id="tool-icon" aria-hidden="true"></span>', `<span class="tool-icon big" id="tool-icon" aria-hidden="true" style="--c:${x.color}">${Icons.tool(x.id, 34, 1.7)}</span>`)
      .replace('<h1 id="tool-name"></h1>', `<h1 id="tool-name">${esc(name)}</h1>`)
      .replace('<p class="lead" id="tool-desc"></p>', `<p class="lead" id="tool-desc">${esc(t(lang, `tool.${x.id}.desc`))}</p>`)
      .replace('<strong id="drop-title"></strong>', `<strong id="drop-title">${esc(t(lang, x.multiple ? 'upload.chooseFiles' : 'upload.chooseFile'))}</strong>`)
      .replace('<span class="muted" id="drop-hint"></span>', `<span class="muted" id="drop-hint">${esc(t(lang, 'upload.hint'))}</span>`)
      .replace('<h2 id="howto-title"></h2>', `<h2 id="howto-title">${esc(t(lang, 'tool.howTo', { name }))}</h2>`)
      .replace('<ol class="howto" id="howto-steps"></ol>', `<ol class="howto" id="howto-steps">${steps.map((s2, i) => `<li><b>${i + 1}</b><span>${esc(s2)}</span></li>`).join('')}</ol>`)
      .replace('<div class="suggest-row" id="related"></div>', `<div class="suggest-row" id="related">${related}</div>`)
      .replace('<section class="tool-why">', `${seoBlock}${guideBlock}<section class="tool-why">`)
      .replace('<h2 data-i18n="home.faqTitle">Häufige Fragen</h2>', `<h2 data-i18n="home.faqTitle">Häufige Fragen</h2>\n        ${faqHtml}`),
  }));
}


// ── Ratgeber (German guides) ──
const guideCrumbs = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${base()}${p}` })),
});
const fmtDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

function guideIndex(req, res) {
  const list = GUIDES.GUIDES.map((g) => `<a class="card" href="/ratgeber/${g.slug}"><h2>${esc(g.title)}</h2><p>${esc(g.desc)}</p></a>`).join('\n      ');
  const html = `    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">PDF Simpler</a> › Ratgeber</nav>
    <h1>PDF-Ratgeber: Anleitungen &amp; Tipps</h1>
    <p class="lead muted">Schritt-für-Schritt-Anleitungen rund um PDF – verständlich erklärt, mit kostenlosen Werkzeugen direkt im Browser.</p>
    <div class="guide-list">
      ${list}
    </div>`;
  send(res, render('ratgeber.html', {
    lang: 'de', langs: ['de'], pathName: '/ratgeber',
    title: 'PDF-Ratgeber: Anleitungen & Tipps rund um PDF | PDF Simpler',
    desc: 'Kostenlose Anleitungen: PDF verkleinern, zusammenfügen, unterschreiben, durchsuchbar machen und mit Passwort schützen – Schritt für Schritt erklärt.',
    jsonLd: [
      guideCrumbs([['PDF Simpler', '/'], ['Ratgeber', '/ratgeber']]),
      { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: GUIDES.GUIDES.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${base()}/ratgeber/${g.slug}`, name: g.title })) },
    ],
    body: (h) => h.replace('<!--CONTENT-->', html),
  }));
}

function guide(req, res, next) {
  const g = GUIDES.bySlug(req.params.slug);
  if (!g) return next();
  const chips = g.tools.map((id) => Tools.byId(id)).filter(Boolean)
    .map((x) => `<a class="chip" href="/${x.slug}" style="--c:${x.color}">${Icons.tool(x.id, 18)}<span>${esc(t('de', `tool.${x.id}.name`))}</span></a>`).join('');
  const more = GUIDES.GUIDES.filter((o) => o.slug !== g.slug).slice(0, 3)
    .map((o) => `<li><a href="/ratgeber/${o.slug}">${esc(o.title)}</a></li>`).join('');
  const html = `    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">PDF Simpler</a> › <a href="/ratgeber">Ratgeber</a></nav>
    <article>
      <h1>${esc(g.title)}</h1>
      <p class="meta">Aktualisiert am <time datetime="${g.date}">${fmtDate(g.date)}</time> · Redaktion PDF Simpler</p>
      ${g.body}
    </article>
    <section class="card guide-cta">
      <h2>Passende Werkzeuge – kostenlos im Browser</h2>
      <div class="suggest-row">${chips}</div>
    </section>
    <section class="guide-more">
      <h2>Weitere Anleitungen</h2>
      <ul>${more}</ul>
    </section>`;
  send(res, render('ratgeber.html', {
    lang: 'de', langs: ['de'], pathName: `/ratgeber/${g.slug}`, ogType: 'article',
    title: g.title.length <= 46 ? `${g.title} | PDF Simpler` : g.title,
    desc: g.desc,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: g.title,
        description: g.desc,
        inLanguage: 'de',
        datePublished: g.date,
        dateModified: g.date,
        mainEntityOfPage: `${base()}/ratgeber/${g.slug}`,
        image: `${base()}/og.png`,
        author: { '@type': 'Organization', name: 'PDF Simpler', url: `${base()}/` },
        publisher: { '@type': 'Organization', name: 'PDF Simpler', logo: { '@type': 'ImageObject', url: `${base()}/og.png` } },
      },
      guideCrumbs([['PDF Simpler', '/'], ['Ratgeber', '/ratgeber'], [g.title, `/ratgeber/${g.slug}`]]),
    ],
    body: (h) => h.replace('<!--CONTENT-->', html),
  }));
}

// ── AI assistants (llms.txt) and IndexNow ──
function llmsText() {
  const lines = [
    '# PDF Simpler',
    '',
    `> PDF Simpler (${base()}) is a German-first online PDF toolkit with ${Tools.TOOLS.length} tools. All processing happens locally in the user's browser – files are never uploaded to a server. The free plan (free account required) gives 20 tasks per 24 hours; Pro (Stripe) is unlimited. Available in German, English, French, Spanish, Italian, Turkish, Polish and Arabic (add ?lang=en etc.).`,
    '',
    '## Tools',
    ...Tools.TOOLS.map((x) => `- [${t('de', `tool.${x.id}.name`)} / ${t('en', `tool.${x.id}.name`)}](${base()}/${x.slug}): ${t('en', `tool.${x.id}.desc`)}`),
    '',
    '## Guides (German)',
    ...GUIDES.GUIDES.map((g) => `- [${g.title}](${base()}/ratgeber/${g.slug}): ${g.desc}`),
    '',
    '## Related apps (German)',
    '- [Rechnung schreiben](https://rechnung.pdfsimpler.com/): free invoice generator with § 14 UStG checks, ZUGFeRD (PDF/A-3) and XRechnung 3.0 download.',
    '- [Lebenslauf erstellen](https://lebenslauf.pdfsimpler.com/): free CV, DIN 5008 cover letter and application PDF builder.',
    '',
    '## Facts',
    '- Privacy: files are processed client-side (pdf-lib, pdf.js, tesseract.js in the browser); no file upload or storage.',
    '- Price: free plan 20 tasks / rolling 24 h with a free account; Pro unlimited, monthly or yearly, cancel any time.',
    `- Pricing page: ${base()}/pricing.html`,
    '- Operator based in Germany; GDPR (DSGVO) compliant.',
    `- Contact: ${org.email} · ${base()}/kontakt · About: ${base()}/ueber-uns`,
    '',
  ];
  return lines.join('\n');
}
function llms(req, res) {
  res.type('text/plain; charset=utf-8').send(llmsText());
}

// Public IndexNow key (not a secret – search engines fetch it from /<key>.txt to verify ownership).
const INDEXNOW_KEY = process.env.INDEXNOW_KEY || 'a8b76c00265a7d9eb6c826a92c4798a0';
function allUrls() {
  const pages = ['/', ...Tools.TOOLS.map((x) => `/${x.slug}`), '/pricing.html'];
  return [...pages.flatMap((p) => LANGS.map((l) => urlFor(p, l))), `${base()}/ratgeber`, ...GUIDES.GUIDES.map((g) => `${base()}/ratgeber/${g.slug}`)];
}

/** Old links /tool.html?t=merge-pdf → /pdf-zusammenfuegen (keeps ?lang and other parameters). */
function legacyTool(req, res) {
  const x = Tools.byId(String(req.query.t || '')) || Tools.byId('merge-pdf');
  const q = new URLSearchParams(req.query);
  q.delete('t');
  const qs = q.toString();
  res.redirect(301, `/${x.slug}${qs ? `?${qs}` : ''}`);
}

function robots(req, res) {
  res.type('text/plain').send([
    '# Content Signals (https://contentsignals.org): search and AI answers yes, model training no.',
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /account',
    'Disallow: /admin',
    '',
    '# AI assistants and answer engines are welcome',
    ...['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'Bingbot'].flatMap((b) => [`User-agent: ${b}`, 'Content-Signal: search=yes, ai-input=yes, ai-train=no', 'Allow: /', 'Disallow: /api/', '']),
    `Sitemap: ${base()}/sitemap.xml`,
    '',
  ].join('\n'));
}

function sitemap(req, res) {
  const pages = ['/', ...Tools.TOOLS.map((x) => `/${x.slug}`), '/pricing.html'];
  const today = new Date().toISOString().slice(0, 10);
  const alt = (p) => [...LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${xml(urlFor(p, l))}"/>`),
    `<xhtml:link rel="alternate" hreflang="x-default" href="${xml(urlFor(p, 'de'))}"/>`].join('');
  const urls = pages.flatMap((p) => LANGS.map((l) => `<url><loc>${xml(urlFor(p, l))}</loc><lastmod>${today}</lastmod>${alt(p)}<priority>${p === '/' ? '1.0' : l === 'de' ? '0.8' : '0.6'}</priority></url>`));
  ['/ueber-uns', '/kontakt'].forEach((p) => urls.push(`<url><loc>${base()}${p}</loc><lastmod>${today}</lastmod><priority>0.4</priority></url>`));
  urls.push(`<url><loc>${base()}/ratgeber</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`);
  GUIDES.GUIDES.forEach((g) => urls.push(`<url><loc>${base()}/ratgeber/${g.slug}</loc><lastmod>${g.date}</lastmod><priority>0.7</priority></url>`));
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
}

function mount(app) {
  app.get('/robots.txt', robots);
  app.get('/sitemap.xml', sitemap);
  app.get('/llms.txt', llms);
  app.get(`/${INDEXNOW_KEY}.txt`, (req, res) => res.type('text/plain').send(INDEXNOW_KEY));
  app.get('/ratgeber', guideIndex);
  app.get('/ratgeber/:slug', guide);
  app.get('/', home);
  app.get('/index.html', (req, res) => res.redirect(301, `/${req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : ''}`));
  app.get(['/tool.html', '/tool'], legacyTool);
  // Aliases keep the query string (e.g. ?lang=en) on the way to the German URL.
  const alias = (to) => (req, res) => { const i = req.originalUrl.indexOf('?'); res.redirect(301, to + (i >= 0 ? req.originalUrl.slice(i) : '')); };
  app.get(['/about', '/about-us', '/ueber-uns.html'], alias('/ueber-uns'));
  app.get(['/contact', '/kontakt.html'], alias('/kontakt'));
  app.get(['/terms', '/agb'], alias('/agb.html'));
  app.get(['/privacy', '/datenschutz'], alias('/datenschutz.html'));
  app.get(['/legal', '/impressum'], alias('/impressum.html'));
  app.get('/favicon.ico', (req, res) => res.redirect(301, '/favicon.svg'));
  app.get(['/pricing.html', '/pricing'], pricing);
  app.get('/:slug', tool);
}

module.exports = { mount, Tools, t, ASSET_V, INDEXNOW_KEY, allUrls, llmsText, organization };
