# Legacy backend (reference only)

This folder is the old Express/MySQL/Stripe backend, kept only as reference.
It is not installed, built or deployed. Its `package.json` / `package-lock.json`
were removed because the pinned dependencies (phantomjs-prebuilt, html-pdf,
old puppeteer, …) carry known vulnerabilities with no fixed versions.
The live app is the root project (`server.js`, `server/`, `frontend/`).
