/* Tiny static server for the built sub-domain sites (tests only). Serves 404.html for unknown paths. */
const http = require('http'); const fs = require('fs'); const path = require('path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.icc': 'application/vnd.iccprofile', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json', '.md': 'text/markdown' };
const CSP = (fs.readFileSync(path.join(__dirname, '../shared/static/.htaccess'), 'utf8').match(/Content-Security-Policy "([^"]+)"/) || [])[1];
module.exports = function serve(dir, port) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = path.join(dir, p);
      if (!f.startsWith(dir)) { res.writeHead(403); return res.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      else if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f = f + '.html';
      if (!fs.existsSync(f)) { res.writeHead(404, { 'Content-Type': TYPES['.html'] }); return res.end(fs.existsSync(path.join(dir, '404.html')) ? fs.readFileSync(path.join(dir, '404.html')) : 'not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', ...(CSP ? { 'Content-Security-Policy': CSP.replace(/; upgrade-insecure-requests/, '') } : {}) });
      fs.createReadStream(f).pipe(res);
    }).listen(port, () => resolve(srv));
  });
};
