import sys; sys.path.insert(0, __import__('os').path.dirname(__file__))
from page import page
D=__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'rechnung') + '/'
B='https://rechnung.pdfsimpler.com'
HOME=('PDF Simpler Rechnung',B+'/'); RG=('Ratgeber',B+'/ratgeber/')
CTA='<div class="cta"><div><strong>Jetzt Rechnung erstellen</strong><p>Mit Pflichtangaben-Check, ZUGFeRD und XRechnung – kostenlos.</p></div><a class="btn btn-primary" href="/#app">Zum Rechnungsformular</a></div>'
NOTE='<p class="disclaimer">Diese Informationen ersetzen keine Steuerberatung. Stand: Dezember 2026.</p>'

page(D+'ratgeber/pflichtangaben-rechnung.html', site='rechnung',
 title='Pflichtangaben einer Rechnung nach § 14 UStG (mit Checkliste) | PDF Simpler',
 desc='Welche Angaben muss eine Rechnung enthalten? Alle Pflichtangaben nach § 14 Abs. 4 UStG, Kleinbetragsrechnung bis 250 €, Sonderfälle und Korrektur – verständlich erklärt.',
 canonical=B+'/ratgeber/pflichtangaben-rechnung', h1='Pflichtangaben einer Rechnung: die Checkliste nach § 14 UStG',
 crumbs=[HOME,RG,('Pflichtangaben einer Rechnung',B+'/ratgeber/pflichtangaben-rechnung')],
 body='''    <p>Damit Ihr Kunde die Vorsteuer abziehen kann, muss Ihre Rechnung bestimmte Angaben enthalten. Fehlt eine davon, kann das Finanzamt den Vorsteuerabzug verweigern – Ihr Kunde wird dann eine korrigierte Rechnung verlangen. Die Liste steht in § 14 Abs. 4 Umsatzsteuergesetz (UStG).</p>
    <h2>Die 10 Pflichtangaben im Überblick</h2>
    <table><thead><tr><th>#</th><th>Pflichtangabe</th><th>Worauf achten?</th></tr></thead><tbody>
    <tr><td>1</td><td>Vollständiger Name und Anschrift des leistenden Unternehmers</td><td>Ihr Name bzw. Firma wie im Handelsregister, mit Postanschrift</td></tr>
    <tr><td>2</td><td>Vollständiger Name und Anschrift des Leistungsempfängers</td><td>Ein Postfach genügt beim Kunden, eine c/o-Adresse ebenfalls</td></tr>
    <tr><td>3</td><td>Steuernummer oder USt-IdNr. des Leistenden</td><td>Eine von beiden reicht; bei EU-Geschäften ist die USt-IdNr. nötig</td></tr>
    <tr><td>4</td><td>Ausstellungsdatum</td><td>Das Datum, an dem die Rechnung erstellt wird</td></tr>
    <tr><td>5</td><td>Fortlaufende Rechnungsnummer</td><td>Einmalig; Buchstaben, Bindestriche und mehrere Nummernkreise sind erlaubt</td></tr>
    <tr><td>6</td><td>Menge und handelsübliche Bezeichnung</td><td>„Beratung“ allein ist zu ungenau – besser „Steuerberatung Jahresabschluss 2025, 6 Std.“</td></tr>
    <tr><td>7</td><td>Zeitpunkt der Lieferung oder Leistung</td><td>Auch wenn er mit dem Rechnungsdatum übereinstimmt; der Kalendermonat genügt</td></tr>
    <tr><td>8</td><td>Entgelt, nach Steuersätzen aufgeschlüsselt</td><td>Netto je Steuersatz, im Voraus vereinbarte Entgeltminderungen (z. B. Skonto)</td></tr>
    <tr><td>9</td><td>Steuersatz und Steuerbetrag</td><td>Oder ein Hinweis auf die Steuerbefreiung</td></tr>
    <tr><td>10</td><td>Sonderhinweise</td><td>z. B. „Gutschrift“ bei Abrechnung durch den Kunden, Aufbewahrungshinweis bei Bauleistungen an Privatpersonen</td></tr>
    </tbody></table>
    <h2>Sonderfälle mit Pflichthinweis</h2>
    <ul>
      <li><strong>Kleinunternehmer:</strong> keine Umsatzsteuer ausweisen und auf § 19 UStG hinweisen, z. B. „Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.“ <a href="/ratgeber/kleinunternehmer-rechnung">Mehr dazu</a>.</li>
      <li><strong>Reverse Charge (§ 13b UStG):</strong> der Hinweis „Steuerschuldnerschaft des Leistungsempfängers“ und die USt-IdNr. beider Seiten.</li>
      <li><strong>Innergemeinschaftliche Lieferung:</strong> Hinweis auf die Steuerbefreiung und die USt-IdNr. von Ihnen und Ihrem Kunden.</li>
      <li><strong>Ausfuhr in ein Drittland:</strong> Hinweis auf die steuerfreie Ausfuhrlieferung.</li>
    </ul>
    <h2>Kleinbetragsrechnung bis 250 €</h2>
    <p>Bei Rechnungen bis 250 € brutto genügen nach § 33 UStDV weniger Angaben: Name und Anschrift des Leistenden, Ausstellungsdatum, Menge und Bezeichnung, der Bruttobetrag und der Steuersatz (bzw. der Hinweis auf eine Steuerbefreiung). Name des Kunden, Rechnungsnummer und Steuernummer sind dann nicht nötig. Eine vollständige Rechnung ist trotzdem nie falsch.</p>
    <h2>Fristen und Aufbewahrung</h2>
    <p>Für Leistungen an andere Unternehmer müssen Sie die Rechnung innerhalb von sechs Monaten nach der Leistung ausstellen (§ 14 Abs. 2 UStG). Rechnungen sind Buchungsbelege und müssen seit 2025 <strong>acht Jahre</strong> aufbewahrt werden, E-Rechnungen im Originalformat.</p>
    <h2>Fehler in der Rechnung korrigieren</h2>
    <p>Fehlt eine Angabe oder ist sie falsch, stellen Sie eine Rechnungskorrektur aus, die eindeutig auf die ursprüngliche Rechnung verweist (Nummer und Datum). Bei falschen Beträgen ist es üblich, die alte Rechnung zu stornieren und eine neue mit neuer Nummer zu schreiben. In PDF Simpler Rechnung wählen Sie dafür „Rechnungskorrektur / Storno“.</p>
''' + CTA + NOTE,
 faq=[('Muss die Rechnungsnummer lückenlos sein?','Sie muss fortlaufend und einmalig sein. Lücken sind kein Problem, solange jede Nummer nur einmal vergeben wird. Mehrere Nummernkreise, etwa je Jahr oder Filiale, sind erlaubt.'),
      ('Reicht die Steuernummer oder brauche ich eine USt-IdNr.?','Für Rechnungen im Inland reicht eine der beiden. Für Reverse Charge und innergemeinschaftliche Lieferungen brauchen Sie die USt-IdNr.'),
      ('Muss das Leistungsdatum auch angegeben werden, wenn es dem Rechnungsdatum entspricht?','Ja. Es genügt dann der Hinweis „Leistungsdatum entspricht Rechnungsdatum“ bzw. die Angabe des Datums.'),
      ('Wie lange muss ich Rechnungen aufbewahren?','Seit 2025 acht Jahre, beginnend mit dem Ende des Kalenderjahres, in dem die Rechnung ausgestellt wurde.')])

page(D+'ratgeber/e-rechnung-pflicht.html', site='rechnung',
 title='E-Rechnungspflicht 2025–2028: Fristen, Ausnahmen, Formate | PDF Simpler',
 desc='E-Rechnungspflicht in Deutschland: seit 2025 Empfang, ab 2027/2028 Versand. Wer betroffen ist, welche Ausnahmen gelten und welche Formate (XRechnung, ZUGFeRD) zählen.',
 canonical=B+'/ratgeber/e-rechnung-pflicht', h1='E-Rechnungspflicht: was ab 2025, 2027 und 2028 gilt',
 crumbs=[HOME,RG,('E-Rechnungspflicht',B+'/ratgeber/e-rechnung-pflicht')],
 body='''    <p>Mit dem Wachstumschancengesetz wird die elektronische Rechnung zwischen Unternehmen in Deutschland Pflicht. Die Umstellung läuft schrittweise – hier sind die Fristen, die Ausnahmen und was Sie konkret tun müssen.</p>
    <h2>Die Fristen</h2>
    <table><thead><tr><th>Zeitpunkt</th><th>Pflicht</th></tr></thead><tbody>
    <tr><td>seit 1. Januar 2025</td><td>Alle Unternehmen müssen E-Rechnungen <strong>empfangen</strong> und verarbeiten können – auch Kleinunternehmer. Ein E-Mail-Postfach genügt dafür.</td></tr>
    <tr><td>1. Januar 2025 – 31. Dezember 2026</td><td>Papierrechnungen und PDF-Rechnungen dürfen weiter ausgestellt werden; andere elektronische Formate nur mit Zustimmung des Empfängers.</td></tr>
    <tr><td>1. Januar 2027 – 31. Dezember 2027</td><td>Unternehmen mit höchstens 800.000 € Gesamtumsatz im Vorjahr dürfen weiter Papier- und PDF-Rechnungen ausstellen.</td></tr>
    <tr><td>ab 1. Januar 2028</td><td>Alle inländischen Rechnungen zwischen Unternehmen müssen E-Rechnungen sein.</td></tr>
    </tbody></table>
    <h2>Wer ist betroffen – und wer nicht?</h2>
    <p>Die Pflicht gilt für Rechnungen zwischen inländischen Unternehmen (B2B). <strong>Nicht</strong> betroffen sind:</p>
    <ul>
      <li>Rechnungen an Privatpersonen (B2C),</li>
      <li>Kleinbetragsrechnungen bis 250 € brutto,</li>
      <li>Fahrausweise,</li>
      <li>Kleinunternehmer nach § 19 UStG beim <em>Ausstellen</em> – empfangen müssen sie trotzdem können,</li>
      <li>Rechnungen an Kunden im Ausland.</li>
    </ul>
    <p>Rechnungen an öffentliche Auftraggeber des Bundes müssen schon seit 2020 als E-Rechnung kommen, meist als XRechnung mit Leitweg-ID; viele Länder und Kommunen verlangen das ebenfalls.</p>
    <h2>Was zählt als E-Rechnung?</h2>
    <p>Eine E-Rechnung ist eine Rechnung in einem strukturierten elektronischen Format, das der europäischen Norm EN 16931 entspricht und eine automatische Verarbeitung ermöglicht. Dazu gehören:</p>
    <ul>
      <li><strong>XRechnung</strong> – reine XML-Datei nach dem Standard der KoSIT,</li>
      <li><strong>ZUGFeRD ab Version 2.0.1</strong> – PDF mit eingebetteter XML, außer den Profilen MINIMUM und BASIC WL,</li>
      <li>andere Formate (z. B. EDI), wenn die Daten der EN 16931 entsprechen und beide Seiten zustimmen.</li>
    </ul>
    <p class="callout">Ein normales PDF, ein Scan oder ein Foto der Rechnung ist <strong>keine</strong> E-Rechnung, sondern eine „sonstige Rechnung“.</p>
    <h2>Was Sie jetzt tun sollten</h2>
    <ol>
      <li><strong>Empfang sicherstellen:</strong> eine E-Mail-Adresse für Rechnungen festlegen und eine Software, die XRechnung und ZUGFeRD anzeigen kann.</li>
      <li><strong>Versand vorbereiten:</strong> Rechnungen als ZUGFeRD (Profil EN 16931) oder XRechnung erzeugen – zum Beispiel mit <a href="/#app">PDF Simpler Rechnung</a>.</li>
      <li><strong>Archivieren:</strong> E-Rechnungen im Originalformat (die XML-Daten) acht Jahre unveränderbar aufbewahren.</li>
    </ol>
''' + CTA + NOTE,
 faq=[('Muss ich als Kleinunternehmer E-Rechnungen schreiben?','Nein, Kleinunternehmer sind vom Ausstellen ausgenommen. Sie müssen E-Rechnungen aber empfangen können, und dürfen sie freiwillig ausstellen.'),
      ('Reicht es, eine PDF-Rechnung per E-Mail zu schicken?','Bis Ende 2026 ja, für kleinere Unternehmen bis Ende 2027. Danach muss es eine E-Rechnung sein, z. B. ein ZUGFeRD-PDF oder eine XRechnung.'),
      ('Brauche ich Peppol für E-Rechnungen?','Nein. Im B2B-Bereich können E-Rechnungen ganz normal per E-Mail verschickt werden. Peppol ist ein Übertragungsweg, den manche Behörden und Großunternehmen anbieten.'),
      ('Gilt die Pflicht auch für Rechnungen an Privatkunden?','Nein. Für Rechnungen an Privatpersonen gibt es keine E-Rechnungspflicht.')])

page(D+'ratgeber/xrechnung-zugferd-unterschied.html', site='rechnung',
 title='XRechnung oder ZUGFeRD? Unterschied einfach erklärt | PDF Simpler',
 desc='XRechnung vs. ZUGFeRD: Aufbau, Einsatzbereich, Profile und welches Format Sie wann brauchen. Mit Vergleichstabelle und Erklärung der Leitweg-ID.',
 canonical=B+'/ratgeber/xrechnung-zugferd-unterschied', h1='XRechnung oder ZUGFeRD – welches Format brauche ich?',
 crumbs=[HOME,RG,('XRechnung oder ZUGFeRD',B+'/ratgeber/xrechnung-zugferd-unterschied')],
 body='''    <p>Beide Formate sind E-Rechnungen nach der europäischen Norm EN 16931 und erfüllen die E-Rechnungspflicht. Der Unterschied liegt darin, wie sie aussehen und wer sie verlangt.</p>
    <h2>Der Vergleich</h2>
    <table><thead><tr><th></th><th>XRechnung</th><th>ZUGFeRD / Factur-X</th></tr></thead><tbody>
    <tr><td>Aufbau</td><td>Reine XML-Datei</td><td>PDF/A-3 mit eingebetteter XML-Datei</td></tr>
    <tr><td>Für Menschen lesbar</td><td>Nur mit Anzeige-Software</td><td>Ja, wie eine normale PDF-Rechnung</td></tr>
    <tr><td>Herausgeber</td><td>KoSIT (Koordinierungsstelle für IT-Standards)</td><td>FeRD (Forum elektronische Rechnung Deutschland), gemeinsam mit Frankreich als Factur-X</td></tr>
    <tr><td>Typischer Einsatz</td><td>Rechnungen an Behörden (Bund, Länder, Kommunen)</td><td>Rechnungen an Unternehmen</td></tr>
    <tr><td>Leitweg-ID</td><td>Bei Behörden Pflicht (als Käuferreferenz)</td><td>Optional</td></tr>
    <tr><td>Syntax</td><td>UBL oder UN/CEFACT CII</td><td>UN/CEFACT CII</td></tr>
    </tbody></table>
    <h2>ZUGFeRD-Profile: nicht jedes zählt</h2>
    <p>ZUGFeRD gibt es in mehreren Profilen mit unterschiedlich vielen Daten. Die Profile <strong>MINIMUM</strong> und <strong>BASIC WL</strong> enthalten keine vollständigen Rechnungspositionen und gelten deshalb <strong>nicht</strong> als E-Rechnung. Die Profile BASIC, <strong>EN 16931</strong> (auch „COMFORT“), EXTENDED und XRECHNUNG erfüllen die Anforderungen. PDF Simpler Rechnung erzeugt das Profil EN 16931.</p>
    <h2>Was ist die Leitweg-ID?</h2>
    <p>Die Leitweg-ID ist die „Adresse“ einer Behörde für E-Rechnungen, zum Beispiel <code>04011000-12345-34</code>. Sie steht im Auftrag oder Sie erfragen sie bei Ihrem Ansprechpartner. In der XRechnung wird sie als Käuferreferenz (BT-10) übertragen – tragen Sie sie im Feld „Leitweg-ID / Käuferreferenz“ ein.</p>
    <h2>Unsere Empfehlung</h2>
    <ul>
      <li><strong>Kunde ist ein Unternehmen:</strong> ZUGFeRD-PDF – jeder kann es öffnen, die Buchhaltung liest die Daten automatisch.</li>
      <li><strong>Kunde ist eine Behörde:</strong> XRechnung mit Leitweg-ID, hochgeladen über das Portal der Behörde (z. B. ZRE oder OZG-RE des Bundes) oder per Peppol.</li>
      <li><strong>Unsicher?</strong> Fragen Sie Ihren Kunden, welches Format seine Software verarbeitet. Beide entstehen hier aus denselben Angaben.</li>
    </ul>
    <h2>Geprüft nach den offiziellen Regeln</h2>
    <p>Die Dateien von PDF Simpler Rechnung werden gegen die offiziellen Schematron-Regeln der EN 16931 und der XRechnung 3.0 (KoSIT) entwickelt und getestet; die ZUGFeRD-PDFs sind PDF/A-3b-konform.</p>
''' + CTA + NOTE,
 faq=[('Kann ich eine XRechnung öffnen?','Mit einem Viewer, zum Beispiel in Ihrer Buchhaltungssoftware oder einem kostenlosen XRechnung-Viewer. Als Datei ist sie reines XML.'),
      ('Ist Factur-X dasselbe wie ZUGFeRD?','Technisch ja: ZUGFeRD 2 und Factur-X sind identisch, Factur-X ist der französische Name.'),
      ('Darf ich einem Unternehmen eine XRechnung schicken?','Ja. Die XRechnung ist auch zwischen Unternehmen eine gültige E-Rechnung. Viele Empfänger bevorzugen aber ZUGFeRD, weil sie die Rechnung direkt lesen können.')])

page(D+'ratgeber/kleinunternehmer-rechnung.html', site='rechnung',
 title='Rechnung als Kleinunternehmer (§ 19 UStG): Muster & Hinweis | PDF Simpler',
 desc='So schreiben Kleinunternehmer eine korrekte Rechnung: Pflichtangaben, der Hinweis nach § 19 UStG, die neuen Umsatzgrenzen seit 2025 und die E-Rechnung.',
 canonical=B+'/ratgeber/kleinunternehmer-rechnung', h1='Rechnung als Kleinunternehmer: so geht es richtig',
 crumbs=[HOME,RG,('Rechnung als Kleinunternehmer',B+'/ratgeber/kleinunternehmer-rechnung')],
 body='''    <p>Als Kleinunternehmer berechnen Sie keine Umsatzsteuer. Ihre Rechnung braucht trotzdem fast alle Pflichtangaben – und einen Hinweis, warum keine Steuer ausgewiesen ist.</p>
    <h2>Wer ist Kleinunternehmer?</h2>
    <p>Seit 1. Januar 2025 gilt: Ihr Gesamtumsatz lag im <strong>Vorjahr bei höchstens 25.000 €</strong> und liegt im <strong>laufenden Jahr bei höchstens 100.000 €</strong> (jeweils netto). Wird die Grenze von 100.000 € im laufenden Jahr überschritten, endet die Kleinunternehmerregelung sofort – schon für den Umsatz, mit dem die Grenze überschritten wird.</p>
    <h2>Der Pflichthinweis</h2>
    <p>Auf die Rechnung gehört ein Hinweis auf die Steuerbefreiung, zum Beispiel:</p>
    <p class="callout">„Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.“</p>
    <p>PDF Simpler Rechnung fügt diesen Hinweis automatisch ein, wenn Sie „Kleinunternehmer (§ 19 UStG)“ wählen.</p>
    <h2>Diese Angaben brauchen Sie</h2>
    <ul>
      <li>Ihr Name und Ihre Anschrift sowie Name und Anschrift des Kunden</li>
      <li>Ihre Steuernummer (oder USt-IdNr., falls vorhanden)</li>
      <li>Rechnungsdatum und fortlaufende Rechnungsnummer</li>
      <li>Menge und Bezeichnung der Leistung, Leistungsdatum</li>
      <li>Der Rechnungsbetrag – <strong>ohne</strong> Umsatzsteuer</li>
      <li>Der Hinweis auf § 19 UStG</li>
    </ul>
    <h2>Achtung: keine Umsatzsteuer ausweisen</h2>
    <p>Weisen Sie als Kleinunternehmer versehentlich Umsatzsteuer aus, schulden Sie diesen Betrag dem Finanzamt (§ 14c UStG) – Ihr Kunde darf ihn aber nicht als Vorsteuer abziehen. Korrigieren Sie solche Rechnungen umgehend.</p>
    <h2>Kleinunternehmer und E-Rechnung</h2>
    <p>Kleinunternehmer müssen keine E-Rechnungen ausstellen, aber seit 2025 empfangen können. Freiwillig dürfen Sie trotzdem E-Rechnungen schreiben – viele Geschäftskunden freuen sich darüber. Ohne USt-IdNr. wird Ihre Steuernummer in der E-Rechnung als Kennung übertragen.</p>
''' + CTA + NOTE,
 faq=[('Brauche ich als Kleinunternehmer eine Rechnungsnummer?','Ja. Auch Kleinunternehmer müssen fortlaufende, einmalige Rechnungsnummern vergeben.'),
      ('Welche Formulierung ist für den Kleinunternehmer-Hinweis richtig?','Der Wortlaut ist nicht vorgeschrieben. Üblich ist: „Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.“ Wichtig ist, dass der Grund für die fehlende Umsatzsteuer erkennbar ist.'),
      ('Darf ich als Kleinunternehmer Brutto und Netto auf die Rechnung schreiben?','Nein, es gibt nur einen Rechnungsbetrag ohne Umsatzsteuer. Begriffe wie „netto“ oder „zzgl. MwSt.“ sollten Sie vermeiden.')])

page(D+'ratgeber/index.html', site='rechnung', article=False,
 title='Ratgeber Rechnung & E-Rechnung | PDF Simpler',
 desc='Ratgeber rund um Rechnungen: Pflichtangaben, E-Rechnungspflicht, XRechnung und ZUGFeRD, Rechnungen als Kleinunternehmer.',
 canonical=B+'/ratgeber/', h1='Ratgeber: Rechnung &amp; E-Rechnung',
 crumbs=[HOME,('Ratgeber',B+'/ratgeber/')],
 body='''    <p>Verständliche Antworten auf die häufigsten Fragen rund um Rechnungen in Deutschland.</p>
    <div class="steps3">
      <a class="card" style="padding:16px;text-decoration:none;color:inherit" href="/ratgeber/pflichtangaben-rechnung"><h3>Pflichtangaben einer Rechnung</h3><p>Die Checkliste nach § 14 UStG, Kleinbetragsrechnung und Korrektur.</p></a>
      <a class="card" style="padding:16px;text-decoration:none;color:inherit" href="/ratgeber/e-rechnung-pflicht"><h3>E-Rechnungspflicht 2025–2028</h3><p>Fristen, Ausnahmen und welche Formate zählen.</p></a>
      <a class="card" style="padding:16px;text-decoration:none;color:inherit" href="/ratgeber/xrechnung-zugferd-unterschied"><h3>XRechnung oder ZUGFeRD?</h3><p>Der Unterschied, die Profile und die Leitweg-ID.</p></a>
      <a class="card" style="padding:16px;text-decoration:none;color:inherit" href="/ratgeber/kleinunternehmer-rechnung"><h3>Rechnung als Kleinunternehmer</h3><p>Der Hinweis nach § 19 UStG und die neuen Grenzen.</p></a>
    </div>
''' + CTA)

page(D+'datenschutz.html', site='rechnung', article=False,
 title='Datenschutz | PDF Simpler Rechnung', desc='Datenschutzhinweise für rechnung.pdfsimpler.com: Ihre Rechnungsdaten bleiben in Ihrem Browser.',
 canonical=B+'/datenschutz', h1='Datenschutzhinweise für rechnung.pdfsimpler.com',
 crumbs=[HOME,('Datenschutz',B+'/datenschutz')],
 body='''    <h2>Kurz gesagt</h2>
    <p class="callout">Ihre Rechnungsdaten werden <strong>nicht</strong> an uns übertragen. Rechnung, PDF und XML entstehen vollständig in Ihrem Browser. Wir setzen keine Cookies, kein Tracking und keine Analyse-Werkzeuge ein und laden keine Inhalte von fremden Servern.</p>
    <h2>Verantwortlicher</h2>
    <p>Verantwortlich ist der im <a href="https://pdfsimpler.com/impressum.html">Impressum von PDF Simpler</a> genannte Betreiber: PDF Simpler, Waldstraße 42, 63065 Offenbach am Main, E-Mail <a href="mailto:info@pdfsimpler.com">info@pdfsimpler.com</a>, Telefon <a href="tel:+4915563112531">+49 1556 3112531</a>.</p>
    <h2>Speicherung in Ihrem Browser</h2>
    <p>Damit Sie Absender, Kunden, Nummernkreis und die letzten Rechnungen beim nächsten Besuch wieder haben, speichert die Anwendung diese Angaben im lokalen Speicher (localStorage) Ihres Browsers. Diese Daten verlassen Ihr Gerät nicht und sind für uns nicht einsehbar. Sie können sie jederzeit unter „Gespeicherte Daten → Alle Daten löschen“ oder über die Einstellungen Ihres Browsers entfernen. Rechtsgrundlage ist § 25 Abs. 2 Nr. 2 TDDDG (für den von Ihnen gewünschten Dienst unbedingt erforderlich).</p>
    <h2>Hosting und Server-Logfiles</h2>
    <p>Die Website wird bei Hostinger International Ltd. gehostet. Beim Aufruf der Seiten verarbeitet der Hoster technisch notwendige Daten (IP-Adresse, Datum und Uhrzeit, aufgerufene Seite, Browsertyp) in Server-Logfiles, um die Website sicher und stabil bereitzustellen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mit dem Hoster besteht ein Vertrag zur Auftragsverarbeitung.</p>
    <h2>Kontakt</h2>
    <p>Wenn Sie uns per E-Mail oder Telefon kontaktieren, verarbeiten wir Ihre Angaben, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. b bzw. f DSGVO).</p>
    <h2>Ihre Rechte</h2>
    <p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO) sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde, etwa beim Hessischen Beauftragten für Datenschutz und Informationsfreiheit.</p>
    <p>Ergänzend gilt die <a href="https://pdfsimpler.com/datenschutz.html">Datenschutzerklärung von pdfsimpler.com</a>.</p>
''')

page(D+'404.html', site='rechnung', article=False, noindex=True,
 title='Seite nicht gefunden | PDF Simpler Rechnung', desc='Diese Seite gibt es nicht.', canonical=B+'/404', h1='Seite nicht gefunden',
 crumbs=[HOME,('404',B+'/404')],
 body='''    <p>Diese Seite gibt es nicht (mehr). Vielleicht hilft Ihnen eine dieser Seiten weiter:</p>
    <ul><li><a href="/">Rechnung erstellen</a></li><li><a href="/ratgeber/">Ratgeber Rechnung &amp; E-Rechnung</a></li><li><a href="https://pdfsimpler.com/">Alle PDF-Werkzeuge</a></li></ul>
''')
print('ok')
