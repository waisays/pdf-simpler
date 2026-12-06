/* Account self-service (DSGVO: export + delete) and admin statistics. */
const express = require('express');
const bcrypt = require('bcryptjs');
const config = require('./config');
const db = require('./db');
const { requireUser, requireAdmin, publicUser, validPassword, setSession, COOKIE } = require('./auth');

const router = express.Router();
const LANGS = ['de', 'en', 'fr', 'es', 'it', 'tr', 'pl', 'ar'];

router.get('/history', requireUser, async (req, res, next) => {
  try {
    const rows = await db.query('SELECT tool, created_at AS at FROM app_usage WHERE user_id = ? ORDER BY id DESC LIMIT 50', [req.user.id]);
    res.json({ items: rows });
  } catch (e) { next(e); }
});

router.patch('/', requireUser, async (req, res, next) => {
  try {
    const b = req.body || {};
    const sets = [];
    const vals = [];
    if (typeof b.name === 'string') { sets.push('name = ?'); vals.push(b.name.trim().slice(0, 120)); }
    if (LANGS.includes(b.lang)) { sets.push('lang = ?'); vals.push(b.lang); }
    if (typeof b.marketingOptIn === 'boolean') {
      sets.push('marketing_opt_in = ?', `marketing_opt_in_at = ${b.marketingOptIn ? 'UTC_TIMESTAMP()' : 'NULL'}`);
      vals.push(b.marketingOptIn ? 1 : 0);
    }
    if (b.newPassword != null) {
      if (!validPassword(b.newPassword)) return res.status(400).json({ error: 'weak_password' });
      if (!(await bcrypt.compare(String(b.currentPassword || ''), req.user.password_hash))) return res.status(401).json({ error: 'invalid_credentials' });
      sets.push('password_hash = ?');
      vals.push(await bcrypt.hash(b.newPassword, 11));
    }
    if (sets.length) await db.query(`UPDATE app_users SET ${sets.join(', ')} WHERE id = ?`, [...vals, req.user.id]);
    const user = (await db.query('SELECT * FROM app_users WHERE id = ?', [req.user.id]))[0];
    if (b.newPassword != null) setSession(res, user); // this browser stays logged in, all others are signed out
    res.json({ user: publicUser(user) });
  } catch (e) { next(e); }
});

/** Art. 15/20 DSGVO: everything stored about the user as JSON. */
router.get('/export', requireUser, async (req, res, next) => {
  try {
    const usage = await db.query('SELECT tool, created_at FROM app_usage WHERE user_id = ? ORDER BY id', [req.user.id]);
    const u = { ...req.user };
    delete u.password_hash;
    res.setHeader('Content-Disposition', 'attachment; filename="pdfsimpler-daten.json"');
    res.json({ account: u, usage, exportedAt: new Date().toISOString(), note: 'PDF Simpler speichert keine Dateiinhalte.' });
  } catch (e) { next(e); }
});

/** Art. 17 DSGVO: delete the account. Active Stripe subscriptions are cancelled first. */
router.delete('/', requireUser, async (req, res, next) => {
  try {
    if (!(await bcrypt.compare(String((req.body || {}).password || ''), req.user.password_hash))) return res.status(401).json({ error: 'invalid_credentials' });
    if (req.user.stripe_subscription_id && config.stripeConfigured) {
      try { await require('stripe')(config.stripe.secretKey).subscriptions.cancel(req.user.stripe_subscription_id); } catch (e) { console.error('cancel sub', e.message); }
    }
    await db.query('DELETE FROM app_usage WHERE user_id = ?', [req.user.id]);
    await db.query('DELETE FROM app_tokens WHERE user_id = ?', [req.user.id]);
    await db.query('DELETE FROM app_users WHERE id = ?', [req.user.id]);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

const admin = express.Router();
admin.use(requireAdmin);

admin.get('/stats', async (req, res, next) => {
  try {
    const [users] = await db.query("SELECT COUNT(*) AS total, SUM(plan='pro' AND (plan_until IS NULL OR plan_until > UTC_TIMESTAMP())) AS pro, SUM(marketing_opt_in) AS newsletter, SUM(created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)) AS new7d FROM app_users");
    const [usage] = await db.query('SELECT SUM(created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)) AS today, SUM(created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)) AS week, COUNT(DISTINCT CASE WHEN created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) THEN COALESCE(user_id, visitor_id) END) AS activeToday FROM app_usage');
    const tools = await db.query('SELECT tool, COUNT(*) AS n FROM app_usage WHERE created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) GROUP BY tool ORDER BY n DESC LIMIT 30');
    const daily = await db.query('SELECT DATE(created_at) AS day, COUNT(*) AS n FROM app_usage WHERE created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) GROUP BY DATE(created_at) ORDER BY day');
    const signups = await db.query('SELECT DATE(created_at) AS day, COUNT(*) AS n FROM app_users WHERE created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) GROUP BY DATE(created_at) ORDER BY day');
    const num = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v) || 0]));
    res.json({ users: num(users), usage: num(usage), tools: tools.map(num0), daily: daily.map(num0), signups: signups.map(num0) });
  } catch (e) { next(e); }
});
function num0(r) { return { ...r, n: Number(r.n) || 0 }; }

/** Only people who ticked the newsletter box AND confirmed their e-mail address (double opt-in), with the time of consent as proof. */
admin.get('/newsletter.csv', async (req, res, next) => {
  try {
    const rows = await db.query('SELECT email, name, lang, marketing_opt_in_at FROM app_users WHERE marketing_opt_in = 1 AND email_verified = 1 ORDER BY marketing_opt_in_at');
    const esc = (v) => `"${String(v == null ? '' : v instanceof Date ? v.toISOString() : v).replace(/"/g, '""')}"`;
    const csv = ['email,name,lang,consent_at', ...rows.map((r) => [r.email, r.name, r.lang, r.marketing_opt_in_at].map(esc).join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="newsletter-optin.csv"');
    res.send('﻿' + csv);
  } catch (e) { next(e); }
});

module.exports = { router, admin };
