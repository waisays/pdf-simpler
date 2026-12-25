/* Central configuration – everything comes from environment variables (set them in hPanel). */
const env = process.env;
const int = (v, d) => (v != null && v !== '' && !Number.isNaN(parseInt(v, 10)) ? parseInt(v, 10) : d);

const production = env.NODE_ENV === 'production';

const config = {
  production,
  port: int(env.PORT, 3000),
  baseUrl: (env.BASE_URL || `http://localhost:${int(env.PORT, 3000)}`).replace(/\/$/, ''),

  db: {
    // "localhost" can resolve to IPv6 (::1), which Hostinger's MySQL users are not granted – use IPv4.
    url: (env.DATABASE_URL || '').replace(/@localhost(?=[:/])/, '@127.0.0.1'),
    host: !env.DB_HOST || env.DB_HOST === 'localhost' ? '127.0.0.1' : env.DB_HOST,
    port: int(env.DB_PORT, 3306),
    user: env.DB_USER || '',
    password: env.DB_PASSWORD || env.DB_PASS || '',
    database: env.DB_NAME || '',
  },

  jwtSecret: env.JWT_SECRET || '',
  sessionDays: int(env.SESSION_DAYS, 30),

  // Free quota: N tasks per rolling window, for visitors and free accounts.
  freeLimit: int(env.FREE_DAILY_LIMIT, 20),
  windowHours: int(env.FREE_WINDOW_HOURS, 24),
  // Every task needs a (free) account. Set REQUIRE_SIGNUP=0 to let visitors use the free quota without one.
  requireSignup: env.REQUIRE_SIGNUP !== '0',

  // Pro pricing (cents). Shown on the pricing page and used for Stripe Checkout.
  currency: (env.CURRENCY || 'eur').toLowerCase(),
  priceMonthly: int(env.PRICE_MONTHLY_CENTS, 599),
  priceYearly: int(env.PRICE_YEARLY_CENTS, 4799),
  // Form filling: first fill of each form free per account, then this price per fill (Pro: unlimited).
  formFillPrice: int(env.FORM_FILL_PRICE_CENTS, 99),
  formProUnlimited: env.FORM_PRO_UNLIMITED === 'true', // default: Pro pays per form like everyone else

  stripe: {
    secretKey: env.STRIPE_SECRET_KEY || '',
    webhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
    // Optional: a Stripe tax rate (txr_…). Without it the server finds or creates "USt. 19 %" (inclusive, DE).
    // Prices stay gross (inkl. 19 % MwSt.); the rate only splits net and VAT on the invoice.
    taxRateId: env.STRIPE_TAX_RATE_ID || '',
    // OSS: STRIPE_AUTOMATIC_TAX=1 lets Stripe Tax charge each EU country's VAT (activate Stripe Tax + OSS registration first).
    automaticTax: env.STRIPE_AUTOMATIC_TAX === '1',
  },

  mail: {
    // Hostinger business mail: SMTP_USER + SMTP_PASS are enough, the host defaults to smtp.hostinger.com.
    host: env.SMTP_HOST || env.EMAIL_HOST || ((env.SMTP_USER || env.EMAIL_USER) ? 'smtp.hostinger.com' : ''),
    port: int(env.SMTP_PORT || env.EMAIL_PORT, 465),
    user: env.SMTP_USER || env.EMAIL_USER || '',
    pass: env.SMTP_PASS || env.EMAIL_PASS || '',
    from: env.MAIL_FROM || env.EMAIL_FROM || '',
  },

  adminEmails: (env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
};

config.dbConfigured = !!(config.db.url || (config.db.user && config.db.database));
config.stripeConfigured = !!config.stripe.secretKey;
config.mailConfigured = !!(config.mail.host && config.mail.user && config.mail.pass);

if (!config.jwtSecret) {
  if (production && config.dbConfigured) {
    throw new Error('JWT_SECRET must be set in production.');
  }
  config.jwtSecret = 'dev-only-secret-change-me';
}

module.exports = config;
