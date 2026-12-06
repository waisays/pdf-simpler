#!/usr/bin/env node
/*
 * Tells Bing, Yandex, Seznam, Naver & co. (IndexNow) about every public URL at once.
 * Run after a deploy:  BASE_URL=https://pdfsimpler.com JWT_SECRET=<same as server> node scripts/indexnow.js
 * (or set INDEXNOW_KEY on both). The server serves the key file at /<key>.txt.
 */
process.env.NODE_ENV = process.env.NODE_ENV || 'production';
const seo = require('../server/seo');
const config = require('../server/config');

(async () => {
  const host = new URL(config.baseUrl).host;
  const urlList = seo.allUrls();
  const body = { host, key: seo.INDEXNOW_KEY, keyLocation: `${config.baseUrl}/${seo.INDEXNOW_KEY}.txt`, urlList };
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
  console.log(`IndexNow: ${r.status} ${r.statusText} – ${urlList.length} URLs for ${host}`);
  if (r.status >= 300) console.log(await r.text());
})().catch((e) => { console.error(e); process.exit(1); });
