/* Writes the XRechnung and EN 16931 XML of every sample to the given folder. */
const fs = require('fs'); const path = require('path');
const C = require('../rechnung/js/rechnung-core.js'); const samples = require('./samples.js');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
for (const [k, inv] of Object.entries(samples)) {
  const r = C.check(inv);
  if (r.errors.length || r.xmlErrors.length) console.log(k, 'CHECK', JSON.stringify([...r.errors, ...r.xmlErrors]));
  fs.writeFileSync(path.join(out, k + '.xr.xml'), C.toXml(inv, 'xrechnung'));
  fs.writeFileSync(path.join(out, k + '.en.xml'), C.toXml(inv, 'en16931'));
  const c = C.compute(inv); console.log(k.padEnd(17), 'net', c.lineTotal, 'tax', c.taxTotal, 'grand', c.grand, c.skonto ? 'skonto ' + c.skonto.amount : '');
}
