# Project memory – PDF Simpler

- Goal: free PDF toolkit in the style of popular online PDF suites, **own brand "PDF Simpler"**.
  German is the primary language, English second; fr/es/it/tr/pl/ar as extra options.
- SaaS: free tier = 20 tasks / rolling 24 h (visitor cookie + IP-hash, carries over on sign-up); Pro = unlimited via Stripe.
  Processing stays client-side only – files are never uploaded or stored. Newsletter only with explicit opt-in + verified e-mail.
- Architecture: static site in `frontend/` + Express (`server.js`, `server/*.js`: auth, usage, billing, account) + MySQL
  (auto-migrated tables `app_*`). Without DB_* the site runs without accounts/quota.
- Design: German flag palette (black #000, red #dd0000, gold #ffcc00) with tricolour stripes; see `css/app.css` :root.
  The old Express/MySQL/Stripe backend lives in `legacy/` for reference only.
- Adding a tool: entry in `frontend/js/tools.js` → implementation in `Engine.ops` (`frontend/js/engine.js`)
  → `tool.<id>.name/desc/action` keys in **every** `frontend/js/lang/*.js` → case in `tests/run-e2e.js`.
- Text drawn into PDFs uses DejaVu Sans via `@cantoo/fontkit` (the older `@pdf-lib/fontkit` crashes on subsetting).
- pdf-lib is the `@cantoo/pdf-lib` fork (needed for AES encryption / decryption).
- Hosting target: Hostinger (Node.js app from GitHub, or static `frontend/` upload). See DEPLOYMENT.md.
- Test: `NODE_PATH=$(npm root -g) npm test` (uses the preinstalled Playwright). Add DB_* (disposable test DB!) to run the
  account/quota/paywall tests too.
- Impressum/AGB/Widerruf/Datenschutz contain placeholders the owner must fill in before going live.
