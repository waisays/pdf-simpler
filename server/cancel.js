/*
 * § 312k BGB "Kündigungsbutton": consumers can cancel a subscription without logging in.
 * The form asks for the data the law lists (name, e-mail, ordinary/extraordinary, reason, date),
 * the receipt is shown at once and sent by e-mail with date and time.
 * The answer is the same whether or not an account exists, so the form reveals nothing about accounts.
 */
const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const db = require('./db');
const mailer = require('./mailer');

const router = express.Router();
const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'too_many_requests' } });
const validEmail = (e) => typeof e === 'string' && e.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const fmt = (d) => new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'Europe/Berlin' }).format(d);

router.post('/', limiter, async (req, res, next) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim().slice(0, 160);
    const email = String(b.email || '').trim().toLowerCase();
    const kind = b.kind === 'extraordinary' ? 'extraordinary' : 'ordinary';
    const reason = String(b.reason || '').trim().slice(0, 1000);
    const effective = b.date && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : 'next_possible';
    if (!name) return res.status(400).json({ error: 'name_required' });
    if (!validEmail(email)) return res.status(400).json({ error: 'invalid_email' });
    if (kind === 'extraordinary' && !reason) return res.status(400).json({ error: 'reason_required' });

    const receivedAt = new Date();
    const reference = crypto.randomBytes(6).toString('hex').toUpperCase();
    const user = (await db.query('SELECT id, stripe_subscription_id FROM app_users WHERE email = ?', [email]))[0];
    let status = user ? 'no_subscription' : 'no_account';
    if (user && user.stripe_subscription_id && config.stripeConfigured) {
      try {
        // Ends at the end of the paid period – the customer keeps what they paid for.
        await require('stripe')(config.stripe.secretKey).subscriptions.update(user.stripe_subscription_id, { cancel_at_period_end: true });
        status = kind === 'extraordinary' ? 'scheduled_review' : 'scheduled';
      } catch (e) {
        console.error('cancel', e.message);
        status = 'manual';
      }
    } else if (user && user.stripe_subscription_id) {
      status = 'manual';
    }
    await db.query('INSERT INTO app_cancellations (reference, user_id, name, email, kind, reason, effective, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [reference, user ? user.id : null, name, email, kind, reason, effective, status]);

    const kindText = kind === 'extraordinary' ? 'außerordentliche Kündigung' : 'ordentliche Kündigung';
    const whenText = effective === 'next_possible' ? 'zum nächstmöglichen Zeitpunkt' : `zum ${effective.split('-').reverse().join('.')}`;
    const text = `Hallo ${name},\n\nwir haben Ihre Kündigung erhalten.\n\nEingang: ${fmt(receivedAt)}\nReferenz: ${reference}\nArt: ${kindText}\nGewünschter Zeitpunkt: ${whenText}\n${reason ? `Grund: ${reason}\n` : ''}E-Mail-Adresse: ${email}\n\nFalls zu dieser Adresse ein PDF-Simpler-Pro-Abo besteht, endet es zum Ende des bereits bezahlten Zeitraums; bis dahin bleibt Pro aktiv. Ein kostenloses Konto können Sie jederzeit in Ihrem Konto selbst löschen.\n\nIhr PDF-Simpler-Team\n${config.baseUrl}`;
    mailer.sendText(email, `Kündigungsbestätigung ${reference} – PDF Simpler`, text).catch((e) => console.error('mail', e.message));
    res.status(201).json({ reference, receivedAt: receivedAt.toISOString(), kind, effective });
  } catch (e) { next(e); }
});

module.exports = { router };
