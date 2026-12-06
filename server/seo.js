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

const templates = {};
const tpl = (name) => {
  if (!templates[name] || !config.production) templates[name] = fs.readFileSync(path.join(PUBLIC, name), 'utf8');
  return templates[name];
};

/** Rewrites <html lang>, <title>, description and adds canonical, hreflang, Open Graph and JSON-LD. */
function render(name, { lang, pathName, title, desc, jsonLd = [], body }) {
  let h = tpl(name);
  h = h.replace(/<html lang="[^"]*"[^>]*>/, `<html lang="${lang}"${lang === 'ar' ? ' dir="rtl"' : ''}>`);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  if (/<meta name="description"[^>]*>/.test(h)) h = h.replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}">`);
  else h = h.replace('</title>', `</title>\n  <meta name="description" content="${esc(desc)}">`);
  const canonical = urlFor(pathName, lang);
  const head = [
    `<link rel="canonical" href="${canonical}">`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${urlFor(pathName, l)}">`),
    `<link rel="alternate" hreflang="x-default" href="${urlFor(pathName, 'de')}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="PDF Simpler">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${base()}/og.png">`,
    `<meta property="og:locale" content="${OG_LOCALE[lang]}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    process.env.GOOGLE_SITE_VERIFICATION ? `<meta name="google-site-verification" content="${esc(process.env.GOOGLE_SITE_VERIFICATION)}">` : '',
    ...jsonLd.map(ld),
  ].filter(Boolean).join('\n  ');
  h = h.replace('</head>', `  ${head}\n</head>`);
  if (body) h = body(h);
  return h;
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
      { '@context': 'https://schema.org', '@type': 'Organization', name: 'PDF Simpler', url: `${base()}/`, logo: `${base()}/og.png` },
      faq(lang, [1, 2, 3, 4, 5, 6]),
    ],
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
  const desc = `${t(lang, `tool.${x.id}.desc`)} ${t(lang, 'meta.toolDescSuffix')}`;
  const url = urlFor(`/${x.slug}`, lang);
  send(res, render('tool.html', {
    lang,
    pathName: `/${x.slug}`,
    title: `${name} – ${t(lang, 'meta.toolTitleSuffix')}`,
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
        inLanguage: lang,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'PDF Simpler', item: urlFor('/', lang) },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
      faq(lang, [1, 2, 3, 4]),
    ],
    body: (h) => h
      .replace('<body>', `<body data-tool="${x.id}">`)
      .replace('<h1 id="tool-name"></h1>', `<h1 id="tool-name">${esc(name)}</h1>`)
      .replace('<p class="lead" id="tool-desc"></p>', `<p class="lead" id="tool-desc">${esc(t(lang, `tool.${x.id}.desc`))}</p>`),
  }));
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
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /account',
    'Disallow: /admin',
    '',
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
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
}

function mount(app) {
  app.get('/robots.txt', robots);
  app.get('/sitemap.xml', sitemap);
  app.get('/', home);
  app.get('/index.html', (req, res) => res.redirect(301, `/${req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : ''}`));
  app.get(['/tool.html', '/tool'], legacyTool);
  app.get(['/pricing.html', '/pricing'], pricing);
  app.get('/:slug', tool);
}

module.exports = { mount, Tools, t };
