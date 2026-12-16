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
        ...(config.stripe.taxRateId ? { tax_rates: [config.stripe.taxRateId] } : {}),
      }],
      // Business customers can enter their VAT ID; it is printed on their invoice.
      tax_id_collection: { enabled: true },
      customer_update: { name: 'auto', address: 'auto' },
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      locale: ['de', 'en', 'fr', 'es', 'it', 'pl', 'tr'].includes(req.user.lang) ? req.user.lang : 'auto',
      subscription_data: { metadata: { app_user_id: String(req.user.id), interval } },
      success_url: `${config.baseUrl}/account.html?checkout=success`,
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
  if (!s || !config.stripe.webhookSecret) return res.status(503).send('not configured');
  let event;
  try {
    event = s.webhooks.constructEvent(req.body, req.headers['stripe-signature'], config.stripe.webhookSecret);
  } catch (e) {
    return res.status(400).send('bad signature');
  }
  try {
    const o = event.data.object;
    if (event.type === 'checkout.session.completed' && o.subscription) {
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

module.exports = { router, webhook, applySubscription };
