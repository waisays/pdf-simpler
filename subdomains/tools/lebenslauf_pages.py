import sys; sys.path.insert(0, __import__('os').path.dirname(__file__))
from page import page
D=__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'lebenslauf') + '/'
B='https://lebenslauf.pdfsimpler.com'
S='lebenslauf'
HOME=('PDF Simpler Lebenslauf',B+'/'); RG=('Ratgeber',B+'/ratgeber/')
CTA='<div class="cta"><div><strong>Jetzt Lebenslauf erstellen</strong><p>3 Vorlagen, Anschreiben nach DIN 5008 und Bewerbungsmappe als eine PDF – kostenlos.</p></div><a class="btn btn-primary" href="/#app">Zum Lebenslauf-Generator</a></div>'
NOTE='<p class="disclaimer">Stand: Dezember 2026. Die Hinweise sind allgemeine Empfehlungen; manche Branchen und Unternehmen haben eigene Gepflogenheiten.</p>'

page(D+'ratgeber/lebenslauf-aufbau.html', site=S,
 title='Lebenslauf richtig aufbauen: Aufbau, Inhalt & Tipps (2026) | PDF Simpler',
 desc='Wie ist ein Lebenslauf aufgebaut? Reihenfolge der Abschnitte, Zeitangaben, Lücken, Foto und persönliche Daten nach AGG, Länge, Unterschrift – mit Checkliste.',
 canonical=B+'/ratgeber/lebenslauf-aufbau', h1='Lebenslauf richtig aufbauen: Aufbau, Inhalt und Tipps',
 crumbs=[HOME,RG,('Lebenslauf-Aufbau',B+'/ratgeber/lebenslauf-aufbau')],
 body='''    <p>Personalverantwortliche überfliegen einen Lebenslauf oft in weniger als einer Minute. Ein klarer Aufbau entscheidet deshalb, ob Ihre Stärken auffallen. In Deutschland ist der <strong>tabellarische Lebenslauf in umgekehrt chronologischer Reihenfolge</strong> Standard: die aktuellste Station steht oben.</p>
    <h2>Die Abschnitte in der üblichen Reihenfolge</h2>
    <ol>
      <li><strong>Persönliche Daten:</strong> Name, Anschrift, Telefon, E-Mail. Optional: Berufsbezeichnung, LinkedIn- oder XING-Profil, Portfolio.</li>
      <li><strong>Kurzprofil</strong> (optional): zwei bis drei Sätze zu Erfahrung, Stärken und Ziel. Besonders hilfreich bei Berufswechsel oder viel Erfahrung.</li>
      <li><strong>Berufserfahrung:</strong> Zeitraum, Position, Arbeitgeber, Ort und zwei bis vier Stichpunkte zu Aufgaben und Erfolgen. Auch Praktika, Werkstudentenjobs und die Ausbildung im Betrieb.</li>
      <li><strong>Ausbildung:</strong> Studium, Berufsausbildung, Schulabschluss. Berufseinsteiger können die Ausbildung vor die Berufserfahrung stellen.</li>
      <li><strong>Weiterbildung und Zertifikate</strong> mit Jahr und Anbieter.</li>
      <li><strong>Kenntnisse:</strong> Sprachen mit Niveau (<a href="/ratgeber/sprachkenntnisse-lebenslauf">A1 bis C2</a>), IT- und Fachkenntnisse, Führerschein.</li>
      <li><strong>Ehrenamt und Interessen</strong> – wenn sie etwas über Sie aussagen oder zur Stelle passen.</li>
      <li><strong>Ort, Datum und Unterschrift</strong> – klassisch üblich, bei Online-Bewerbungen nicht zwingend.</li>
    </ol>
    <h2>Zeitangaben und Lücken</h2>
    <p>Geben Sie Zeiträume im Format <strong>MM/JJJJ</strong> an, also „04/2021 – heute“. Nur Jahreszahlen wirken, als wollten Sie Lücken verdecken. Lücken von wenigen Monaten sind normal. Längere Phasen benennen Sie ehrlich und kurz: „Elternzeit“, „Pflege eines Angehörigen“, „berufliche Neuorientierung mit Weiterbildung in …“, „Arbeitssuchend“.</p>
    <h2>Erfolge statt Aufgabenlisten</h2>
    <p>„Zuständig für den Einkauf“ sagt wenig. Stärker sind konkrete Ergebnisse, möglichst mit Zahlen:</p>
    <table><thead><tr><th>Schwach</th><th>Stark</th></tr></thead><tbody>
      <tr><td>Verantwortlich für Kundenbetreuung</td><td>Betreuung von 120 Geschäftskunden, Kündigungsquote um 18 % gesenkt</td></tr>
      <tr><td>Mitarbeit in Projekten</td><td>Einführung eines Ticketsystems für 40 Nutzer in 3 Monaten</td></tr>
      <tr><td>Buchhaltung</td><td>Monatsabschlüsse in DATEV, Durchlaufzeit von 10 auf 6 Tage verkürzt</td></tr>
    </tbody></table>
    <p>Übernehmen Sie wichtige Begriffe aus der Stellenanzeige. Viele Unternehmen nutzen Bewerbermanagement-Software, die nach Schlagwörtern sucht. Damit sie den Text lesen kann, erzeugt unser Generator eine PDF mit echtem, durchsuchbarem Text statt eines Bildes.</p>
    <h2>Foto und persönliche Angaben</h2>
    <p>Seit dem <strong>Allgemeinen Gleichbehandlungsgesetz (AGG)</strong> von 2006 sind Foto, Geburtsdatum, Geburtsort, Staatsangehörigkeit, Familienstand und Religion freiwillige Angaben. Arbeitgeber sollen sie nicht verlangen. In Deutschland ist ein professionelles Bewerbungsfoto trotzdem noch verbreitet; Urlaubs- oder Selfie-Fotos sollten Sie vermeiden. Bei Bewerbungen aus dem Ausland kann ein Hinweis auf die Arbeitserlaubnis sinnvoll sein.</p>
    <h2>Wie lang darf der Lebenslauf sein?</h2>
    <p>Berufseinsteiger: eine Seite. Mit Berufserfahrung: zwei Seiten. Drei Seiten nur bei langer Laufbahn oder vielen relevanten Projekten. Ältere oder unpassende Stationen können Sie kürzer fassen.</p>
    <h2>Checkliste vor dem Absenden</h2>
    <ul>
      <li>Rechtschreibung von jemand anderem prüfen lassen</li>
      <li>Seriöse E-Mail-Adresse (vorname.nachname@…)</li>
      <li>Zeiträume lückenlos und einheitlich im Format MM/JJJJ</li>
      <li>Datum aktuell, Unterschrift passend zum Anschreiben</li>
      <li>Dateiname wie „Lebenslauf_Vorname_Nachname.pdf“</li>
      <li>Als PDF senden, nicht als Word-Datei</li>
    </ul>
''' + CTA + NOTE,
 faq=[('Muss der Lebenslauf unterschrieben werden?','Bei Bewerbungen per Post ist eine Unterschrift mit Ort und Datum üblich. Bei Online-Bewerbungen ist sie nicht nötig, wirkt aber sorgfältig. Unser Generator setzt auf Wunsch eine digitale Unterschrift ein.'),
      ('Gehört die Grundschule in den Lebenslauf?','Nein. Es genügt der höchste Schulabschluss. Mit Berufsausbildung oder Studium reicht auch dieser oft ohne Schulnoten.'),
      ('Darf ich Hobbys angeben?','Ja, wenn sie etwas über Sie aussagen, etwa Teamsport, Ehrenamt oder ein Hobby mit Bezug zur Stelle. Allgemeine Angaben wie „Lesen, Freunde treffen“ bringen wenig.')])

page(D+'ratgeber/anschreiben-din-5008.html', site=S,
 title='Anschreiben nach DIN 5008: Aufbau, Maße & Muster | PDF Simpler',
 desc='So gestalten Sie ein Bewerbungsanschreiben nach DIN 5008: Ränder, Anschriftfeld, Datum, Betreff, Anrede, Gruß, Unterschrift und Anlagen – plus Formulierungen für Einleitung und Schluss.',
 canonical=B+'/ratgeber/anschreiben-din-5008', h1='Anschreiben nach DIN 5008: Aufbau und Gestaltung',
 crumbs=[HOME,RG,('Anschreiben nach DIN 5008',B+'/ratgeber/anschreiben-din-5008')],
 body='''    <p>Die Norm <strong>DIN 5008</strong> regelt die Gestaltung von Geschäftsbriefen in Deutschland. Für Bewerbungen ist sie nicht vorgeschrieben, aber ein Anschreiben nach DIN 5008 wirkt aufgeräumt und professionell – und passt in jeden Fensterumschlag. Unser Generator setzt das Anschreiben automatisch nach Form B.</p>
    <h2>Die Maße auf einen Blick (Form B)</h2>
    <table><thead><tr><th>Element</th><th>Position</th></tr></thead><tbody>
      <tr><td>Linker Rand</td><td>25 mm</td></tr>
      <tr><td>Rechter Rand</td><td>mindestens 20 mm</td></tr>
      <tr><td>Briefkopf</td><td>oben, 45 mm hoch</td></tr>
      <tr><td>Anschriftfeld</td><td>ab 45 mm vom oberen Rand, 85 mm breit und 45 mm hoch: oben die Rücksendeangabe, darunter bis zu 6 Zeilen Anschrift</td></tr>
      <tr><td>Datum</td><td>rechtsbündig oder in der Informationsblock-Spalte, z. B. „Köln, 15. Dezember 2026“ oder „15.12.2026“</td></tr>
      <tr><td>Betreff</td><td>ohne das Wort „Betreff“, fett, zwei Leerzeilen unter dem Anschriftfeld bzw. Datum</td></tr>
      <tr><td>Anrede</td><td>zwei Leerzeilen unter dem Betreff, endet mit Komma</td></tr>
      <tr><td>Grußformel</td><td>eine Leerzeile nach dem Text, ohne Komma</td></tr>
      <tr><td>Unterschrift</td><td>etwa drei Leerzeilen Platz, darunter der Name in Maschinenschrift</td></tr>
      <tr><td>Anlagen</td><td>eine Leerzeile unter dem Namen, „Anlagen“ als Überschrift</td></tr>
    </tbody></table>
    <h2>Die Anrede</h2>
    <p>Wenn die Stellenanzeige eine Ansprechperson nennt, sprechen Sie sie direkt an: „Sehr geehrte Frau Dr. Weber,“. Akademische Titel gehören in die Anrede, Berufsbezeichnungen nicht. Kennen Sie das Geschlecht nicht, ist „Guten Tag Kim Weber,“ eine neutrale Lösung. Ohne Namen bleibt „Sehr geehrte Damen und Herren,“. Nach dem Komma geht der erste Satz <strong>kleingeschrieben</strong> weiter.</p>
    <h2>Der Text: Einleitung, Hauptteil, Schluss</h2>
    <ul>
      <li><strong>Einleitung:</strong> Warum diese Stelle? Vermeiden Sie „hiermit bewerbe ich mich“ – stärker ist ein konkreter Bezug: „Ihre Stellenanzeige für … hat mich sofort angesprochen, weil …“.</li>
      <li><strong>Hauptteil:</strong> zwei bis drei passende Stärken mit Belegen aus Ihrer Erfahrung. Was bringen Sie mit, das die Stelle verlangt?</li>
      <li><strong>Unternehmen:</strong> Warum genau dieses Unternehmen? Ein Satz mit echtem Bezug wirkt mehr als allgemeines Lob.</li>
      <li><strong>Schluss:</strong> Interesse an einem Gespräch, gegebenenfalls Eintrittstermin und Gehaltsvorstellung, wenn danach gefragt wurde.</li>
    </ul>
    <p>Das Anschreiben sollte <strong>eine Seite</strong> nicht überschreiten. Die Vorschau im Generator zeigt Ihnen sofort, ob der Text passt.</p>
    <h2>Häufige Fehler</h2>
    <ul>
      <li>Den Lebenslauf nacherzählen statt Stärken zu begründen</li>
      <li>Falscher Firmenname oder falsche Ansprechperson aus einer früheren Bewerbung</li>
      <li>Konjunktiv-Ketten („würde mich freuen, wenn ich dürfte“) – lieber klar: „Ich freue mich auf ein Gespräch.“</li>
      <li>Vergessene Platzhalter aus Vorlagen – unser Generator warnt, solange noch [eckige Klammern] im Text stehen</li>
    </ul>
''' + CTA + NOTE,
 faq=[('Muss ein Anschreiben nach DIN 5008 gestaltet sein?','Nein, DIN 5008 ist eine Empfehlung für Geschäftsbriefe, keine Pflicht. Sie sorgt aber für ein ordentliches, vertrautes Bild und passt in Fensterumschläge.'),
      ('Wird das Datum im Anschreiben ausgeschrieben?','Beides ist nach DIN 5008 erlaubt: numerisch (15.12.2026 oder 2026-12-15) oder ausgeschrieben (15. Dezember 2026).'),
      ('Brauche ich überhaupt noch ein Anschreiben?','Viele Unternehmen verzichten inzwischen darauf. Wenn es verlangt wird oder die Stelle Ihnen wichtig ist, ist ein individuelles Anschreiben aber weiterhin ein Vorteil.')])

page(D+'ratgeber/bewerbungsmappe-pdf.html', site=S,
 title='Bewerbungsmappe als PDF: Reihenfolge, Dateigröße & Dateiname | PDF Simpler',
 desc='Bewerbung per E-Mail oder Portal: In welcher Reihenfolge gehören Anschreiben, Deckblatt, Lebenslauf und Zeugnisse in eine PDF? Plus Dateigröße, Dateiname und E-Mail-Text.',
 canonical=B+'/ratgeber/bewerbungsmappe-pdf', h1='Bewerbungsmappe als PDF: so wird sie richtig',
 crumbs=[HOME,RG,('Bewerbungsmappe als PDF',B+'/ratgeber/bewerbungsmappe-pdf')],
 body='''    <p>Die meisten Bewerbungen werden heute per E-Mail oder über ein Bewerberportal verschickt. Personalabteilungen bevorzugen dabei <strong>eine einzige PDF-Datei</strong> statt vieler einzelner Anhänge. Mit unserem Generator erstellen Sie diese Datei in einem Schritt – Ihre Zeugnisse werden direkt im Browser angehängt und nicht hochgeladen.</p>
    <h2>Die richtige Reihenfolge</h2>
    <ol>
      <li><strong>Anschreiben</strong> (wenn es nicht im E-Mail-Text steht oder das Portal ein eigenes Feld hat)</li>
      <li><strong>Deckblatt</strong> (optional)</li>
      <li><strong>Lebenslauf</strong></li>
      <li><strong>Arbeitszeugnisse</strong>, das neueste zuerst</li>
      <li><strong>Ausbildungs- und Studienabschlüsse</strong>, der höchste zuerst</li>
      <li><strong>Weiterbildungen, Zertifikate</strong> und weitere Nachweise</li>
    </ol>
    <h2>Dateigröße</h2>
    <p>Viele Unternehmen und Portale nehmen Anhänge bis etwa <strong>5 MB</strong> an. Die Seiten aus unserem Generator sind nur wenige Kilobyte groß; die Größe entsteht fast nur durch gescannte Zeugnisse. Scannen Sie mit 150–200 dpi in Graustufen oder verkleinern Sie die Datei mit <a href="https://pdfsimpler.com/pdf-komprimieren">PDF komprimieren</a>. Der Generator zeigt Ihnen die Größe und warnt ab 5 MB.</p>
    <h2>Dateiname</h2>
    <p>Wählen Sie einen Namen, der auch im Download-Ordner der Personalabteilung eindeutig ist: <strong>„Bewerbung_Vorname_Nachname.pdf“</strong>. Vermeiden Sie Umlaute, Leerzeichen und Namen wie „Scan001.pdf“. Unser Generator benennt die Dateien automatisch so.</p>
    <h2>Was nicht in die Mappe gehört</h2>
    <ul>
      <li>Passwortschutz – die Empfänger können die Datei sonst oft nicht weiterleiten oder ins System übernehmen</li>
      <li>Schulzeugnisse, wenn Sie bereits einen Berufs- oder Studienabschluss haben</li>
      <li>Fotos von Zeugnissen mit Schatten oder schrägem Blickwinkel – besser scannen oder eine Scan-App verwenden</li>
    </ul>
    <h2>Der E-Mail-Text</h2>
    <p>Halten Sie die E-Mail kurz: Betreff „Bewerbung als … (Kennziffer …)“, Anrede, zwei bis drei Sätze, Hinweis auf die angehängte PDF, Grußformel und vollständige Kontaktdaten. Senden Sie von einer seriösen Adresse.</p>
''' + CTA + NOTE,
 faq=[('Werden meine Zeugnisse hochgeladen?','Nein. Die Bewerbungsmappe entsteht vollständig in Ihrem Browser. Zeugnisse und Zertifikate werden weder hochgeladen noch gespeichert.'),
      ('Kann ich Zeugnisse als Foto anhängen?','Ja, JPG und PNG werden automatisch auf eine A4-Seite gesetzt. Gescannte PDFs sehen meist besser aus.'),
      ('Brauche ich ein Deckblatt?','Nein, es ist optional. Bei Bewerbungen per E-Mail lassen viele es weg; in klassischen Branchen kann es einen guten ersten Eindruck machen.')])

page(D+'ratgeber/sprachkenntnisse-lebenslauf.html', site=S,
 title='Sprachkenntnisse im Lebenslauf angeben: A1 bis C2 erklärt | PDF Simpler',
 desc='Sprachniveaus im Lebenslauf richtig angeben: Was bedeuten A1, A2, B1, B2, C1, C2 und Muttersprache nach dem Gemeinsamen Europäischen Referenzrahmen (GER)? Mit Beispielen.',
 canonical=B+'/ratgeber/sprachkenntnisse-lebenslauf', h1='Sprachkenntnisse im Lebenslauf: A1 bis C2 richtig angeben',
 crumbs=[HOME,RG,('Sprachkenntnisse angeben',B+'/ratgeber/sprachkenntnisse-lebenslauf')],
 body='''    <p>Begriffe wie „gut“ oder „verhandlungssicher“ versteht jeder anders. Klarer sind die Niveaus des <strong>Gemeinsamen Europäischen Referenzrahmens für Sprachen (GER)</strong>, die in ganz Europa verwendet werden. Unser Generator bietet sie als Auswahl an.</p>
    <h2>Die Niveaus im Überblick</h2>
    <table><thead><tr><th>Niveau</th><th>Bezeichnung</th><th>Was Sie können</th><th>Übliche Umschreibung</th></tr></thead><tbody>
      <tr><td>A1</td><td>Anfänger</td><td>Einfache Sätze verstehen und sich vorstellen</td><td>Grundkenntnisse</td></tr>
      <tr><td>A2</td><td>Grundlegende Kenntnisse</td><td>Alltägliche Situationen bewältigen, einfache Auskünfte geben</td><td>Grundkenntnisse</td></tr>
      <tr><td>B1</td><td>Fortgeschrittene Sprachverwendung</td><td>Sich zu vertrauten Themen verständigen, einfache Texte schreiben</td><td>gute Kenntnisse</td></tr>
      <tr><td>B2</td><td>Selbstständige Sprachverwendung</td><td>Fachgespräche führen, sich spontan und fließend verständigen</td><td>sehr gute Kenntnisse</td></tr>
      <tr><td>C1</td><td>Fachkundige Sprachkenntnisse</td><td>Komplexe Texte verstehen, sich im Beruf flexibel und präzise ausdrücken</td><td>fließend, verhandlungssicher</td></tr>
      <tr><td>C2</td><td>Annähernd muttersprachliche Kenntnisse</td><td>Praktisch alles mühelos verstehen und sehr differenziert ausdrücken</td><td>annähernd muttersprachlich</td></tr>
    </tbody></table>
    <h2>So geben Sie Sprachen an</h2>
    <ul>
      <li>Muttersprache zuerst, dann nach Niveau absteigend.</li>
      <li>Ehrlich bleiben: Im Vorstellungsgespräch wird das Niveau oft kurz getestet.</li>
      <li>Zertifikate ergänzen, wenn vorhanden, z. B. „Englisch – C1 (Cambridge Advanced, 2024)“ oder „Deutsch – B2 (telc)“.</li>
      <li>Bei zwei Muttersprachen beide als Muttersprache angeben – das ist ein echter Vorteil.</li>
    </ul>
    <h2>Welches Niveau verlangen Arbeitgeber?</h2>
    <p>Für Bürotätigkeiten mit Kundenkontakt in Deutschland wird für Deutsch meist mindestens B2 erwartet, für viele akademische und regulierte Berufe C1. Steht in der Anzeige „verhandlungssicheres Englisch“, ist ungefähr C1 gemeint, bei „gute Englischkenntnisse“ etwa B1 bis B2.</p>
''' + CTA + NOTE,
 faq=[('Was bedeutet „verhandlungssicher“?','Verhandlungssicher entspricht ungefähr dem Niveau C1: Sie können sich im Beruf flexibel, präzise und spontan ausdrücken, auch in Verhandlungen.'),
      ('Muss ich ein Sprachzertifikat haben?','Nein. Sie können Ihr Niveau selbst einschätzen. Ein Zertifikat macht die Angabe aber überprüfbar und ist bei manchen Stellen gefordert.')])

page(D+'ratgeber/index.html', site=S, article=False,
 title='Ratgeber Bewerbung: Lebenslauf, Anschreiben & Bewerbungsmappe | PDF Simpler',
 desc='Ratgeber rund um die Bewerbung: Lebenslauf-Aufbau, Anschreiben nach DIN 5008, Bewerbungsmappe als PDF und Sprachniveaus A1 bis C2.',
 canonical=B+'/ratgeber/', h1='Ratgeber: Bewerbung, Lebenslauf &amp; Anschreiben',
 crumbs=[HOME,('Ratgeber',B+'/ratgeber/')],
 body='''    <p>Kurze, verständliche Anleitungen für eine überzeugende Bewerbung in Deutschland.</p>
    <div class="steps3">
      <a class="card" style="padding:16px;text-decoration:none;color:inherit" href="/ratgeber/lebenslauf-aufbau"><h3>Lebenslauf richtig aufbauen</h3><p>Reihenfolge, Zeitangaben, Lücken, Foto und Länge.</p></a>
      <a class="card" style="padding:16px;text-decoration:none;color:inherit" href="/ratgeber/anschreiben-din-5008"><h3>Anschreiben nach DIN 5008</h3><p>Maße, Anrede, Aufbau und typische Fehler.</p></a>
      <a class="card" style="padding:16px;text-decoration:none;color:inherit" href="/ratgeber/bewerbungsmappe-pdf"><h3>Bewerbungsmappe als PDF</h3><p>Reihenfolge, Dateigröße, Dateiname und E-Mail-Text.</p></a>
      <a class="card" style="padding:16px;text-decoration:none;color:inherit" href="/ratgeber/sprachkenntnisse-lebenslauf"><h3>Sprachkenntnisse angeben</h3><p>Die Niveaus A1 bis C2 einfach erklärt.</p></a>
    </div>
''' + CTA)

page(D+'datenschutz.html', site=S, article=False,
 title='Datenschutz | PDF Simpler Lebenslauf', desc='Datenschutzhinweise für lebenslauf.pdfsimpler.com: Ihre Bewerbungsdaten bleiben in Ihrem Browser.',
 canonical=B+'/datenschutz', h1='Datenschutzhinweise für lebenslauf.pdfsimpler.com',
 crumbs=[HOME,('Datenschutz',B+'/datenschutz')],
 body='''    <h2>Kurz gesagt</h2>
    <p class="callout">Ihre Bewerbungsdaten werden <strong>nicht</strong> an uns übertragen. Lebenslauf, Anschreiben und Bewerbungsmappe entstehen vollständig in Ihrem Browser. Wir setzen keine Cookies, kein Tracking und keine Analyse-Werkzeuge ein und laden keine Inhalte von fremden Servern.</p>
    <h2>Verantwortlicher</h2>
    <p>Verantwortlich ist der im <a href="https://pdfsimpler.com/impressum.html">Impressum von PDF Simpler</a> genannte Betreiber: PDF Simpler, Waldstraße 42, 63065 Offenbach am Main, E-Mail <a href="mailto:info@pdfsimpler.com">info@pdfsimpler.com</a>, Telefon <a href="tel:+4915563112531">+49 1556 3112531</a>.</p>
    <h2>Speicherung in Ihrem Browser</h2>
    <p>Damit Ihre Angaben beim nächsten Besuch noch da sind, speichert die Anwendung Lebenslauf, Anschreiben, Foto und Unterschrift im lokalen Speicher (localStorage) Ihres Browsers. Diese Daten verlassen Ihr Gerät nicht und sind für uns nicht einsehbar. Anlagen wie Zeugnisse werden nur im Arbeitsspeicher verarbeitet und nicht gespeichert. Sie können alles jederzeit unter „Gespeicherte Daten → Alle Daten löschen“ oder über die Einstellungen Ihres Browsers entfernen. Rechtsgrundlage ist § 25 Abs. 2 Nr. 2 TDDDG (für den von Ihnen gewünschten Dienst unbedingt erforderlich).</p>
    <p>Auf gemeinsam genutzten Geräten sollten Sie Ihre Daten nach der Nutzung löschen, da jeder mit Zugriff auf diesen Browser sie sehen kann.</p>
    <h2>Hosting und Server-Logfiles</h2>
    <p>Die Website wird bei Hostinger International Ltd. gehostet. Beim Aufruf der Seiten verarbeitet der Hoster technisch notwendige Daten (IP-Adresse, Datum und Uhrzeit, aufgerufene Seite, Browsertyp) in Server-Logfiles, um die Website sicher und stabil bereitzustellen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mit dem Hoster besteht ein Vertrag zur Auftragsverarbeitung.</p>
    <h2>Kontakt</h2>
    <p>Wenn Sie uns per E-Mail oder Telefon kontaktieren, verarbeiten wir Ihre Angaben, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. b bzw. f DSGVO).</p>
    <h2>Ihre Rechte</h2>
    <p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO) sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde, etwa beim Hessischen Beauftragten für Datenschutz und Informationsfreiheit.</p>
    <p>Ergänzend gilt die <a href="https://pdfsimpler.com/datenschutz.html">Datenschutzerklärung von pdfsimpler.com</a>.</p>
''')

page(D+'404.html', site=S, article=False, noindex=True,
 title='Seite nicht gefunden | PDF Simpler Lebenslauf', desc='Diese Seite gibt es nicht.', canonical=B+'/404', h1='Seite nicht gefunden',
 crumbs=[HOME,('404',B+'/404')],
 body='''    <p>Diese Seite gibt es nicht (mehr). Vielleicht hilft Ihnen eine dieser Seiten weiter:</p>
    <ul><li><a href="/">Lebenslauf erstellen</a></li><li><a href="/ratgeber/">Ratgeber Bewerbung</a></li><li><a href="https://pdfsimpler.com/">Alle PDF-Werkzeuge</a></li></ul>
''')
print('ok')
