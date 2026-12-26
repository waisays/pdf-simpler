/*
 * PDF Simpler – web server.
 * PDF processing runs in the visitor's browser. The server delivers the site and
 * runs the SaaS part: accounts, the free quota (20 tasks / 24 h) and Pro subscriptions.
 * Without database settings it still serves the site (quota then disabled).
 */
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const path = require('path');
const config = require('./server/config');
const db = require('./server/db');
const auth = require('./server/auth');
const usage = require('./server/usage');
const billing = require('./server/billing');
const account = require('./server/account');
const cancel = require('./server/cancel');
const forms = require('./server/forms');
const seo = require('./server/seo');
const agents = require('./server/agents');

const app = express();
const PUBLIC = path.join(__dirname, 'frontend');

app.disable('x-powered-by');
app.set('trust proxy', 1); // Hostinger runs the app behind a proxy
// Google AdSense hosts – only allowed when ADSENSE_CLIENT is set (see server/config.js).
const ADS = config.adsenseClient ? {
  script: ['https://pagead2.googlesyndication.com', 'https://*.googlesyndication.com', 'https://*.google.com', 'https://*.gstatic.com',
    'https://*.googletagservices.com', 'https://*.adtrafficquality.google', 'https://fundingchoicesmessages.google.com'],
  frame: ['https://*.doubleclick.net', 'https://*.googlesyndication.com', 'https://*.google.com', 'https://*.adtrafficquality.google'],
  connect: ['https://*.google.com', 'https://*.googlesyndication.com', 'https://*.doubleclick.net', 'https://*.adtrafficquality.google',
    'https://fundingchoicesmessages.google.com', 'https://*.gstatic.com'],
} : { script: [], frame: [], connect: [] };
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'wasm-unsafe-eval'", ...ADS.script],
      'worker-src': ["'self'", 'blob:'],
      'img-src': ["'self'", 'data:', 'blob:', ...(config.adsenseClient ? ['https:'] : [])],
      'connect-src': ["'self'", 'data:', 'blob:', 'https://cdn.jsdelivr.net', ...ADS.connect],
      ...(config.adsenseClient ? { 'frame-src': ADS.frame } : {}),
      'style-src': ["'self'", "'unsafe-inline'"],
      'font-src': ["'self'", 'data:'],
      'form-action': ["'self'", 'https://checkout.stripe.com', 'https://billing.stripe.com'],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'upgrade-insecure-requests': config.production ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());

// One address for search engines: www.pdfsimpler.com → pdfsimpler.com (same path, permanent).
app.use((req, res, next) => {
  const host = (req.hostname || '').toLowerCase();
  if (config.production && host.startsWith('www.')) return res.redirect(301, `https://${host.slice(4)}${req.originalUrl}`);
  next();
});

app.get('/healthz', async (req, res) => {
  let database = 'not_configured';
  if (config.dbConfigured) {
    try { await db.query('SELECT 1'); database = 'ok'; } catch (e) { database = 'error'; }
  }
  res.json({ status: 'ok', database, payments: config.stripeConfigured, mail: config.mailConfigured });
});

// Stripe needs the raw body to check its signature – before the JSON parser.
app.post('/api/stripe/webhook', express.raw({ type: 'application/json', limit: '1mb' }), billing.webhook);

const api = express.Router();
api.use(express.json({ limit: '100kb' }));
// Coarse per-IP ceiling for the whole API (stops scripted floods; generous because mobile networks share one IP between many people).
api.use(rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false, message: { error: 'too_many_requests' } }));
api.use(cookieParser(config.jwtSecret));
// Cross-site requests are refused: state-changing calls must come from our own pages.
api.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'pdfsimpler') return res.status(403).json({ error: 'csrf' });
  next();
});
// Without a database the site still works: accounts are off and the quota is not enforced.
api.use((req, res, next) => {
  if (config.dbConfigured) return next();
  const route = `${req.method} ${req.path}`;
  if (route === 'GET /auth/me') return res.json({ user: null, backend: false });
  if (route === 'GET /usage' || route === 'POST /usage/consume') return res.json({ ok: true, plan: 'off', backend: false });
  if (route === 'POST /forms/consume') return res.json({ ok: true, kind: 'off', backend: false });
  if (route === 'GET /forms/price') return next();
  if (route === 'GET /billing/plans') return next();
  return res.status(503).json({ error: 'backend_disabled' });
});
api.use(auth.loadUser);
api.use(usage.visitor);
api.use('/auth', auth.router);
api.use('/usage', usage.router);
api.use('/billing', billing.router);
api.use('/account', account.router);
api.use('/admin', account.admin);
api.use('/cancel', cancel.router);
api.use('/forms', forms.router);
api.use((req, res) => res.status(404).json({ error: 'not_found' }));
app.use('/api', api);

agents.mount(app); // Markdown for agents, Link headers, /mcp and the MCP server card
seo.mount(app); // clean tool URLs, per-language meta, robots.txt, sitemap.xml
app.use('/vendor', express.static(path.join(PUBLIC, 'vendor'), { maxAge: '30d', immutable: true }));
app.use(express.static(PUBLIC, {
  extensions: ['html'],
  setHeaders(res, file) {
    if (/\.(js|css)$/.test(file) && res.req && res.req.query.v) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    else if (/\.(js|css|svg|webmanifest)$/.test(file)) res.setHeader('Cache-Control', 'public, max-age=600');
    if (/\.(png|jpg|webp|ico|woff2?|ttf)$/.test(file)) res.setHeader('Cache-Control', 'public, max-age=604800');
    if (/\.html$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
    if (file.endsWith('.mjs')) res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
  },
}));

app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC, '404.html')));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.code === 'db_unavailable') return res.status(503).json({ error: 'backend_disabled' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

/** Listens first (Hostinger expects listen() within 3 s), then migrates the database. */
async function start(port = config.port) {
  const server = await new Promise((resolve) => {
    const srv = app.listen(port, () => { console.log(`PDF Simpler läuft auf Port ${port}`); resolve(srv); });
  });
  if (config.dbConfigured) {
    try { await db.migrate(); } catch (e) { console.error('Database migration failed:', e.message); }
    usage.cleanup();
    setInterval(usage.cleanup, 6 * 3600 * 1000).unref();
  } else {
    console.warn('No database configured – accounts and the free quota are disabled.');
  }
  return server;
}

// Hostinger loads this file through its own wrapper (require.main is not this module),
// so the server starts on load. Tests set PDFS_NO_AUTOSTART=1 and call start() themselves.
if (process.env.PDFS_NO_AUTOSTART !== '1') start();
module.exports = { app, start };
