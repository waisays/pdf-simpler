/* Stripe subscriptions (Checkout + Customer Portal + webhook). Inactive until STRIPE_SECRET_KEY is set. */
const express = require('express');
const config = require('./config');
const db = require('./db');
const { requireUser, isPro } = require('./auth');

let stripe = null;
function getStripe() {
  if (!config.stripeConfigured) return null;
  if (!stripe) stripe = require('stripe')(config.stripe.secretKey);
  return stripe;
}

const router = express.Router();

const WEBHOOK_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
];
// Signing secret of the endpoint this server created itself (when STRIPE_WEBHOOK_SECRET is not set).
let storedWebhookSecret = '';
const webhookSecret = () => config.stripe.webhookSecret || storedWebhookSecret;
// German VAT (19 %, inclusive) put on every Pro invoice, unless STRIPE_TAX_RATE_ID names another rate.
let autoTaxRateId = '';
const taxRateId = () => (config.stripe.automaticTax ? '' : config.stripe.taxRateId || autoTaxRateId);
const status = { webhook: 'off', portal: 'off', vat: 'off' };

const meta = async (k) => { const r = await db.query('SELECT v FROM app_meta WHERE k = ?', [k]); return r[0] ? r[0].v : ''; };
const setMeta = (k, v) => db.query('INSERT INTO app_meta (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', [k, v]);

/**
 * Runs once after the database migration: makes sure Stripe can reach us without manual Dashboard work.
 * - Webhook: with STRIPE_WEBHOOK_SECRET the owner's endpoint is used. Without it, the server creates
 *   its own endpoint for BASE_URL/api/stripe/webhook and keeps the signing secret in app_meta.
 * - Customer portal: creates a default configuration when the account has none (live mode starts without one).
 * Failures are logged only: checkout still works, and /sync + the lazy refresh keep plans correct.
 */
async function setup() {
  const s = getStripe();
  if (!s || !config.dbConfigured) return status;
  const url = `${config.baseUrl}/api/stripe/webhook`;
  if (config.stripe.webhookSecret) {
    status.webhook = 'env';
    // The owner set up their own endpoint: remove the one this server created, or Stripe would keep
    // delivering events signed with a secret we no longer check.
    const id = await meta('stripe_webhook_id').catch(() => '');
    if (id) {
      await s.webhookEndpoints.del(id).catch(() => {});
      await setMeta('stripe_webhook_id', '').catch(() => {});
      await setMeta('stripe_webhook_secret', '').catch(() => {});
    }
  } else if (!/^https:\/\//.test(url)) {
    status.webhook = 'no_https_base_url';
  } else {
    try {
      const id = await meta('stripe_webhook_id');
      const secret = await meta('stripe_webhook_secret');
      let ok = false;
      if (id && secret) {
        try {
          const ep = await s.webhookEndpoints.retrieve(id);
          ok = ep.url === url && ep.status === 'enabled';
          if (ok && WEBHOOK_EVENTS.some((e) => !ep.enabled_events.includes(e) && !ep.enabled_events.includes('*'))) {
            await s.webhookEndpoints.update(id, { enabled_events: WEBHOOK_EVENTS });
          }
        } catch (e) { ok = false; }
      }
      if (ok) {
        storedWebhookSecret = secret;
      } else {
        // Endpoints we created earlier whose secret we no longer have would only produce failed deliveries.
        const list = await s.webhookEndpoints.list({ limit: 100 });
        for (const ep of list.data) {
          if (ep.url === url && ep.metadata && ep.metadata.created_by === 'pdfsimpler-server') {
            await s.webhookEndpoints.del(ep.id).catch(() => {});
          }
        }
        const ep = await s.webhookEndpoints.create({
          url,
          enabled_events: WEBHOOK_EVENTS,
          description: 'PDF Simpler – Pro-Abos (automatisch eingerichtet)',
          metadata: { created_by: 'pdfsimpler-server' },
        });
        await setMeta('stripe_webhook_id', ep.id);
        await setMeta('stripe_webhook_secret', ep.secret);
        storedWebhookSecret = ep.secret;
      }
      status.webhook = 'auto';
    } catch (e) {
      status.webhook = 'error';
      console.error('Stripe webhook setup failed:', e.message);
    }
  }
  if (config.stripe.automaticTax) {
    status.vat = 'stripe-tax';
  } else if (config.stripe.taxRateId) {
    status.vat = 'env';
  } else {
    try {
      const rates = await s.taxRates.list({ active: true, inclusive: true, limit: 100 });
      let rate = rates.data.find((r) => Number(r.percentage) === 19 && (r.country === 'DE' || r.jurisdiction === 'DE'));
      if (!rate) {
        rate = await s.taxRates.create({
          display_name: 'USt.',
          description: 'Umsatzsteuer 19 % (Deutschland)',
          percentage: 19,
          inclusive: true,
          country: 'DE',
          jurisdiction: 'DE',
          tax_type: 'vat',
          metadata: { created_by: 'pdfsimpler-server' },
        });
      }
      autoTaxRateId = rate.id;
      status.vat = 'auto';
    } catch (e) {
      status.vat = 'error';
      console.error('Stripe VAT rate setup failed:', e.message);
    }
  }
  try {
    const cfgs = await s.billingPortal.configurations.list({ is_default: true, limit: 1 });
    if (!cfgs.data.length) {
      await s.billingPortal.configurations.create({
        business_profile: {
          headline: 'PDF Simpler Pro',
          privacy_policy_url: `${config.baseUrl}/datenschutz.html`,
          terms_of_service_url: `${config.baseUrl}/agb.html`,
        },
        default_return_url: `${config.baseUrl}/account.html`,
        features: {
          customer_update: { enabled: true, allowed_updates: ['email', 'address', 'name', 'tax_id'] },
          invoice_history: { enabled: true },
          payment_method_update: { enabled: true },
          subscription_cancel: { enabled: true, mode: 'at_period_end', cancellation_reason: { enabled: true, options: ['too_expensive', 'unused', 'missing_features', 'switched_service', 'other'] } },
        },
      });
    }
    status.portal = 'ok';
  } catch (e) {
    status.portal = 'error';
    console.error('Stripe portal setup failed:', e.message);
  }
  return status;
}

router.get('/plans', (req, res) => {
  res.json({
    currency: config.currency,
    monthly: config.priceMonthly,
    yearly: config.priceYearly,
    freeLimit: config.freeLimit,
    windowHours: config.windowHours,
    paymentsEnabled: config.stripeConfigured,
  });
});

async function ensureCustomer(s, user) {
  if (user.stripe_customer_id) return user.stripe_customer_id;
  const c = await s.customers.create({ email: user.email, name: user.name || undefined, metadata: { app_user_id: String(user.id) } });
  await db.query('UPDATE app_users SET stripe_customer_id = ? WHERE id = ?', [c.id, user.id]);
  return c.id;
}

router.post('/checkout', requireUser, async (req, res, next) => {
  try {
    const s = getStripe();
    if (!s) return res.status(503).json({ error: 'payments_not_configured' });
    if (isPro(req.user) && req.user.stripe_subscription_id) return res.status(409).json({ error: 'already_pro' });
    const interval = req.body && req.body.interval === 'year' ? 'year' : 'month';
    const customer = await ensureCustomer(s, req.user);
    const session = await s.checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: String(req.user.id),
      line_items: [{
        quantity: 1,
        price_data: {
          currency: config.currency,
          unit_amount: interval === 'year' ? config.priceYearly : config.priceMonthly,
          recurring: { interval },
          product_data: { name: interval === 'year' ? 'PDF Simpler Pro (jährlich)' : 'PDF Simpler Pro (monatlich)' },
          tax_behavior: 'inclusive',
        },
        ...(taxRateId() ? { tax_rates: [taxRateId()] } : {}),
      }],
      // Business customers can enter their VAT ID; it is printed on their invoice.
      tax_id_collection: { enabled: true },
      customer_update: { name: 'auto', address: 'auto' },
      allow_promotion_codes: true,
      // Stripe Tax needs the customer's country to pick the right VAT rate.
      billing_address_collection: config.stripe.automaticTax ? 'required' : 'auto',
      ...(config.stripe.automaticTax ? { automatic_tax: { enabled: true } } : {}),
      locale: ['de', 'en', 'fr', 'es', 'it', 'pl', 'tr'].includes(req.user.lang) ? req.user.lang : 'auto',
      subscription_data: { metadata: { app_user_id: String(req.user.id), interval } },
      success_url: `${config.baseUrl}/account.html?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.baseUrl}/pricing.html?checkout=cancel`,
    });
    res.json({ url: session.url });
  } catch (e) { next(e); }
});

router.post('/portal', requireUser, async (req, res, next) => {
  try {
    const s = getStripe();
    if (!s) return res.status(503).json({ error: 'payments_not_configured' });
    if (!req.user.stripe_customer_id) return res.status(400).json({ error: 'no_billing' });
    const p = await s.billingPortal.sessions.create({ customer: req.user.stripe_customer_id, return_url: `${config.baseUrl}/account.html` });
    res.json({ url: p.url });
  } catch (e) { next(e); }
});

/**
 * Called by the account page after Checkout returns, so Pro is active at once even before
 * (or without) the webhook. Only the user's own Checkout Session is accepted.
 */
router.post('/sync', requireUser, async (req, res, next) => {
  try {
    const s = getStripe();
    if (!s) return res.status(503).json({ error: 'payments_not_configured' });
    const sid = req.body && typeof req.body.session_id === 'string' ? req.body.session_id : '';
    let subId = null;
    if (/^cs_[A-Za-z0-9_]+$/.test(sid)) {
      const cs = await s.checkout.sessions.retrieve(sid);
      const mine = cs.client_reference_id === String(req.user.id)
        || (req.user.stripe_customer_id && cs.customer === req.user.stripe_customer_id);
      if (!mine) return res.status(403).json({ error: 'forbidden' });
      subId = cs.subscription;
    } else if (req.user.stripe_subscription_id) {
      subId = req.user.stripe_subscription_id;
    }
    if (subId) await applySubscription(await s.subscriptions.retrieve(typeof subId === 'string' ? subId : subId.id));
    const rows = await db.query('SELECT plan, plan_until FROM app_users WHERE id = ?', [req.user.id]);
    res.json({ pro: isPro(rows[0]) });
  } catch (e) { next(e); }
});

/**
 * Middleware after loadUser: when a Pro period has run out, asks Stripe once about the subscription
 * (renewal or cancellation), so plans stay right even if a webhook was missed. At most every 10 min per user.
 */
const lastRefresh = new Map();
async function refreshExpired(req, res, next) {
  const u = req.user;
  const s = u && u.plan === 'pro' && u.stripe_subscription_id && u.plan_until && new Date(u.plan_until) <= new Date() ? getStripe() : null;
  if (!s) return next();
  const last = lastRefresh.get(u.id) || 0;
  if (Date.now() - last < 10 * 60 * 1000) return next();
  lastRefresh.set(u.id, Date.now());
  try {
    await applySubscription(await s.subscriptions.retrieve(u.stripe_subscription_id));
    const rows = await db.query('SELECT * FROM app_users WHERE id = ?', [u.id]);
    if (rows[0]) req.user = rows[0];
  } catch (e) { console.error('subscription refresh', e.message); }
  next();
}

/** Applies a subscription's state to the user it belongs to. */
async function applySubscription(sub) {
  const uid = parseInt((sub.metadata && sub.metadata.app_user_id) || '0', 10);
  const where = uid ? ['id = ?', uid] : ['stripe_customer_id = ?', sub.customer];
  const active = ['active', 'trialing', 'past_due'].includes(sub.status);
  const periodEnd = sub.current_period_end || (sub.items && sub.items.data[0] && sub.items.data[0].current_period_end);
  const until = periodEnd ? new Date(periodEnd * 1000) : null;
  const interval = sub.items && sub.items.data[0] && sub.items.data[0].price && sub.items.data[0].price.recurring ? sub.items.data[0].price.recurring.interval : null;
  await db.query(
    `UPDATE app_users SET plan = ?, plan_until = ?, plan_interval = ?, stripe_subscription_id = ?, stripe_customer_id = COALESCE(stripe_customer_id, ?) WHERE ${where[0]}`,
    [active ? 'pro' : 'free', active ? until : null, active ? interval : null, active ? sub.id : null, sub.customer, where[1]],
  );
}

/** Must be mounted with express.raw() before the JSON parser. */
async function webhook(req, res) {
  const s = getStripe();
  if (!s || !webhookSecret()) return res.status(503).send('not configured');
  let event;
  try {
    event = s.webhooks.constructEvent(req.body, req.headers['stripe-signature'], webhookSecret());
  } catch (e) {
    return res.status(400).send('bad signature');
  }
  try {
    const o = event.data.object;
    if (/^checkout\.session\.(completed|async_payment_succeeded)$/.test(event.type) && o.mode === 'payment') {
      await require('./forms').grantCredit(o);
    } else if (event.type === 'checkout.session.completed' && o.subscription) {
      await applySubscription(await s.subscriptions.retrieve(o.subscription));
    } else if (/^customer\.subscription\.(created|updated|deleted|paused|resumed)$/.test(event.type)) {
      // Events can arrive out of order – apply Stripe's current state, not the event snapshot.
      let sub = o;
      try { sub = await s.subscriptions.retrieve(o.id); } catch (e) { /* deleted subscriptions: use the snapshot */ }
      await applySubscription(sub);
    }
    res.json({ received: true });
  } catch (e) {
    console.error('webhook', e);
    res.status(500).send('error');
  }
}

module.exports = { router, webhook, applySubscription, getStripe, ensureCustomer, setup, status, refreshExpired };
