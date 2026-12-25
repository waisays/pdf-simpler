/* Sample CV used by the Lebenslauf tests. */
module.exports = {
  template: 'modern', color: '#0f4c5c', showPhoto: true, showSignature: false,
  person: { firstName: 'Lena', lastName: 'Schäfer-Yılmaz', title: 'Projektmanagerin Digital', street: 'Bergstraße 12', zip: '50667', city: 'Köln', phone: '+49 151 23456789', email: 'lena.schaefer@example.de', linkedin: 'linkedin.com/in/lenaschaefer', birth: '14.03.1992', birthPlace: 'Düsseldorf', nationality: 'deutsch' },
  profile: 'Projektmanagerin mit 8 Jahren Erfahrung in der Einführung digitaler Produkte. Stark in agilen Methoden, Stakeholder-Management und datenbasierten Entscheidungen.',
  experience: [
    { from: '04/2021', current: true, position: 'Senior Projektmanagerin', company: 'Rheinwerk Digital GmbH', place: 'Köln', tasks: 'Leitung von 5 Produktteams (35 Personen)\nEinführung von Scrum und OKR, Lieferzeit um 30 % verkürzt\nBudgetverantwortung 2,4 Mio. €' },
    { from: '2017-09', to: '2021-03', position: 'Projektmanagerin', company: 'Media Solutions AG', place: 'Düsseldorf', tasks: 'Relaunch des Kundenportals mit 1,2 Mio. Nutzern\nSteuerung externer Dienstleister' },
    { from: '08/2015', to: '08/2017', position: 'Trainee Marketing & Vertrieb', company: 'Handelshaus Nord KG', place: 'Hamburg', tasks: 'Kampagnenplanung und Reporting' },
  ],
  education: [
    { from: '10/2011', to: '07/2015', degree: 'Bachelor of Arts Medienmanagement', school: 'Hochschule Düsseldorf', place: 'Düsseldorf', grade: '1,7', details: 'Bachelorarbeit: Agile Methoden in Medienunternehmen' },
    { from: '2002', to: '2011', degree: 'Abitur', school: 'Goethe-Gymnasium', place: 'Düsseldorf', grade: '2,1' },
  ],
  training: [{ date: '2023', title: 'Professional Scrum Master I (PSM I)', provider: 'Scrum.org' }, { date: '05/2022', title: 'Datenschutz-Grundlagen (DSGVO)', provider: 'IHK Köln' }],
  languages: [{ name: 'Deutsch', level: 'Muttersprache' }, { name: 'Türkisch', level: 'Muttersprache' }, { name: 'Englisch', level: 'C1 – fließend' }, { name: 'Spanisch', level: 'A2 – Grundkenntnisse' }],
  skills: [{ name: 'Jira & Confluence', level: 5 }, { name: 'MS Office / Excel', level: 4 }, { name: 'Power BI', level: 3 }, { name: 'SQL', level: 2 }],
  extras: { license: 'Klasse B', interests: 'Laufen, Fotografie, Kochen', volunteer: 'Mentorin bei „Joblinge“ seit 2020' },
  place: 'Köln', date: '2026-12-15',
  letter: { company: 'Beispiel Software GmbH', department: 'Personalabteilung', contactSalutation: 'Frau', contactName: 'Dr. Weber', street: 'Am Hafen 3', zip: '20457', city: 'Hamburg', position: 'Head of Project Management', reference: 'PM-2026-17', place: 'Köln', date: '2026-12-15',
    body: 'mit großem Interesse habe ich Ihre Stellenausschreibung gelesen. Als Projektmanagerin mit acht Jahren Erfahrung in der Einführung digitaler Produkte möchte ich meine Kompetenzen gern in Ihr Team einbringen.\n\nBei der Rheinwerk Digital GmbH leite ich derzeit fünf Produktteams. Durch die Einführung von Scrum und OKR konnten wir die Lieferzeit um 30 % verkürzen. Dabei schätze ich besonders die enge Zusammenarbeit mit Fachbereichen und Entwicklung.\n\nIhr Unternehmen überzeugt mich durch seine klare Ausrichtung auf nutzerfreundliche Software. Gern überzeuge ich Sie in einem persönlichen Gespräch von meiner Motivation. Mein frühestmöglicher Eintrittstermin ist der 1. April 2027, meine Gehaltsvorstellung liegt bei 85.000 € brutto im Jahr.',
    closing: 'Mit freundlichen Grüßen', attachments: 'Arbeitszeugnis Rheinwerk Digital GmbH\nBachelorzeugnis\nZertifikat PSM I' },
};
