/* Free quota: FREE_DAILY_LIMIT tasks per rolling FREE_WINDOW_HOURS for visitors and free accounts. Pro = unlimited. */
const crypto = require('crypto');
const express = require('express');
const config = require('./config');
const db = require('./db');
const { isPro, sha256 } = require('./auth');

const VID = 'ps_vid';
const TOOL_RE = /^[a-z0-9-]{2,60}$/;

/** Gives every browser a random, signed visitor id (used only for the free quota). */
function visitor(req, res, next) {
  req.ipHash = sha256(`${config.jwtSecret}|${req.ip}`);
  // With sign-up required, guests are not counted – so no visitor cookie is set for them.
  if (config.requireSignup) return next();
  let vid = req.signedCookies && req.signedCookies[VID];
  if (!vid || !/^[a-f0-9]{32}$/.test(vid)) {
    vid = crypto.randomBytes(16).toString('hex');
    res.cookie(VID, vid, { signed: true, httpOnly: true, sameSite: 'lax', secure: config.production, maxAge: 365 * 86400 * 1000, path: '/' });
  }
  req.visitorId = vid;
  next();
}

async function status(req) {
  const limit = config.freeLimit;
  const windowH = config.windowHours;
  if (isPro(req.user)) return { plan: 'pro', limit: null, used: 0, remaining: null, resetAt: null };
  if (config.requireSignup && !req.user) return { plan: 'guest', signupRequired: true, limit, windowHours: windowH, loggedIn: false };
  let rows;
  if (req.user) {
    rows = await db.query(
      'SELECT COUNT(*) AS n, MIN(created_at) AS first FROM app_usage WHERE user_id = ? AND created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? HOUR)',
      [req.user.id, windowH],
    );
  } else {
    // Visitors are counted per browser; a looser per-IP cap stops cookie clearing without punishing shared offices.
    rows = await db.query(
      `SELECT GREATEST(
          (SELECT COUNT(*) FROM app_usage WHERE visitor_id = ? AND created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? HOUR)),
          FLOOR((SELECT COUNT(*) FROM app_usage WHERE ip_hash = ? AND user_id IS NULL AND created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? HOUR)) / 3)
        ) AS n,
        (SELECT MIN(created_at) FROM app_usage WHERE visitor_id = ? AND created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? HOUR)) AS first`,
      [req.visitorId, windowH, req.ipHash, windowH, req.visitorId, windowH],
    );
  }
  const used = Number(rows[0].n) || 0;
  const first = rows[0].first ? new Date(rows[0].first) : null;
  return {
    plan: 'free',
    limit,
    used: Math.min(used, limit),
    remaining: Math.max(0, limit - used),
    resetAt: first ? new Date(first.getTime() + windowH * 3600 * 1000).toISOString() : null,
    windowHours: windowH,
    loggedIn: !!req.user,
  };
}

const router = express.Router();

router.get('/', async (req, res, next) => {
  try { res.json(await status(req)); } catch (e) { next(e); }
});

/** Called by the browser right before a tool runs. 402 = quota used up. */
router.post('/consume', async (req, res, next) => {
  try {
    const tool = String((req.body || {}).tool || '');
    if (!TOOL_RE.test(tool)) return res.status(400).json({ error: 'invalid_tool' });
    const s = await status(req);
    if (s.plan === 'guest') return res.status(401).json({ error: 'signup_required', ...s });
    if (s.plan === 'free' && s.remaining <= 0) {
      return res.status(402).json({ error: 'limit_reached', ...s });
    }
    await db.query('INSERT INTO app_usage (user_id, visitor_id, ip_hash, tool) VALUES (?, ?, ?, ?)', [req.user ? req.user.id : null, req.visitorId, req.ipHash, tool]);
    res.json({ ok: true, ...(s.plan === 'pro' ? s : { ...s, used: s.used + 1, remaining: s.remaining - 1, resetAt: s.resetAt || new Date(Date.now() + config.windowHours * 3600 * 1000).toISOString() }) });
  } catch (e) { next(e); }
});

/** Deletes old usage rows (data minimisation). */
async function cleanup() {
  if (!config.dbConfigured) return;
  try {
    await db.query('DELETE FROM app_usage WHERE created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)');
    await db.query('UPDATE app_usage SET ip_hash = NULL, visitor_id = NULL WHERE created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY) AND (ip_hash IS NOT NULL OR visitor_id IS NOT NULL)');
    await db.query('DELETE FROM app_tokens WHERE expires_at < UTC_TIMESTAMP()');
  } catch (e) { console.error('cleanup', e.message); }
}

module.exports = { router, visitor, status, cleanup };
