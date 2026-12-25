/*
 * Strict e-mail check for addresses we store or send mail to.
 * Plain addr-spec only: no display names, quotes, angle brackets, backslashes, control or
 * full-width characters – these are what mail libraries' address parsers have misread
 * (envelope going to a different domain than the one validated).
 */
const LOCAL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL = /^(?!-)[A-Za-z0-9\u00C0-\u024F-]{1,63}(?<!-)$/;

function validEmail(e) {
  if (typeof e !== 'string' || e.length > 254) return false;
  const at = e.indexOf('@');
  if (at < 1 || at !== e.lastIndexOf('@')) return false;
  const local = e.slice(0, at);
  const labels = e.slice(at + 1).split('.');
  if (local.length > 64 || !LOCAL.test(local)) return false;
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l))) return false;
  const tld = labels[labels.length - 1];
  return /^[A-Za-z\u00C0-\u024F]{2,}$/.test(tld) || /^xn--[a-z0-9-]+$/i.test(tld);
}

module.exports = { validEmail };
