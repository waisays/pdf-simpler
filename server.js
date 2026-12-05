/*
 * PDF Simpler – tiny static server.
 * All PDF processing happens in the visitor's browser, so the server only
 * delivers files. Works on Hostinger Node.js hosting, any VPS, or locally.
 */
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');

const app = express();
const PUBLIC = path.join(__dirname, 'frontend');
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'wasm-unsafe-eval'"],
      'worker-src': ["'self'", 'blob:'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': ["'self'", 'data:', 'blob:', 'https://cdn.jsdelivr.net'],
      'style-src': ["'self'", "'unsafe-inline'"],
      'font-src': ["'self'", 'data:'],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'upgrade-insecure-requests': null,
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());

app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

app.use('/vendor', express.static(path.join(PUBLIC, 'vendor'), { maxAge: '30d', immutable: true }));
app.use(express.static(PUBLIC, {
  extensions: ['html'],
  setHeaders(res, file) {
    if (/\.(js|css|svg|webmanifest)$/.test(file)) res.setHeader('Cache-Control', 'public, max-age=3600');
    if (file.endsWith('.mjs')) res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
  },
}));

app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC, '404.html')));

if (require.main === module) {
  app.listen(PORT, () => console.log(`PDF Simpler läuft auf http://localhost:${PORT}`));
}
module.exports = app;
