/* Sample invoices covering every tax mode, used by the XML and PDF tests. */
const seller = { name: 'Muster Design GmbH', contact: 'Anna Muster', street: 'Hauptstraße 1', zip: '60311', city: 'Frankfurt am Main', country: 'DE',
  email: 'rechnung@muster-design.de', phone: '+49 69 123456', taxNumber: '045 123 45678', vatId: 'DE123456789',
  iban: 'DE02120300000000202051', bic: 'BYLADEM1001', bank: 'DKB', register: 'HRB 12345, Amtsgericht Frankfurt am Main', manager: 'Anna Muster' };
const buyer = { name: 'Kunde & Söhne KG', contact: 'Max Kunde', street: 'Marktplatz 5', zip: '80331', city: 'München', country: 'DE', email: 'einkauf@kunde.de', reference: '04011000-12345-34' };
const base = { number: 'RE-2026-0001', issueDate: '2026-12-15', deliveryMode: 'date', deliveryDate: '2026-12-10', dueDays: 14, payment: 'transfer', currency: 'EUR',
  intro: 'Vielen Dank für Ihren Auftrag. Wir berechnen Ihnen folgende Leistungen:', closing: 'Mit freundlichen Grüßen',
  items: [{ desc: 'Webdesign Startseite', details: 'Konzept, Entwurf und Umsetzung', qty: '12,5', unit: 'HUR', price: '85', vat: 19 },
          { desc: 'Fachbuch „PDF für Profis"', qty: 2, unit: 'H87', price: '24.90', vat: 7 },
          { desc: 'Hosting <Jahrespaket>', qty: 1, unit: 'ANN', price: '119.99', vat: 19 }] };
const clone = (o) => JSON.parse(JSON.stringify(o));
module.exports = {
  standard: Object.assign(clone(base), { seller, buyer }),
  skonto: Object.assign(clone(base), { seller, buyer, skontoDays: 10, skontoPercent: 2, number: 'RE-2026-0002' }),
  period: Object.assign(clone(base), { seller, buyer, deliveryMode: 'period', periodStart: '2026-11-01', periodEnd: '2026-11-30', number: 'RE-2026-0003' }),
  kleinunternehmer: Object.assign(clone(base), { taxMode: 'kleinunternehmer', seller: Object.assign(clone(seller), { vatId: '', register: '', manager: '' }), buyer: Object.assign(clone(buyer), { reference: '' }), number: 'RE-2026-0004' }),
  reverse: Object.assign(clone(base), { taxMode: 'reverse', seller, buyer: Object.assign(clone(buyer), { name: 'Bau AG', vatId: 'DE987654321' }), number: 'RE-2026-0005' }),
  eu: Object.assign(clone(base), { taxMode: 'eu', seller, buyer: { name: 'Client SARL', street: '1 Rue de Rivoli', zip: '75001', city: 'Paris', country: 'FR', vatId: 'FR40303265045' }, number: 'RE-2026-0006' }),
  export: Object.assign(clone(base), { taxMode: 'export', seller, buyer: { name: 'Client Inc.', street: '5th Avenue 1', zip: '10001', city: 'New York', country: 'US' }, number: 'RE-2026-0007' }),
  storno: Object.assign(clone(base), { type: '381', originalNumber: 'RE-2026-0001', originalDate: '2026-12-15', seller, buyer, number: 'GS-2026-0001' }),
  cash: Object.assign(clone(base), { payment: 'cash', prepaid: 0, seller: Object.assign(clone(seller), { iban: '' }), buyer, number: 'RE-2026-0008' }),
};
