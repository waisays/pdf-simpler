/* Form-filling service: every fill costs FORM_FILL_PRICE_CENTS (default 99) as a one-off Stripe payment, for every
 * account including Pro. FORM_FREE_FILL=true grants one free fill per account; FORM_PRO_UNLIMITED=true frees Pro.
 * A form is identified by a fingerprint of its field names, computed in the browser – the form content and the
 * entries never reach the server. */
const express = require('express');
const config = require('./config');
const db = require('./db');
const { requireUser, isPro } = require('./auth');

// app_form_free holds one row per account: the single free fill (fixed key, so INSERT IGNORE stays atomic).
const FREE_KEY = '0000000000000000';

const FORM_RE = /^[a-f0-9]{16}$/;
const PATH_RE = /^\/[a-z0-9\-/]{0,120}$/;
const router = express.Router();

const priceInfo = () => ({ price: config.formFillPrice, currency: config.currency, paymentsEnabled: config.stripeConfigured });

/** Books one fill. 200 {kind: free|credit|pro}, 401 signup_required, 402 payment_required. */
router.post('/consume', async (req, res, next) => {
  try {
    const form = String((req.body || {}).form || '');
    if (!FORM_RE.test(form)) return res.status(400).json({ error: 'invalid_form' });
    if (!req.user) return res.status(401).json({ error: 'signup_required' });
    if (config.formProUnlimited && isPro(req.user)) return res.json({ ok: true, kind: 'pro' });
    // Optional (FORM_FREE_FILL=true): the account's very first form fill is free.
    if (config.formFreeFill) {
      const free = await db.query('INSERT IGNORE INTO app_form_free (user_id, form_key) VALUES (?, ?)', [req.user.id, FREE_KEY]);
      if (free.affectedRows === 1) return res.json({ ok: true, kind: 'free' });
    }
    // Otherwise use one paid credit (a credit is valid for any form).
    const used = await db.query(
      'UPDATE app_form_credits SET used_at = UTC_TIMESTAMP(), used_form = ? WHERE user_id = ? AND used_at IS NULL ORDER BY id LIMIT 1',
      [form, req.user.id],
    );
    if (used.affectedRows === 1) return res.json({ ok: true, kind: 'credit' });
    res.status(402).json({ error: 'payment_required', ...priceInfo() });
  } catch (e) { next(e); }
});

/** Starts a one-off Stripe payment for one fill. The waiver (§ 356 Abs. 5 BGB) must be given in the dialog. */
router.post('/checkout', requireUser, async (req, res, next) => {
  try {
    const billing = require('./billing');
    const s = billing.getStripe();
    if (!s) return res.status(503).json({ error: 'payments_not_configured' });
    const b = req.body || {};
    const form = String(b.form || '');
    if (!FORM_RE.test(form)) return res.status(400).json({ error: 'invalid_form' });
    if (b.waiver !== true) return res.status(400).json({ error: 'waiver_required' });
    const path = PATH_RE.test(String(b.path || '')) ? b.path : '/pdf-formular-ausfuellen';
    const title = String(b.title || '').replace(/[\u0000-\u001f]/g, '').slice(0, 120);
    const customer = await billing.ensureCustomer(s, req.user);
    const session = await s.checkout.sessions.create({
      mode: 'payment',
      customer,
      client_reference_id: String(req.user.id),
      line_items: [{
        quantity: 1,
        price_data: {
          currency: config.currency,
          unit_amount: config.formFillPrice,
          product_data: { name: 'PDF Simpler – Formular ausfüllen (1 Vorgang)', description: title || undefined },
        },
      }],
      locale: ['de', 'en', 'fr', 'es', 'it', 'pl', 'tr'].includes(req.user.lang) ? req.user.lang : 'auto',
      metadata: { kind: 'form_fill', app_user_id: String(req.user.id), form, waiver_at: new Date().toISOString() },
      payment_intent_data: { metadata: { kind: 'form_fill', app_user_id: String(req.user.id) } },
      success_url: `${config.baseUrl}${path}?formpaid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.baseUrl}${path}`,
    });
    res.json({ url: session.url });
  } catch (e) { next(e); }
});

/** Credits a paid checkout once (idempotent – webhook and return page may both call it). */
async function grantCredit(session) {
  const md = session.metadata || {};
  if (md.kind !== 'form_fill' || session.payment_status !== 'paid') return false;
  const uid = parseInt(md.app_user_id || '0', 10);
  if (!uid) return false;
  const waiver = md.waiver_at && !Number.isNaN(Date.parse(md.waiver_at)) ? new Date(md.waiver_at) : null;
  const r = await db.query(
    'INSERT IGNORE INTO app_form_credits (user_id, stripe_session_id, amount, currency, form_key, waiver_at) VALUES (?, ?, ?, ?, ?, ?)',
    [uid, session.id, session.amount_total || config.formFillPrice, session.currency || config.currency, FORM_RE.test(md.form || '') ? md.form : null, waiver],
  );
  return r.affectedRows === 1;
}

/** Return page from Stripe: confirms the payment straight away (the webhook can arrive later). */
router.post('/confirm', requireUser, async (req, res, next) => {
  try {
    const s = require('./billing').getStripe();
    const id = String((req.body || {}).session || '');
    if (!s || !/^cs_[A-Za-z0-9_]{10,200}$/.test(id)) return res.status(400).json({ error: 'invalid_session' });
    const session = await s.checkout.sessions.retrieve(id);
    if (String((session.metadata || {}).app_user_id) !== String(req.user.id)) return res.status(403).json({ error: 'forbidden' });
    await grantCredit(session);
    res.json({ ok: session.payment_status === 'paid' });
  } catch (e) { next(e); }
});

router.get('/price', (req, res) => res.json(priceInfo()));

module.exports = { router, grantCredit };
