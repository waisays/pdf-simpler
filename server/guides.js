/*
 * "Ratgeber" – German how-to articles that answer real search questions and link to the matching tools.
 * Rendered server-side at /ratgeber and /ratgeber/<slug> (German only), listed in sitemap.xml.
 * Body HTML is trusted, hand-written content (no user input).
 */
const GUIDES = [
  {
    slug: 'pdf-verkleinern-fuer-email',
    title: 'PDF verkleinern für E-Mail: So bekommen Sie jede Datei unter 10 MB',
    desc: 'PDF zu groß zum Versenden? So verkleinern Sie PDFs kostenlos für E-Mail, Bewerbungsportale und Behörden – ohne Upload, direkt im Browser.',
    date: '2026-12-06',
    tools: ['compress-pdf', 'split-pdf', 'compress-image'],
    body: `
<p>Viele E-Mail-Anbieter erlauben Anhänge nur bis 10 bis 25 MB, Bewerbungsportale und Behörden-Uploads oft sogar nur 2 bis 5 MB. Gescannte Dokumente und PDFs mit vielen Fotos sind schnell größer. Die gute Nachricht: In den meisten Fällen lässt sich die Datei um 50 bis 90 % verkleinern, ohne dass man beim Lesen einen Unterschied sieht.</p>
<h2>Warum sind manche PDFs so groß?</h2>
<ul>
<li><b>Gescannte Seiten</b> bestehen aus Bildern in hoher Auflösung – oft 300 bis 600 DPI, obwohl 150 DPI zum Lesen reichen.</li>
<li><b>Eingebettete Fotos</b> werden von vielen Programmen unkomprimiert übernommen.</li>
<li><b>Mehrfach eingebettete Schriften</b> und alte Bearbeitungsstände blähen die Datei zusätzlich auf.</li>
</ul>
<h2>Anleitung: PDF in 3 Schritten verkleinern</h2>
<ol>
<li>Öffnen Sie <a href="/pdf-komprimieren">PDF komprimieren</a> und wählen Sie Ihre Datei aus.</li>
<li>Wählen Sie die Stufe: <b>Mittel</b> für normale Dokumente, <b>Stark</b> für Scans und bildlastige PDFs.</li>
<li>Laden Sie das Ergebnis herunter – die neue Dateigröße und die Ersparnis in Prozent werden direkt angezeigt.</li>
</ol>
<p>Die Verarbeitung läuft komplett in Ihrem Browser. Ihre Datei wird nicht auf einen Server hochgeladen – wichtig bei Gehaltsabrechnungen, Arztbriefen oder Ausweiskopien.</p>
<h2>Immer noch zu groß? Drei Tricks</h2>
<ul>
<li><b>Aufteilen:</b> Mit <a href="/pdf-teilen">PDF teilen</a> verschicken Sie ein langes Dokument in zwei oder drei Teilen.</li>
<li><b>Unnötige Seiten entfernen:</b> Leere Rückseiten beim Scannen kosten Platz – <a href="/pdf-seiten-loeschen">PDF-Seiten löschen</a> hilft.</li>
<li><b>Fotos vorher verkleinern:</b> Wenn Sie ein PDF aus Handyfotos erstellen, verkleinern Sie die Bilder zuerst mit <a href="/bild-komprimieren">Bild komprimieren</a> und fügen sie dann mit <a href="/jpg-in-pdf">JPG in PDF</a> zusammen.</li>
</ul>
<h2>Welche Größe ist wofür üblich?</h2>
<ul>
<li>E-Mail (Gmail, Outlook, GMX, Web.de): meist 20–25 MB, sicherer unter 10 MB</li>
<li>Bewerbungsportale: häufig 2–5 MB pro Datei</li>
<li>Behörden- und Bürgerportale: oft 5–10 MB</li>
</ul>`,
  },
  {
    slug: 'pdf-zusammenfuegen-anleitung',
    title: 'PDFs zusammenfügen: Anleitung für Windows, Mac, iPhone und Android',
    desc: 'Mehrere PDFs zu einer Datei verbinden – kostenlos, ohne Software und ohne Upload. Schritt-für-Schritt-Anleitung für alle Geräte.',
    date: '2026-12-06',
    tools: ['merge-pdf', 'organize-pdf', 'jpg-to-pdf'],
    body: `
<p>Ob Rechnungen für die Steuererklärung, Unterlagen für den Vermieter oder Kapitel einer Hausarbeit: Oft sollen mehrere PDFs als <b>eine</b> Datei verschickt werden. Dafür brauchen Sie weder Adobe Acrobat noch eine App – ein Browser reicht.</p>
<h2>So geht's auf jedem Gerät</h2>
<ol>
<li>Öffnen Sie <a href="/pdf-zusammenfuegen">PDF zusammenfügen</a> in Chrome, Firefox, Safari oder Edge.</li>
<li>Wählen Sie alle Dateien aus oder ziehen Sie sie in das rote Feld. Auf dem Handy tippen Sie auf „Dateien auswählen“ und markieren mehrere Dateien.</li>
<li>Bringen Sie die Dateien per Drag &amp; Drop in die richtige Reihenfolge.</li>
<li>Klicken Sie auf den roten Knopf – die zusammengefügte PDF wird sofort heruntergeladen.</li>
</ol>
<h2>Windows und Mac</h2>
<p>Am Computer können Sie die Dateien direkt aus dem Explorer bzw. Finder in das Browserfenster ziehen. Die fertige Datei landet in Ihrem Download-Ordner.</p>
<h2>iPhone und iPad</h2>
<p>Tippen Sie auf „Dateien auswählen“ und dann auf „Durchsuchen“, um PDFs aus der Dateien-App oder iCloud Drive zu wählen. Das Ergebnis können Sie über „Teilen“ direkt per Mail oder WhatsApp verschicken.</p>
<h2>Android</h2>
<p>Wählen Sie die PDFs über die Dateiauswahl aus „Downloads“ oder Google Drive. Die zusammengefügte Datei finden Sie danach im Download-Ordner.</p>
<h2>Tipps</h2>
<ul>
<li><b>Fotos mitverbinden:</b> Sie können auch JPG- oder PNG-Bilder hinzufügen – sie werden als eigene Seite eingefügt. Nur Bilder? Dann nutzen Sie <a href="/jpg-in-pdf">JPG in PDF</a>.</li>
<li><b>Seiten nachträglich sortieren:</b> Mit <a href="/pdf-sortieren">PDF sortieren</a> ändern Sie die Reihenfolge einzelner Seiten.</li>
<li><b>Datenschutz:</b> Die Dateien werden nur in Ihrem Browser verarbeitet und nicht hochgeladen.</li>
</ul>`,
  },
  {
    slug: 'pdf-unterschreiben-ohne-drucken',
    title: 'PDF unterschreiben ohne Drucker: digital signieren in einer Minute',
    desc: 'Vertrag oder Formular unterschreiben, ohne zu drucken und zu scannen. Anleitung plus: Wann reicht eine einfache elektronische Signatur?',
    date: '2026-12-06',
    tools: ['sign-pdf', 'add-text', 'protect-pdf'],
    body: `
<p>Drucken, unterschreiben, einscannen, zurückschicken – das kostet Zeit und Papier. Viele Dokumente können Sie stattdessen direkt am Bildschirm unterschreiben.</p>
<h2>Anleitung</h2>
<ol>
<li>Öffnen Sie <a href="/pdf-unterschreiben">PDF unterschreiben</a> und wählen Sie Ihr Dokument.</li>
<li>Erstellen Sie Ihre Unterschrift: mit Maus, Touchpad oder Finger zeichnen – oder Ihren Namen tippen und eine Schreibschrift wählen.</li>
<li>Klicken Sie auf die Stelle der Seite, an der die Unterschrift stehen soll, und passen Sie die Größe an.</li>
<li>Speichern – fertig. Datum oder Ort ergänzen Sie mit <a href="/text-in-pdf-einfuegen">Text in PDF einfügen</a>.</li>
</ol>
<h2>Ist das rechtlich gültig?</h2>
<p>Eine eingefügte Unterschrift ist eine <b>einfache elektronische Signatur</b> im Sinne der EU-Verordnung eIDAS. Sie genügt für viele Alltagsfälle, z. B. Auftragsbestätigungen, Einverständniserklärungen, Stundenzettel oder viele Formulare, bei denen keine bestimmte Form vorgeschrieben ist.</p>
<p>Wo das Gesetz die <b>Schriftform</b> verlangt (z. B. Kündigung eines Arbeitsvertrags nach § 623 BGB, Bürgschaften), reicht sie nicht aus. Dort brauchen Sie eine eigenhändige Unterschrift auf Papier oder eine <b>qualifizierte elektronische Signatur</b>. Im Zweifel fragen Sie bitte eine Anwältin, einen Anwalt oder die Gegenseite, welche Form akzeptiert wird.</p>
<h2>Sicherheit</h2>
<p>Ihr Dokument und Ihre Unterschrift werden nicht hochgeladen, sondern nur in Ihrem Browser verarbeitet. Möchten Sie das unterschriebene PDF zusätzlich absichern, verschlüsseln Sie es mit <a href="/pdf-passwort-schuetzen">PDF mit Passwort schützen</a>.</p>`,
  },
  {
    slug: 'bewerbung-als-pdf',
    title: 'Bewerbung als PDF: Anschreiben, Lebenslauf und Zeugnisse in einer Datei',
    desc: 'So erstellen Sie eine professionelle Bewerbungsmappe als PDF: richtige Reihenfolge, Dateigröße, Dateiname und Seitenzahlen.',
    date: '2026-12-06',
    tools: ['merge-pdf', 'word-to-pdf', 'compress-pdf', 'page-numbers'],
    body: `
<p>Die meisten Arbeitgeber wünschen Bewerbungen heute als <b>eine einzige PDF-Datei</b>. So gehen keine Anhänge verloren und Ihre Unterlagen sehen auf jedem Gerät gleich aus.</p>
<h2>Die übliche Reihenfolge</h2>
<ol>
<li>Deckblatt (optional)</li>
<li>Anschreiben</li>
<li>Lebenslauf</li>
<li>Arbeitszeugnisse – das neueste zuerst</li>
<li>Abschlusszeugnisse und Zertifikate</li>
</ol>
<h2>Schritt für Schritt</h2>
<ol>
<li>Anschreiben und Lebenslauf aus Word speichern: mit <a href="/word-in-pdf">Word in PDF</a>.</li>
<li>Zeugnisse einscannen oder mit dem Handy fotografieren; Fotos mit <a href="/jpg-in-pdf">JPG in PDF</a> umwandeln.</li>
<li>Alles mit <a href="/pdf-zusammenfuegen">PDF zusammenfügen</a> in der richtigen Reihenfolge verbinden.</li>
<li>Optional mit <a href="/pdf-seitenzahlen">Seitenzahlen einfügen</a> nummerieren.</li>
<li>Größe prüfen und bei Bedarf mit <a href="/pdf-komprimieren">PDF komprimieren</a> unter die Grenze des Portals bringen (oft 2–5 MB).</li>
</ol>
<h2>Profi-Tipps</h2>
<ul>
<li><b>Dateiname:</b> „Bewerbung_Vorname_Nachname_Stelle.pdf“ statt „scan0001.pdf“.</li>
<li><b>Titel in den Metadaten:</b> Mit <a href="/pdf-metadaten-bearbeiten">PDF-Metadaten bearbeiten</a> setzen Sie Titel und Autor – das wirkt professioneller.</li>
<li><b>Kein Passwort:</b> Personaler öffnen geschützte Dateien oft nicht. Verzichten Sie bei Bewerbungen auf einen Kennwortschutz.</li>
</ul>`,
  },
  {
    slug: 'gescanntes-pdf-durchsuchbar-machen',
    title: 'Gescanntes PDF durchsuchbar machen: Texterkennung (OCR) einfach erklärt',
    desc: 'Text in gescannten PDFs und Fotos erkennen, kopieren und durchsuchen – kostenlos mit OCR für Deutsch und 9 weitere Sprachen.',
    date: '2026-12-06',
    tools: ['ocr-pdf', 'image-to-text', 'pdf-to-word'],
    body: `
<p>Ein gescanntes Dokument ist für den Computer nur ein Bild: Sie können darin nicht suchen, nichts kopieren und es nicht vorlesen lassen. Texterkennung – kurz <b>OCR</b> (Optical Character Recognition) – macht aus dem Bild wieder echten Text.</p>
<h2>So machen Sie ein PDF durchsuchbar</h2>
<ol>
<li>Öffnen Sie <a href="/ocr-pdf">OCR PDF</a> und wählen Sie den Scan aus.</li>
<li>Wählen Sie die Sprache des Dokuments, z. B. Deutsch oder Deutsch + Englisch.</li>
<li>Ausgabe „PDF“: Sie erhalten das gleiche Dokument mit einer unsichtbaren Textebene. Ausgabe „Text“: Sie erhalten nur den reinen Text.</li>
</ol>
<h2>Text aus Fotos und Screenshots</h2>
<p>Für einzelne Bilder – etwa ein abfotografierter Brief – nutzen Sie <a href="/bild-in-text">Bild in Text</a>. Der erkannte Text lässt sich direkt kopieren.</p>
<h2>So wird das Ergebnis besser</h2>
<ul>
<li>Mit mindestens 300 DPI scannen bzw. scharf und gerade fotografieren.</li>
<li>Gute, gleichmäßige Beleuchtung ohne Schatten.</li>
<li>Die richtige Sprache wählen – sonst werden Umlaute wie ä, ö, ü oft falsch erkannt.</li>
</ul>
<h2>Und dann bearbeiten?</h2>
<p>Ist der Text erkannt, können Sie das PDF mit <a href="/pdf-in-word">PDF in Word</a> in ein bearbeitbares Dokument umwandeln.</p>
<p>Die Texterkennung läuft vollständig in Ihrem Browser. Ihre Dokumente werden nicht hochgeladen.</p>`,
  },
  {
    slug: 'pdf-passwort-schuetzen-und-entfernen',
    title: 'PDF mit Passwort schützen – und das Passwort wieder entfernen',
    desc: 'Vertrauliche PDFs mit AES verschlüsseln und das Kennwort später wieder entfernen. Mit Tipps für sichere Passwörter.',
    date: '2026-12-06',
    tools: ['protect-pdf', 'unlock-pdf', 'watermark-pdf'],
    body: `
<p>Gehaltsabrechnungen, Steuerunterlagen, Verträge oder Gesundheitsdaten sollten Sie nicht ungeschützt per E-Mail verschicken. Ein Passwort sorgt dafür, dass nur die richtige Person die Datei öffnen kann.</p>
<h2>PDF verschlüsseln</h2>
<ol>
<li>Öffnen Sie <a href="/pdf-passwort-schuetzen">PDF mit Passwort schützen</a>.</li>
<li>Geben Sie ein Passwort zweimal ein und speichern Sie.</li>
<li>Teilen Sie das Passwort auf einem <b>anderen Weg</b> mit, z. B. per SMS oder Telefon – nicht in derselben E-Mail.</li>
</ol>
<h2>Wie sieht ein sicheres Passwort aus?</h2>
<ul>
<li>Mindestens 12 Zeichen, besser ein Satz aus vier zufälligen Wörtern.</li>
<li>Kein Geburtsdatum, kein Name, kein „123456“.</li>
<li>Für jede Datei bzw. jeden Empfänger ein eigenes Passwort.</li>
</ul>
<h2>Passwort wieder entfernen</h2>
<p>Wenn Sie das Passwort kennen und es nicht bei jedem Öffnen eingeben möchten, speichern Sie mit <a href="/pdf-entsperren">PDF entsperren</a> eine ungeschützte Kopie. Ohne das Passwort lässt sich eine Datei nicht entsperren – das ist auch gut so.</p>
<h2>Zusätzlich kennzeichnen</h2>
<p>Ein sichtbares <a href="/pdf-wasserzeichen">Wasserzeichen</a> wie „VERTRAULICH“ oder „ENTWURF“ zeigt jedem Leser sofort, wie mit dem Dokument umzugehen ist.</p>
<p>Weder Ihre Datei noch Ihr Passwort verlassen Ihr Gerät – die Verschlüsselung passiert lokal im Browser.</p>`,
  },
];

module.exports = { GUIDES, bySlug: (s) => GUIDES.find((g) => g.slug === s) };
