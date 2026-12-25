/*
 * "Ratgeber" – German how-to articles that answer real search questions and link to the matching tools.
 * Rendered server-side at /ratgeber and /ratgeber/<slug> (German only), listed in sitemap.xml.
 * Body HTML is trusted, hand-written content (no user input).
 */
const GUIDES = [
  {
    slug: 'behoerdenformular-online-ausfuellen',
    title: 'Behördenformular online ausfüllen: Schritt-für-Schritt-Anleitung mit Bildern',
    desc: 'So laden Sie ein amtliches PDF-Formular herunter, füllen es am Handy oder PC aus und drucken es aus – mit Bildern zu jedem Schritt. Für Kindergeld, Jobcenter, Rundfunkbeitrag & mehr.',
    date: '2026-12-25',
    tools: ['fill-form', 'add-text', 'sign-pdf', 'merge-pdf'],
    body: `
<p>Viele Anträge – Kindergeld, Grundsicherungsgeld, Rundfunkbeitrag – gibt es als <b>ausfüllbares PDF</b>. Statt sie auszudrucken und mit dem Kugelschreiber auszufüllen, können Sie die Felder direkt am Handy oder PC ausfüllen. Diese Anleitung zeigt jeden Schritt mit Bildern.</p>
<h2>Schritt 1: Formular finden und herunterladen</h2>
<p>Öffnen Sie die <a href="/formulare">Formular-Bibliothek</a> und wählen Sie Ihr Formular, z. B. den <a href="/formulare/familienkasse/kindergeld-antrag-kg1">Antrag auf Kindergeld (KG1)</a>. Tippen Sie auf <b>„Offizielles Formular herunterladen“</b> – die PDF-Datei kommt direkt von der Behörde.</p>
<figure class="guide-shot"><img src="/img/anleitung/schritt-1-formular-herunterladen.jpg" width="780" height="726" loading="lazy" alt="Formularseite mit den Schaltflächen „Offizielles Formular herunterladen“ und „Im Formular-Ausfüller öffnen“"><figcaption>Auf jeder Formularseite: erst herunterladen, dann im Ausfüller öffnen.</figcaption></figure>
<ul>
<li><b>Android:</b> Die Datei landet im Ordner <b>„Downloads“</b>. Öffnet Chrome das PDF in einer Vorschau, tippen Sie oben auf das Download-Symbol ⬇.</li>
<li><b>iPhone:</b> Im PDF auf das Teilen-Symbol tippen und <b>„In Dateien sichern“</b> wählen.</li>
<li><b>PC:</b> Die Datei liegt meist im Ordner „Downloads“.</li>
</ul>
<h2>Schritt 2: PDF im Formular-Ausfüller öffnen</h2>
<p>Öffnen Sie den <a href="/pdf-formular-ausfuellen">Formular-Ausfüller</a> (oder tippen Sie auf der Formularseite auf <b>„Im Formular-Ausfüller öffnen“</b>) und wählen Sie die heruntergeladene Datei aus. Die Datei wird <b>nicht hochgeladen</b> – sie bleibt auf Ihrem Gerät.</p>
<figure class="guide-shot"><img src="/img/anleitung/schritt-2-pdf-oeffnen.jpg" width="780" height="1440" loading="lazy" alt="Formular-Ausfüller mit der Schaltfläche „Datei auswählen“"><figcaption>„Datei auswählen“ antippen und das PDF aus „Downloads“ wählen.</figcaption></figure>
<p>Manche Behördenformulare zeigen in anderen Programmen den Hinweis, man solle Adobe Reader verwenden. Unser Ausfüller liest die Felder trotzdem aus.</p>
<h2>Schritt 3: Felder ausfüllen</h2>
<p>Alle Felder erscheinen untereinander, mit der Beschriftung aus dem Formular und nach Seiten sortiert. Über die <b>Suche</b> finden Sie Felder schnell – z. B. „Name“, „IBAN“ oder „Geburtsdatum“. Oben sehen Sie, wie viele Felder schon ausgefüllt sind.</p>
<figure class="guide-shot"><img src="/img/anleitung/schritt-3-felder-ausfuellen.jpg" width="780" height="1440" loading="lazy" alt="Ausgefüllte Felder Familienname und Vorname, darüber die Feldsuche"><figcaption>Mit der Suche „Name“ werden nur passende Felder angezeigt.</figcaption></figure>
<ul>
<li>Füllen Sie nur aus, was auf Sie zutrifft – leere Felder sind normal.</li>
<li>Datumsfelder im Format <b>TT.MM.JJJJ</b> ausfüllen, z. B. 01.03.2026.</li>
<li>Umlaute und Sonderzeichen (ä, ö, ü, ß, ş, ł) werden korrekt übernommen.</li>
</ul>
<h2>Schritt 4: Bezahlen und herunterladen</h2>
<p>Tippen Sie auf <b>„Formular ausfüllen“</b>. Sie brauchen ein kostenloses Konto. Das Ausfüllen kostet <b>0,99 € pro Formular</b> inkl. MwSt. – einmalig, kein Abo; das gilt auch für Pro-Mitglieder. Bezahlt wird sicher über Stripe. Danach laden Sie die fertige PDF herunter.</p>
<figure class="guide-shot"><img src="/img/anleitung/schritt-4-herunterladen.jpg" width="780" height="1440" loading="lazy" alt="Fertig-Seite mit der Schaltfläche „Herunterladen“"><figcaption>Fertig: die ausgefüllte PDF herunterladen.</figcaption></figure>
<h2>Schritt 5: Ausdrucken, unterschreiben, abschicken</h2>
<ul>
<li>Die meisten Anträge müssen Sie <b>eigenhändig unterschreiben</b>. Drucken Sie die PDF aus, unterschreiben Sie und schicken Sie sie per Post an die Behörde.</li>
<li>Viele Behörden nehmen Unterlagen auch über ein Online-Postfach an – ob und wie, steht auf der Download-Seite der Behörde.</li>
<li>Mehrere Dateien für einen Antrag (Hauptantrag + Anlagen + Nachweise)? Mit <a href="/pdf-zusammenfuegen">PDF zusammenfügen</a> wird daraus eine Datei.</li>
</ul>
<h2>Das PDF hat keine ausfüllbaren Felder?</h2>
<p>Eingescannte Formulare haben keine Felder. Dann setzen Sie mit <a href="/text-in-pdf-einfuegen">Text zu PDF hinzufügen</a> Ihren Text an jede beliebige Stelle.</p>
<p class="muted">Hinweis: PDF Simpler ist kein Angebot einer Behörde und gibt keine Rechtsberatung. Maßgeblich sind die Ausfüllhinweise der jeweiligen Behörde.</p>`,
  },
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
  {
    slug: 'pdf-bearbeiten-ohne-adobe',
    title: 'PDF bearbeiten ohne Adobe: Was kostenlos im Browser geht',
    desc: 'PDF bearbeiten ohne Acrobat: Text einfügen, unterschreiben, Seiten löschen, drehen und nummerieren – kostenlos im Browser, ohne Installation und ohne Upload.',
    date: '2026-12-08',
    tools: ['add-text', 'sign-pdf', 'delete-pages', 'rotate-pdf', 'page-numbers', 'watermark-pdf'],
    body: `
<p>Für die meisten Alltagsaufgaben brauchen Sie kein Acrobat-Abo. Ein Formular ergänzen, eine Seite entfernen, ein Dokument unterschreiben oder eine schiefe Seite drehen – das geht kostenlos direkt im Browser. Ihre Datei wird dabei nicht hochgeladen, sondern auf Ihrem eigenen Gerät verarbeitet.</p>
<h2>Was Sie ohne Adobe erledigen können</h2>
<ul>
<li><b>Text hinzufügen:</b> Mit <a href="/text-in-pdf-einfuegen">Text in PDF einfügen</a> setzen Sie Namen, Datum oder Notizen an jede Stelle der Seite – Schriftgröße und Farbe sind einstellbar.</li>
<li><b>Unterschreiben:</b> <a href="/pdf-unterschreiben">PDF unterschreiben</a> – mit Maus, Finger oder Touchpad zeichnen und auf der Seite platzieren.</li>
<li><b>Seiten löschen oder umsortieren:</b> <a href="/pdf-seiten-loeschen">PDF-Seiten löschen</a> und <a href="/pdf-sortieren">PDF sortieren</a>.</li>
<li><b>Seiten drehen:</b> <a href="/pdf-drehen">PDF drehen</a> um 90, 180 oder 270 Grad – für alle oder nur bestimmte Seiten.</li>
<li><b>Seitenzahlen und Wasserzeichen:</b> <a href="/pdf-seitenzahlen">Seitenzahlen hinzufügen</a> oder ein <a href="/pdf-wasserzeichen">Wasserzeichen</a> wie „ENTWURF“ setzen.</li>
<li><b>Ränder abschneiden:</b> <a href="/pdf-zuschneiden">PDF zuschneiden</a> entfernt weiße Ränder in Millimetern.</li>
</ul>
<h2>Was nicht geht – und die Alternative</h2>
<p>Vorhandenen Text im PDF direkt umschreiben können Sie mit diesen Werkzeugen nicht. Wenn Sie größere Textänderungen brauchen, wandeln Sie das Dokument mit <a href="/pdf-in-word">PDF in Word</a> um, bearbeiten es in Word und erstellen mit <a href="/word-in-pdf">Word in PDF</a> wieder ein PDF. Bei aufwendigen Layouts sollten Sie das Ergebnis danach prüfen.</p>
<h2>So gehen Sie vor</h2>
<ol>
<li>Wählen Sie das passende Werkzeug und laden Sie Ihre PDF-Datei hinein.</li>
<li>Nehmen Sie die Änderung vor – bei Text und Unterschrift sehen Sie eine Vorschau der Seite.</li>
<li>Laden Sie das bearbeitete PDF herunter. Für mehrere Änderungen öffnen Sie die neue Datei einfach im nächsten Werkzeug.</li>
</ol>
<p>Alle Werkzeuge laufen im Browser auf Windows, Mac, Linux, Android und iPhone – ohne Installation.</p>`,
  },
  {
    slug: 'pdf-in-word-umwandeln',
    title: 'PDF in Word umwandeln: So klappt es – und wo die Grenzen liegen',
    desc: 'PDF in ein bearbeitbares Word-Dokument (.docx) umwandeln: Anleitung, was übernommen wird und was bei gescannten PDFs zu tun ist. Kostenlos, ohne Upload.',
    date: '2026-12-08',
    tools: ['pdf-to-word', 'ocr-pdf', 'word-to-pdf'],
    body: `
<p>Ein PDF ist zum Lesen gedacht, nicht zum Bearbeiten. Wer einen Vertrag anpassen, einen Text weiterverwenden oder ein altes Dokument überarbeiten möchte, wandelt es am einfachsten in eine Word-Datei (.docx) um.</p>
<h2>Anleitung in 3 Schritten</h2>
<ol>
<li>Öffnen Sie <a href="/pdf-in-word">PDF in Word</a> und wählen Sie Ihre PDF-Datei aus.</li>
<li>Die Umwandlung startet direkt in Ihrem Browser – die Datei wird nicht hochgeladen.</li>
<li>Laden Sie die .docx-Datei herunter und öffnen Sie sie in Word, LibreOffice oder Google Docs.</li>
</ol>
<h2>Was wird übernommen?</h2>
<ul>
<li><b>Text und Absätze</b> – in der Reihenfolge des Dokuments.</li>
<li><b>Überschriften</b> – größer gesetzter Text wird fett und größer übernommen.</li>
<li><b>Seitenumbrüche</b> – jede PDF-Seite beginnt in Word auf einer neuen Seite.</li>
</ul>
<p>Bilder, Tabellen, Spalten und das genaue Layout werden nicht nachgebaut. Für Briefe, Verträge und Fließtexte ist das ideal; bei Prospekten oder Formularen mit vielen Kästen müssen Sie in Word nacharbeiten.</p>
<h2>Gescanntes PDF? Erst Text erkennen</h2>
<p>Ein Scan ist nur ein Bild – es gibt keinen Text, den man übernehmen könnte. Machen Sie das PDF deshalb zuerst mit <a href="/ocr-pdf">OCR PDF</a> durchsuchbar (Sprache „Deutsch“ wählen) und wandeln Sie das Ergebnis danach in Word um. Mehr dazu im Ratgeber <a href="/ratgeber/gescanntes-pdf-durchsuchbar-machen">Gescanntes PDF durchsuchbar machen</a>.</p>
<h2>Zurück zum PDF</h2>
<p>Wenn Sie fertig sind, erstellen Sie mit <a href="/word-in-pdf">Word in PDF</a> wieder eine PDF-Datei zum Versenden.</p>`,
  },
  {
    slug: 'fotos-zu-pdf-zusammenfuegen',
    title: 'Mehrere Fotos zu einem PDF zusammenfügen – auch am Handy',
    desc: 'Fotos und Scans vom Handy zu einer PDF-Datei zusammenfügen: Reihenfolge festlegen, A4-Format wählen, Datei klein halten. Kostenlos im Browser, ohne App.',
    date: '2026-12-08',
    tools: ['jpg-to-pdf', 'compress-image', 'merge-pdf', 'compress-pdf'],
    body: `
<p>Rechnungen, Belege, Zeugnisse oder ein ausgefülltes Formular: Oft fotografiert man mehrere Seiten mit dem Handy und muss sie dann als <b>ein</b> PDF verschicken. Dafür brauchen Sie keine App – es geht direkt im Browser Ihres Smartphones oder Computers.</p>
<h2>Anleitung</h2>
<ol>
<li>Öffnen Sie <a href="/jpg-in-pdf">JPG in PDF</a> und wählen Sie alle Fotos auf einmal aus (JPG, PNG, WebP, GIF oder BMP).</li>
<li>Bringen Sie die Bilder in die richtige Reihenfolge.</li>
<li>Wählen Sie das Seitenformat: <b>A4</b> für Dokumente, die gedruckt oder bei Behörden eingereicht werden, oder <b>Wie das Bild</b>, wenn jede Seite genau so groß wie das Foto sein soll. Ausrichtung und Rand lassen sich ebenfalls einstellen.</li>
<li>Laden Sie das fertige PDF herunter.</li>
</ol>
<h2>Tipps für gute Ergebnisse</h2>
<ul>
<li><b>Gerade fotografieren:</b> Legen Sie das Blatt auf eine dunkle Fläche und halten Sie das Handy parallel darüber.</li>
<li><b>Datei klein halten:</b> Handyfotos sind oft mehrere MB groß. Verkleinern Sie sie vorher mit <a href="/bild-komprimieren">Bild komprimieren</a> oder das fertige PDF mit <a href="/pdf-komprimieren">PDF komprimieren</a>.</li>
<li><b>Fotos und PDFs mischen:</b> <a href="/pdf-zusammenfuegen">PDF zusammenfügen</a> nimmt PDFs und Bilder gemeinsam an – praktisch, wenn Sie zu einem vorhandenen PDF noch ein Foto ergänzen möchten.</li>
</ul>
<p>Ihre Fotos werden nicht hochgeladen. Gerade bei Ausweisen, Kontoauszügen oder Gesundheitsunterlagen ist das ein wichtiger Vorteil.</p>`,
  },
  {
    slug: 'pdf-seiten-loeschen-und-extrahieren',
    title: 'PDF-Seiten löschen, einzeln speichern oder aufteilen',
    desc: 'Einzelne Seiten aus einem PDF entfernen, ausgewählte Seiten als neue Datei speichern oder ein PDF in mehrere Teile trennen – kostenlos, ohne Upload.',
    date: '2026-12-08',
    tools: ['delete-pages', 'extract-pages', 'split-pdf', 'organize-pdf'],
    body: `
<p>Leere Rückseiten aus dem Scanner, eine Seite, die nicht mitgeschickt werden soll, oder ein langes Dokument, aus dem Sie nur ein Kapitel brauchen: Für jede dieser Aufgaben gibt es das passende Werkzeug.</p>
<h2>Seiten löschen</h2>
<p>Öffnen Sie <a href="/pdf-seiten-loeschen">PDF-Seiten löschen</a>. Sie sehen alle Seiten als Vorschau, klicken die Seiten an, die weg sollen, und laden das neue PDF herunter.</p>
<h2>Nur bestimmte Seiten behalten</h2>
<p>Mit <a href="/pdf-seiten-extrahieren">PDF-Seiten extrahieren</a> wählen Sie die Seiten aus, die Sie brauchen. Sie entscheiden, ob daraus <b>eine gemeinsame Datei</b> wird oder ob <b>jede Seite einzeln</b> als eigenes PDF gespeichert werden soll.</p>
<h2>Ein PDF in mehrere Teile trennen</h2>
<p><a href="/pdf-teilen">PDF teilen</a> bietet drei Möglichkeiten:</p>
<ul>
<li><b>Nach Bereichen</b>, zum Beispiel „1-3, 4-10, 11-“ – ergibt drei Dateien.</li>
<li><b>Alle X Seiten</b> – etwa jede zweite Seite eine neue Datei.</li>
<li><b>Jede Seite einzeln</b>.</li>
</ul>
<h2>Reihenfolge ändern</h2>
<p>Wenn Seiten nicht fehlen, sondern nur falsch sortiert sind, verschieben Sie sie mit <a href="/pdf-sortieren">PDF sortieren</a> an die richtige Stelle.</p>
<p>Das Original bleibt immer unverändert – Sie erhalten eine neue Datei. Die Bearbeitung findet in Ihrem Browser statt, nichts wird hochgeladen.</p>`,
  },
  {
    slug: 'text-aus-pdf-und-bild-kopieren',
    title: 'Text aus PDF oder Bild kopieren – auch aus Scans und Fotos',
    desc: 'Text aus PDF-Dateien, Screenshots und Fotos herauskopieren: mit Textebene direkt, bei Scans per Texterkennung (OCR) in Deutsch und 10 weiteren Sprachen.',
    date: '2026-12-08',
    tools: ['pdf-to-text', 'ocr-pdf', 'image-to-text'],
    body: `
<p>Sie möchten ein Zitat, eine Adresse oder einen ganzen Absatz aus einem Dokument weiterverwenden, aber das Markieren klappt nicht? Dann liegt der Text entweder ungünstig im PDF – oder es gibt gar keinen Text, weil das Dokument ein Scan oder Foto ist.</p>
<h2>Fall 1: Normales PDF mit Text</h2>
<p>Mit <a href="/pdf-in-text">PDF in Text</a> erhalten Sie den gesamten Text als .txt-Datei, Seite für Seite getrennt. Das funktioniert bei PDFs, die aus Word, aus dem Browser oder aus einem Programm erstellt wurden.</p>
<h2>Fall 2: Gescanntes PDF</h2>
<p>Erscheint keine Textausgabe, enthält das PDF nur Bilder. Dann hilft <a href="/ocr-pdf">OCR PDF</a>: Die Texterkennung liest die Seiten und gibt Ihnen wahlweise ein durchsuchbares PDF oder direkt den reinen Text. Wählen Sie die Sprache des Dokuments – verfügbar sind Deutsch, Englisch, Deutsch+Englisch, Französisch, Spanisch, Italienisch, Türkisch, Polnisch, Arabisch, Russisch und Ukrainisch.</p>
<h2>Fall 3: Foto oder Screenshot</h2>
<p><a href="/bild-in-text">Bild in Text</a> erkennt Text in JPG-, PNG- und anderen Bilddateien, auch in mehreren Bildern auf einmal. Praktisch für Screenshots, abfotografierte Schilder oder Seiten aus einem Buch.</p>
<h2>Tipps für eine gute Erkennung</h2>
<ul>
<li>Scharfe, gut beleuchtete Aufnahmen ohne Schatten liefern die besten Ergebnisse.</li>
<li>Die richtige Sprache wählen – Umlaute wie ä, ö, ü und ß werden dann korrekt erkannt.</li>
<li>Handschrift wird meist nur schlecht erkannt; gedruckter Text funktioniert am besten.</li>
<li>Ergebnis kurz gegenlesen, besonders bei Zahlen und Namen.</li>
</ul>
<p>Die Texterkennung läuft vollständig in Ihrem Browser. Ihre Dokumente werden nicht hochgeladen.</p>`,
  },
];

module.exports = { GUIDES, bySlug: (s) => GUIDES.find((g) => g.slug === s) };
