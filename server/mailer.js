/* Sends transactional mails (password reset, verification). Logs them when SMTP is not configured. */
const nodemailer = require('nodemailer');
const config = require('./config');

let transport = null;
function getTransport() {
  if (!config.mailConfigured) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: { user: config.mail.user, pass: config.mail.pass },
    });
  }
  return transport;
}

const TEXT = {
  de: {
    resetSubject: 'Passwort zurücksetzen – PDF Simpler',
    reset: (url) => `Hallo,\n\nüber den folgenden Link können Sie ein neues Passwort festlegen (1 Stunde gültig):\n\n${url}\n\nWenn Sie das nicht angefordert haben, ignorieren Sie diese E-Mail.\n\nIhr PDF-Simpler-Team`,
    verifySubject: 'E-Mail-Adresse bestätigen – PDF Simpler',
    verify: (url) => `Willkommen bei PDF Simpler!\n\nBitte bestätigen Sie Ihre E-Mail-Adresse:\n\n${url}\n\nIhr PDF-Simpler-Team`,
  },
  en: {
    resetSubject: 'Reset your password – PDF Simpler',
    reset: (url) => `Hello,\n\nUse this link to set a new password (valid for 1 hour):\n\n${url}\n\nIf you did not request this, ignore this e-mail.\n\nThe PDF Simpler team`,
    verifySubject: 'Confirm your e-mail – PDF Simpler',
    verify: (url) => `Welcome to PDF Simpler!\n\nPlease confirm your e-mail address:\n\n${url}\n\nThe PDF Simpler team`,
  },
};

const outbox = []; // last mails, used by tests when SMTP is off

async function send(to, kind, url, lang) {
  const tx = TEXT[lang] || (lang === 'de' ? TEXT.de : TEXT.en);
  const subject = tx[`${kind}Subject`];
  const text = tx[kind](url);
  const t = getTransport();
  if (!t) {
    outbox.push({ to, subject, text, url });
    if (outbox.length > 50) outbox.shift();
    if (!config.production) console.log(`[mail disabled] ${subject} → ${to}: ${url}`);
    return false;
  }
  await t.sendMail({ from: config.mail.from || config.mail.user, to, subject, text });
  return true;
}

/** Plain mail with a ready-made subject and text (e.g. cancellation receipts). */
async function sendText(to, subject, text) {
  const t = getTransport();
  if (!t) {
    outbox.push({ to, subject, text });
    if (outbox.length > 50) outbox.shift();
    if (!config.production) console.log(`[mail disabled] ${subject} → ${to}`);
    return false;
  }
  await t.sendMail({ from: config.mail.from || config.mail.user, to, subject, text });
  return true;
}

module.exports = { send, sendText, outbox };
