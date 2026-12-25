/*
 * Business details in one place: used by the JSON-LD on every page, the contact page,
 * the Markdown versions of pages and the MCP server card.
 * Keep them identical to the Impressum.
 */
module.exports = {
  name: 'PDF Simpler',
  email: 'info@pdfsimpler.com',
  // International format, e.g. '+49 69 1234567'. Empty = left out everywhere.
  telephone: process.env.ORG_TELEPHONE || '+49 1556 3112531',
  // Umsatzsteuer-Identifikationsnummer (§ 27a UStG), valid since 14.04.2026.
  vatID: 'DE453176514',
  address: {
    streetAddress: 'Waldstraße 42',
    postalCode: '63065',
    addressLocality: 'Offenbach am Main',
    addressRegion: 'Hessen',
    addressCountry: 'DE',
  },
  // Public profiles of PDF Simpler (social media, directories, Google Business profile …).
  // Add full URLs here, e.g. 'https://www.instagram.com/pdfsimpler'.
  // ORG_SAME_AS (comma-separated) replaces this list.
  sameAs: process.env.ORG_SAME_AS
    ? process.env.ORG_SAME_AS.split(',').map((s) => s.trim()).filter(Boolean)
    : [
      'https://www.instagram.com/pdfsimpler/',
    ],
};
