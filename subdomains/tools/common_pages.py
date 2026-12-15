"""Kontakt and Über-uns pages for every sub-domain site (facts as on pdfsimpler.com)."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from page import page
SITES = {
  'rechnung': ('PDF Simpler Rechnung', 'Rechnungen mit allen Pflichtangaben sowie ZUGFeRD- und XRechnung-Dateien', 'Rechnung erstellen'),
  'lebenslauf': ('PDF Simpler Lebenslauf', 'Lebensläufe, Anschreiben nach DIN 5008 und komplette Bewerbungsmappen', 'Lebenslauf erstellen'),
}
CONTACT = '''<ul>
      <li>E-Mail: <a href="mailto:info@pdfsimpler.com">info@pdfsimpler.com</a></li>
      <li>Telefon: <a href="tel:+4915563112531">+49 1556 3112531</a></li>
      <li>Anschrift: PDF Simpler, Waldstraße 42, 63065 Offenbach am Main, Deutschland</li>
    </ul>'''
for s, (name, what, cta) in SITES.items():
    D = os.path.join(os.path.dirname(__file__), '..', s) + '/'; B = f'https://{s}.pdfsimpler.com'; HOME = (name, B + '/')
    page(D + 'kontakt.html', site=s, article=False, title=f'Kontakt | {name}', desc=f'So erreichen Sie {name}: E-Mail, Telefon und Anschrift.',
         canonical=B + '/kontakt', h1='Kontakt', crumbs=[HOME, ('Kontakt', B + '/kontakt')],
         body=f'''    <p>{name} ist ein Angebot von PDF Simpler. Bei Fragen, Fehlern oder Verbesserungsvorschlägen erreichen Sie uns so:</p>
    {CONTACT}
    <p class="callout">Bitte senden Sie uns keine Rechnungen, Lebensläufe oder andere persönliche Dokumente. Für die Anwendung brauchen wir sie nicht: Alles wird direkt in Ihrem Browser erstellt.</p>
    <p>Weitere Angaben finden Sie im <a href="https://pdfsimpler.com/impressum.html">Impressum</a> und in den <a href="/datenschutz">Datenschutzhinweisen</a>.</p>
''')
    page(D + 'ueber-uns.html', site=s, article=False, title=f'Über uns | {name}', desc=f'{name} ist ein kostenloses Werkzeug von PDF Simpler aus Offenbach am Main – ohne Anmeldung, ohne Upload.',
         canonical=B + '/ueber-uns', h1=f'Über {name}', crumbs=[HOME, ('Über uns', B + '/ueber-uns')],
         body=f'''    <p>{name} gehört zu <a href="https://pdfsimpler.com/">PDF Simpler</a>, einer Sammlung kostenloser PDF-Werkzeuge aus Offenbach am Main. Hier erstellen Sie {what} – kostenlos, ohne Anmeldung und ohne Wasserzeichen.</p>
    <h2>Unser Grundsatz: Ihre Daten bleiben bei Ihnen</h2>
    <p>Alle Dokumente entstehen direkt in Ihrem Browser. Es gibt keinen Upload, keine Cookies und kein Tracking. Ihre Eingaben werden nur lokal auf Ihrem Gerät gespeichert, damit Sie beim nächsten Besuch weiterarbeiten können – und lassen sich jederzeit löschen.</p>
    <h2>Sorgfältig geprüft</h2>
    <p>Die erzeugten PDF-Dateien entsprechen dem Archivstandard PDF/A und werden bei jeder Änderung mit unabhängigen Prüfwerkzeugen getestet. Die Ratgeber-Artikel fassen die geltenden Regeln verständlich zusammen und werden regelmäßig aktualisiert.</p>
    <h2>Kontakt</h2>
    {CONTACT}
    <p><a class="btn btn-primary" href="/#app">{cta}</a></p>
''')
print('ok')
