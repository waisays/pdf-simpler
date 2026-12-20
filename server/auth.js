/* Sessions (JWT in an httpOnly cookie), accounts, password reset. */
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const db = require('./db');
const mailer = require('./mailer');

const COOKIE = 'ps_session';
const LANGS = ['de', 'en', 'fr', 'es', 'it', 'tr', 'pl', 'ar'];

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const now = () => new Date();

function isPro(u) {
  return !!u && u.plan === 'pro' && (!u.plan_until || new Date(u.plan_until) > now());
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    plan: isPro(u) ? 'pro' : 'free',
    planInterval: u.plan_interval,
    planUntil: u.plan_until,
    emailVerified: !!u.email_verified,
    marketingOptIn: !!u.marketing_opt_in,
    lang: u.lang,
    createdAt: u.created_at,
    isAdmin: isAdminUser(u),
    hasBilling: !!u.stripe_customer_id,
  };
}

/** Fingerprint of the password hash: changing the password ends every other session. */
const pwv = (u) => sha256(`${u.password_hash}|${config.jwtSecret}`).slice(0, 16);
const isAdminUser = (u) => !!u && !!u.email_verified && config.adminEmails.includes(u.email);

function setSession(res, user) {
  const token = jwt.sign({ uid: user.id, pv: pwv(user) }, config.jwtSecret, { expiresIn: `${config.sessionDays}d`, algorithm: 'HS256' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.production,
    maxAge: config.sessionDays * 86400 * 1000,
    path: '/',
  });
}

/** Attaches req.user when a valid session cookie is present. Never fails the request. */
async function loadUser(req, res, next) {
  req.user = null;
  const token = req.cookies && req.cookies[COOKIE];
  if (!token || !config.dbConfigured) return next();
  try {
    const { uid, pv } = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    const rows = await db.query('SELECT * FROM app_users WHERE id = ?', [uid]);
    req.user = rows[0] && pv === pwv(rows[0]) ? rows[0] : null;
  } catch (e) { /* invalid or expired token: treat as logged out */ }
  next();
}

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'auth_required' });
  next();
}

function requireAdmin(req, res, next) {
  // Admin rights only for a confirmed address – otherwise anyone could register the admin e-mail first.
  if (!isAdminUser(req.user)) return res.status(403).json({ error: 'forbidden' });
  next();
}

const validEmail = (e) => typeof e === 'string' && e.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const validPassword = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200;

async function issueToken(userId, type, hours) {
  const raw = crypto.randomBytes(32).toString('hex');
  await db.query('DELETE FROM app_tokens WHERE user_id = ? AND type = ?', [userId, type]);
  await db.query('INSERT INTO app_tokens (token_hash, user_id, type, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? HOUR))', [sha256(raw), userId, type, hours]);
  return raw;
}

async function useToken(raw, type) {
  if (typeof raw !== 'string' || raw.length !== 64) return null;
  const rows = await db.query('SELECT * FROM app_tokens WHERE token_hash = ? AND type = ? AND expires_at > UTC_TIMESTAMP()', [sha256(raw), type]);
  if (!rows.length) return null;
  await db.query('DELETE FROM app_tokens WHERE token_hash = ?', [sha256(raw)]);
  return rows[0].user_id;
}

const DUMMY_HASH = bcrypt.hashSync('pdfsimpler-timing-guard', 11);
const router = express.Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'too_many_requests' } });

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { email, password, name, marketingOptIn, acceptTerms, lang } = req.body || {};
    const mail = String(email || '').trim().toLowerCase();
    if (!validEmail(mail)) return res.status(400).json({ error: 'invalid_email' });
    if (!validPassword(password)) return res.status(400).json({ error: 'weak_password' });
    if (acceptTerms !== true) return res.status(400).json({ error: 'terms_required' });
    const exists = await db.query('SELECT id FROM app_users WHERE email = ?', [mail]);
    if (exists.length) return res.status(409).json({ error: 'email_taken' });
    const hash = await bcrypt.hash(password, 11);
    const optIn = marketingOptIn === true ? 1 : 0;
    const r = await db.query(
      `INSERT INTO app_users (email, name, password_hash, marketing_opt_in, marketing_opt_in_at, lang, terms_accepted_at)
       VALUES (?, ?, ?, ?, ${optIn ? 'UTC_TIMESTAMP()' : 'NULL'}, ?, UTC_TIMESTAMP())`,
      [mail, String(name || '').trim().slice(0, 120), hash, optIn, LANGS.includes(lang) ? lang : 'de'],
    );
    const user = (await db.query('SELECT * FROM app_users WHERE id = ?', [r.insertId]))[0];
    // Usage collected as a visitor today keeps counting after sign-up.
    if (req.visitorId) await db.query('UPDATE app_usage SET user_id = ? WHERE visitor_id = ? AND user_id IS NULL', [user.id, req.visitorId]);
    const token = await issueToken(user.id, 'verify', 72);
    mailer.send(user.email, 'verify', `${config.baseUrl}/api/auth/verify?token=${token}`, user.lang).catch((e) => console.error('mail', e.message));
    setSession(res, user);
    res.status(201).json({ user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const mail = String((req.body || {}).email || '').trim().toLowerCase();
    const password = (req.body || {}).password;
    const rows = await db.query('SELECT * FROM app_users WHERE email = ?', [mail]);
    const user = rows[0];
    // Always run bcrypt so the response time does not reveal whether the e-mail is registered.
    const ok = await bcrypt.compare(typeof password === 'string' ? password : '', user ? user.password_hash : DUMMY_HASH) && !!user;
    if (!ok) return res.status(401).json({ error: 'invalid_credentials' });
    await db.query('UPDATE app_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [user.id]);
    setSession(res, user);
    res.json({ user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
});

router.get('/me', (req, res) => res.json({ user: publicUser(req.user) }));

router.post('/forgot', authLimiter, async (req, res, next) => {
  try {
    const mail = String((req.body || {}).email || '').trim().toLowerCase();
    const rows = validEmail(mail) ? await db.query('SELECT * FROM app_users WHERE email = ?', [mail]) : [];
    if (rows[0]) {
      const token = await issueToken(rows[0].id, 'reset', 1);
      await mailer.send(rows[0].email, 'reset', `${config.baseUrl}/reset.html?token=${token}`, rows[0].lang).catch((e) => console.error('mail', e.message));
    }
    res.json({ ok: true, mail: config.mailConfigured }); // same answer whether or not the account exists
  } catch (e) { next(e); }
});

router.post('/reset', authLimiter, async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (!validPassword(password)) return res.status(400).json({ error: 'weak_password' });
    const uid = await useToken(token, 'reset');
    if (!uid) return res.status(400).json({ error: 'invalid_token' });
    await db.query('UPDATE app_users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(password, 11), uid]);
    const user = (await db.query('SELECT * FROM app_users WHERE id = ?', [uid]))[0];
    setSession(res, user);
    res.json({ user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/resend-verify', authLimiter, requireUser, async (req, res, next) => {
  try {
    if (req.user.email_verified) return res.json({ ok: true, already: true });
    const token = await issueToken(req.user.id, 'verify', 72);
    await mailer.send(req.user.email, 'verify', `${config.baseUrl}/api/auth/verify?token=${token}`, req.user.lang);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/verify', async (req, res, next) => {
  try {
    const uid = await useToken(String(req.query.token || ''), 'verify');
    if (uid) await db.query('UPDATE app_users SET email_verified = 1 WHERE id = ?', [uid]);
    res.redirect(`/account.html?verified=${uid ? 1 : 0}`);
  } catch (e) { next(e); }
});

module.exports = { router, loadUser, requireUser, requireAdmin, publicUser, isPro, sha256, validPassword, setSession, COOKIE };
