/*
 * Unique, keyword-focused copy per tool page (German first, English second).
 * Other languages fall back to English for the long text; titles/descriptions still come from the
 * language files. Rendered server-side by server/seo.js so crawlers see it without JavaScript.
 *  kw    – main German search phrase (goes into <title> and H2)
 *  intro – 2–3 sentences of unique body text
 *  faq   – tool-specific questions (also emitted as FAQPage JSON-LD)
 */
const PRIV_DE = 'Die Verarbeitung läuft komplett in Ihrem Browser – die Datei wird nicht hochgeladen.';
const PRIV_EN = 'Everything runs in your browser – the file is never uploaded.';

module.exports = {
  'merge-pdf': {
    de: { kw: 'PDF zusammenfügen', title: 'PDF zusammenfügen – mehrere PDFs kostenlos zu einer Datei verbinden',
      intro: 'Mit PDF Simpler verbinden Sie mehrere PDF-Dateien in Sekunden zu einem einzigen Dokument. Reihenfolge per Drag & Drop festlegen, auf Wunsch auch JPG- oder PNG-Bilder dazwischen einfügen – fertig. ' + PRIV_DE,
      faq: [
        ['Wie füge ich mehrere PDFs zu einer Datei zusammen?', 'Dateien auswählen oder hineinziehen, Reihenfolge per Drag & Drop anpassen und auf „PDF zusammenfügen“ klicken. Die fertige Datei wird sofort heruntergeladen.'],
        ['Kann ich auch Bilder mit PDFs zusammenfügen?', 'Ja. JPG-, PNG- und WebP-Bilder werden automatisch als eigene Seite in das neue PDF übernommen.'],
        ['Wie viele PDFs kann ich auf einmal zusammenfügen?', 'Es gibt kein festes Limit. Die Grenze setzt nur der Arbeitsspeicher Ihres Geräts – Dutzende Dateien sind problemlos möglich.'],
      ] },
    en: { kw: 'Merge PDF', title: 'Merge PDF – combine PDF files into one for free',
      intro: 'Combine several PDF files into one document in seconds. Drag to reorder, mix in JPG or PNG images if you like, and download. ' + PRIV_EN,
      faq: [
        ['How do I merge several PDFs into one file?', 'Select or drop your files, drag them into the right order and click “Merge PDF”. The result downloads instantly.'],
        ['Can I merge images with PDFs?', 'Yes. JPG, PNG and WebP images are added as their own pages.'],
        ['How many PDFs can I merge at once?', 'There is no fixed limit – only your device memory. Dozens of files work fine.'],
      ] },
  },
  'split-pdf': {
    de: { kw: 'PDF teilen', title: 'PDF teilen – PDF trennen und Seiten aufteilen, kostenlos',
      intro: 'PDF trennen leicht gemacht: Teilen Sie ein Dokument nach Seitenbereichen (z. B. 1-3, 4-), alle n Seiten oder in lauter Einzelseiten. Mehrere Ergebnisse erhalten Sie gesammelt als ZIP. ' + PRIV_DE,
      faq: [
        ['Wie kann ich ein PDF in mehrere Dateien trennen?', 'PDF öffnen, Modus wählen (Bereiche, alle n Seiten oder jede Seite einzeln) und auf „PDF teilen“ klicken. Mehrere Dateien kommen als ZIP.'],
        ['Wie gebe ich Seitenbereiche an?', 'Mit Kommas und Bindestrichen, z. B. „1-2, 5, 7-“. „7-“ bedeutet von Seite 7 bis zum Ende.'],
        ['Bleibt die Qualität beim Teilen erhalten?', 'Ja. Die Seiten werden unverändert kopiert – Text, Bilder und Schriften bleiben identisch.'],
      ] },
    en: { kw: 'Split PDF', title: 'Split PDF – separate PDF pages online for free',
      intro: 'Split a PDF by page ranges (e.g. 1-3, 4-), every n pages or into single pages. Multiple results download together as a ZIP. ' + PRIV_EN,
      faq: [
        ['How do I split a PDF into several files?', 'Open the PDF, pick a mode (ranges, every n pages, or every page) and click “Split PDF”. Multiple files come as a ZIP.'],
        ['How do I enter page ranges?', 'Use commas and hyphens, e.g. “1-2, 5, 7-”. “7-” means page 7 to the end.'],
        ['Does splitting reduce quality?', 'No. Pages are copied unchanged – text, images and fonts stay identical.'],
      ] },
  },
  'organize-pdf': {
    de: { kw: 'PDF Seiten sortieren', title: 'PDF Seiten sortieren – Reihenfolge ändern, online & kostenlos',
      intro: 'Ordnen Sie die Seiten Ihres PDFs per Drag & Drop neu, drehen Sie einzelne Seiten oder entfernen Sie überflüssige – alles in einer übersichtlichen Seitenvorschau. ' + PRIV_DE,
      faq: [
        ['Wie ändere ich die Reihenfolge der Seiten in einem PDF?', 'PDF öffnen und die Seiten-Vorschaubilder einfach an die gewünschte Position ziehen. Danach speichern.'],
        ['Kann ich dabei auch einzelne Seiten drehen oder löschen?', 'Ja, jede Seitenvorschau hat Knöpfe zum Drehen und Entfernen.'],
        ['Funktioniert das auch am Smartphone?', 'Ja, die Seiten lassen sich auch auf dem Touchscreen verschieben.'],
      ] },
    en: { kw: 'Organize PDF', title: 'Organize PDF – reorder PDF pages online for free',
      intro: 'Reorder the pages of your PDF by drag and drop, rotate single pages or remove the ones you don’t need – all in a clear page preview. ' + PRIV_EN,
      faq: [
        ['How do I change the page order of a PDF?', 'Open the PDF and drag the page thumbnails to the position you want, then save.'],
        ['Can I also rotate or delete pages?', 'Yes, each thumbnail has rotate and remove buttons.'],
        ['Does it work on a phone?', 'Yes, pages can be moved on touch screens too.'],
      ] },
  },
  'rotate-pdf': {
    de: { kw: 'PDF drehen', title: 'PDF drehen – Seiten dauerhaft drehen und speichern, kostenlos',
      intro: 'Querformat-Scan steht auf dem Kopf? Drehen Sie alle oder ausgewählte Seiten um 90°, 180° oder 270° und speichern Sie das PDF dauerhaft richtig herum. ' + PRIV_DE,
      faq: [
        ['Wie drehe ich ein PDF dauerhaft?', 'PDF öffnen, Winkel wählen, optional die Seiten angeben und auf „PDF drehen“ klicken. Die Drehung wird in der Datei gespeichert.'],
        ['Kann ich nur einzelne Seiten drehen?', 'Ja. Geben Sie im Feld „Seiten“ z. B. „2, 4-6“ an – nur diese Seiten werden gedreht.'],
        ['Verliert das PDF beim Drehen an Qualität?', 'Nein. Es wird nur die Ausrichtung geändert, der Inhalt bleibt unverändert.'],
      ] },
    en: { kw: 'Rotate PDF', title: 'Rotate PDF – rotate pages permanently for free',
      intro: 'Scan upside down? Rotate all or selected pages by 90°, 180° or 270° and save the PDF the right way up for good. ' + PRIV_EN,
      faq: [
        ['How do I rotate a PDF permanently?', 'Open the PDF, choose the angle, optionally the pages, and click “Rotate PDF”. The rotation is saved in the file.'],
        ['Can I rotate only some pages?', 'Yes. Enter e.g. “2, 4-6” in the pages field.'],
        ['Does rotating reduce quality?', 'No. Only the orientation changes.'],
      ] },
  },
  'delete-pages': {
    de: { kw: 'PDF Seiten löschen', title: 'PDF Seiten löschen – einzelne Seiten entfernen, kostenlos',
      intro: 'Leere Seiten, Werbung oder vertrauliche Anhänge: Klicken Sie in der Vorschau einfach die Seiten an, die weg sollen, und speichern Sie ein neues, schlankeres PDF. ' + PRIV_DE,
      faq: [
        ['Wie lösche ich einzelne Seiten aus einem PDF?', 'PDF öffnen, die zu löschenden Seiten in der Vorschau anklicken und auf „Seiten löschen“ klicken.'],
        ['Wird das Original verändert?', 'Nein. Sie erhalten eine neue Datei, Ihr Original bleibt unberührt.'],
        ['Kann ich mehrere Seiten gleichzeitig entfernen?', 'Ja, markieren Sie beliebig viele Seiten auf einmal.'],
      ] },
    en: { kw: 'Delete PDF pages', title: 'Delete PDF pages – remove pages from a PDF for free',
      intro: 'Blank pages, ads or confidential attachments: click the pages you want gone in the preview and save a new, slimmer PDF. ' + PRIV_EN,
      faq: [
        ['How do I delete pages from a PDF?', 'Open the PDF, click the pages to remove and press “Delete pages”.'],
        ['Is the original changed?', 'No. You get a new file; your original stays untouched.'],
        ['Can I remove several pages at once?', 'Yes, select as many pages as you like.'],
      ] },
  },
  'extract-pages': {
    de: { kw: 'PDF Seiten extrahieren', title: 'PDF Seiten extrahieren – Seiten herauslösen, kostenlos',
      intro: 'Brauchen Sie nur Seite 3 und 7 aus einem langen Dokument? Wählen Sie die Seiten in der Vorschau aus und speichern Sie sie als neues PDF – zusammen oder als einzelne Dateien. ' + PRIV_DE,
      faq: [
        ['Wie speichere ich nur bestimmte Seiten eines PDFs?', 'PDF öffnen, gewünschte Seiten anklicken und auf „Seiten extrahieren“ klicken.'],
        ['Kann ich jede Seite als eigene Datei bekommen?', 'Ja, stellen Sie „Einzelne Dateien“ auf „Ja“. Sie erhalten dann ein ZIP.'],
        ['Was ist der Unterschied zu „PDF teilen“?', 'Beim Extrahieren wählen Sie Seiten bequem per Klick aus, beim Teilen per Seitenbereich oder Intervall.'],
      ] },
    en: { kw: 'Extract PDF pages', title: 'Extract PDF pages – save selected pages as a new PDF',
      intro: 'Only need pages 3 and 7 of a long document? Pick them in the preview and save them as a new PDF – together or as separate files. ' + PRIV_EN,
      faq: [
        ['How do I save only certain pages of a PDF?', 'Open the PDF, click the pages you need and press “Extract pages”.'],
        ['Can I get each page as its own file?', 'Yes, set “Separate files” to “Yes”. You receive a ZIP.'],
        ['How is this different from “Split PDF”?', 'Extract lets you pick pages by clicking; split works with ranges or intervals.'],
      ] },
  },
  'compress-pdf': {
    de: { kw: 'PDF komprimieren', title: 'PDF komprimieren & verkleinern – Dateigröße reduzieren, kostenlos',
      intro: 'PDF zu groß für die E-Mail oder das Bewerbungsportal? Verkleinern Sie Ihr PDF mit drei Stufen (gering, mittel, stark) und sehen Sie sofort, wie viel Speicher Sie gespart haben. ' + PRIV_DE,
      faq: [
        ['Wie kann ich ein PDF verkleinern?', 'PDF auswählen, Kompressionsstufe wählen und auf „PDF komprimieren“ klicken. Die neue Größe wird Ihnen direkt angezeigt.'],
        ['Welche Stufe soll ich wählen?', '„Mittel“ ist für die meisten Dokumente ideal. „Stark“ verkleinert Scans und bildlastige PDFs am meisten, kann aber die Bildschärfe reduzieren.'],
        ['Kann ich ein PDF für E-Mail-Anhänge unter 10 MB bringen?', 'In den meisten Fällen ja – besonders bei gescannten Dokumenten mit der Stufe „Stark“.'],
      ] },
    en: { kw: 'Compress PDF', title: 'Compress PDF – reduce PDF file size for free',
      intro: 'PDF too large for email or an upload form? Shrink it with three levels (low, medium, high) and see instantly how much space you saved. ' + PRIV_EN,
      faq: [
        ['How do I make a PDF smaller?', 'Select the PDF, choose a level and click “Compress PDF”. The new size is shown right away.'],
        ['Which level should I choose?', '“Medium” suits most documents. “High” shrinks scans and image-heavy PDFs the most but may soften images.'],
        ['Can I get a PDF under 10 MB for email?', 'Usually yes – especially scanned documents on “High”.'],
      ] },
  },
  'sign-pdf': {
    de: { kw: 'PDF unterschreiben', title: 'PDF unterschreiben – online signieren ohne Drucken, kostenlos',
      intro: 'Unterschreiben Sie Verträge, Formulare und Mietunterlagen direkt am Bildschirm: Unterschrift mit Maus oder Finger zeichnen oder tippen, auf der Seite platzieren, fertig – ganz ohne Drucker und Scanner. ' + PRIV_DE,
      faq: [
        ['Wie unterschreibe ich ein PDF online?', 'PDF öffnen, „Unterschrift erstellen“ wählen, zeichnen oder tippen, dann auf die gewünschte Stelle der Seite klicken und speichern.'],
        ['Ist das eine rechtsgültige elektronische Signatur?', 'Es ist eine einfache elektronische Signatur (eIDAS). Sie reicht für viele Alltagsdokumente; für Verträge mit Schriftformerfordernis brauchen Sie eine qualifizierte Signatur.'],
        ['Kann ich auf dem Handy mit dem Finger unterschreiben?', 'Ja, das Unterschriftenfeld funktioniert auf Touchscreens.'],
      ] },
    en: { kw: 'Sign PDF', title: 'Sign PDF – sign documents online without printing',
      intro: 'Sign contracts and forms right on screen: draw your signature with mouse or finger or type it, place it on the page, done – no printer, no scanner. ' + PRIV_EN,
      faq: [
        ['How do I sign a PDF online?', 'Open the PDF, create a signature (draw or type), click where it should go and save.'],
        ['Is this a legally valid e-signature?', 'It is a simple electronic signature under eIDAS – fine for many everyday documents, but not a qualified signature.'],
        ['Can I sign with my finger on a phone?', 'Yes, the signature pad works on touch screens.'],
      ] },
  },
  'edit-pdf': {
    de: { kw: 'PDF bearbeiten', title: 'PDF bearbeiten & Formular ausfüllen – kostenlos online',
      intro: 'Der kostenlose PDF-Editor wie im Acrobat – direkt im Browser: vorhandenen Text ändern, Text, Datum, Häkchen ✓ oder Kreuz ✗ einfügen, frei zeichnen, markieren, Rechtecke, Pfeile, Bilder und Unterschrift einfügen, Kommentare anheften, Inhalte endgültig schwärzen, PDF-Formulare (auch Kästchenfelder) direkt auf der Seite ausfüllen sowie Seiten drehen, einfügen und löschen. ' + PRIV_DE,
      faq: [
        ['Wie bearbeite ich ein PDF kostenlos?', 'PDF öffnen, Werkzeug wählen (Text, Datum, Häkchen, Abdecken) und auf die gewünschte Stelle klicken. Elemente lassen sich verschieben, Größe und Farbe sind frei wählbar. Danach „PDF speichern“.'],
        ['Kann ich PDF-Formulare ausfüllen?', 'Ja. Ausfüllbare Felder werden automatisch erkannt und rechts als Liste angezeigt. Bei Formularen ohne Felder setzen Sie Text einfach per Klick auf die Linien.'],
        ['Kann ich ein Datum oder Häkchen einfügen?', 'Ja, das Werkzeug „Datum“ setzt das heutige Datum (TT.MM.JJJJ), „Häkchen“ und „Kreuz“ markieren Kästchen.'],
        ['Kann ich vorhandenen Text im PDF ändern?', 'Ja. Wählen Sie „Text bearbeiten“ und klicken Sie auf eine Textzeile – der Originaltext wird abgedeckt und durch Ihren Text in gleicher Größe ersetzt.'],
        ['Wird beim Schwärzen der Text wirklich entfernt?', 'Ja. Seiten mit Schwärzungen werden beim Speichern als Bild neu erzeugt, der geschwärzte Inhalt ist danach nicht mehr im PDF enthalten.'],
        ['Werden meine Dateien hochgeladen?', 'Nein, die Bearbeitung läuft vollständig in Ihrem Browser.'],
      ] },
    en: { kw: 'Edit PDF', title: 'Edit PDF & fill PDF forms – free online editor',
      intro: 'Edit PDFs in your browser: place text, dates, ticks ✓ or crosses ✗ anywhere, white-out areas and fill in PDF forms field by field. ' + PRIV_EN,
      faq: [
        ['How do I edit a PDF for free?', 'Open the PDF, pick a tool (text, date, tick, white-out) and click the spot. Items can be dragged; size and colour are adjustable. Then click “Save PDF”.'],
        ['Can I fill in PDF forms?', 'Yes. Fillable fields are detected automatically and listed in the side panel. For forms without fields, just click on the lines to type.'],
        ['Are my files uploaded?', 'No, editing runs entirely in your browser.'],
      ] },
  },
  'add-text': {
    de: { kw: 'Text in PDF einfügen', title: 'Text in PDF einfügen – PDF beschriften & ausfüllen, kostenlos',
      intro: 'Formular ohne Eingabefelder? Schreiben Sie Text an jede beliebige Stelle Ihres PDFs – mit frei wählbarer Größe, Farbe und Fettdruck, auch mit Umlauten und Sonderzeichen. ' + PRIV_DE,
      faq: [
        ['Wie schreibe ich Text in ein PDF?', 'PDF öffnen, Text eingeben, Größe und Farbe wählen und auf die Stelle der Seite klicken, an der der Text erscheinen soll.'],
        ['Funktionieren Umlaute wie ä, ö, ü und ß?', 'Ja, wir betten eine Schrift mit vollem Zeichensatz ein.'],
        ['Kann ich denselben Text auf allen Seiten einfügen?', 'Ja, wählen Sie bei „Anwenden auf“ die Option „Alle Seiten“.'],
      ] },
    en: { kw: 'Add text to PDF', title: 'Add text to PDF – type on any PDF for free',
      intro: 'Form without fields? Type text anywhere on your PDF with your choice of size, colour and bold – including accents and special characters. ' + PRIV_EN,
      faq: [
        ['How do I write text on a PDF?', 'Open the PDF, type your text, choose size and colour and click the spot where it should appear.'],
        ['Do special characters work?', 'Yes, a font with a full character set is embedded.'],
        ['Can I add the same text to every page?', 'Yes, choose “All pages” under “Apply to”.'],
      ] },
  },
  'watermark-pdf': {
    de: { kw: 'PDF Wasserzeichen', title: 'PDF Wasserzeichen einfügen – Text-Stempel wie „VERTRAULICH“, kostenlos',
      intro: 'Schützen Sie Entwürfe und vertrauliche Unterlagen mit einem Text-Wasserzeichen. Text, Größe, Deckkraft, Farbe und Ausrichtung (diagonal oder horizontal) bestimmen Sie selbst. ' + PRIV_DE,
      faq: [
        ['Wie füge ich ein Wasserzeichen in ein PDF ein?', 'PDF öffnen, Wasserzeichen-Text eingeben, Aussehen anpassen und auf „Wasserzeichen hinzufügen“ klicken.'],
        ['Kann ich das Wasserzeichen nur auf bestimmte Seiten setzen?', 'Ja, über das Feld „Seiten“, z. B. „1-3“.'],
        ['Verdeckt das Wasserzeichen den Inhalt?', 'Mit einer Deckkraft von 15–30 % bleibt der Text darunter gut lesbar.'],
      ] },
    en: { kw: 'Watermark PDF', title: 'Watermark PDF – add a text stamp like “CONFIDENTIAL”',
      intro: 'Protect drafts and confidential files with a text watermark. You choose the text, size, opacity, colour and direction. ' + PRIV_EN,
      faq: [
        ['How do I add a watermark to a PDF?', 'Open the PDF, enter the text, adjust the look and click “Add watermark”.'],
        ['Can I watermark only some pages?', 'Yes, use the pages field, e.g. “1-3”.'],
        ['Will it hide the content?', 'At 15–30 % opacity the text underneath stays readable.'],
      ] },
  },
  'page-numbers': {
    de: { kw: 'PDF Seitenzahlen einfügen', title: 'PDF Seitenzahlen einfügen – PDF nummerieren, kostenlos',
      intro: 'Nummerieren Sie Hausarbeiten, Bewerbungsmappen oder Verträge automatisch: Position, Format („Seite 1 von 10“), Startnummer und Schriftgröße sind frei wählbar. ' + PRIV_DE,
      faq: [
        ['Wie füge ich Seitenzahlen in ein PDF ein?', 'PDF öffnen, Position und Format wählen und auf „Seitenzahlen hinzufügen“ klicken.'],
        ['Kann die Nummerierung bei einer anderen Zahl beginnen?', 'Ja, stellen Sie die Startnummer z. B. auf 3, wenn Deckblatt und Inhaltsverzeichnis nicht mitzählen sollen.'],
        ['Welche Formate gibt es?', '„1“, „1 / 10“ und „Seite 1 von 10“.'],
      ] },
    en: { kw: 'Add page numbers to PDF', title: 'Add page numbers to PDF – number pages for free',
      intro: 'Number theses, applications or contracts automatically: position, format (“Page 1 of 10”), start number and font size are up to you. ' + PRIV_EN,
      faq: [
        ['How do I add page numbers to a PDF?', 'Open the PDF, choose position and format and click “Add page numbers”.'],
        ['Can numbering start at another number?', 'Yes, set the start number, e.g. 3.'],
        ['Which formats are available?', '“1”, “1 / 10” and “Page 1 of 10”.'],
      ] },
  },
  'crop-pdf': {
    de: { kw: 'PDF zuschneiden', title: 'PDF zuschneiden – Ränder entfernen, kostenlos',
      intro: 'Entfernen Sie weiße Ränder, Scan-Kanten oder Kopfzeilen: Geben Sie einfach an, wie viele Millimeter oben, rechts, unten und links abgeschnitten werden sollen. ' + PRIV_DE,
      faq: [
        ['Wie schneide ich ein PDF zu?', 'PDF öffnen, die Ränder in Millimetern eingeben und auf „PDF zuschneiden“ klicken.'],
        ['Kann ich nur einzelne Seiten zuschneiden?', 'Ja, über das Feld „Seiten“.'],
        ['Wird der abgeschnittene Inhalt gelöscht?', 'Er wird ausgeblendet (Crop-Box), nicht entfernt. Für echtes Schwärzen nutzen Sie bitte ein Schwärzungs-Werkzeug.'],
      ] },
    en: { kw: 'Crop PDF', title: 'Crop PDF – trim PDF margins for free',
      intro: 'Remove white margins, scan edges or headers: enter how many millimetres to trim on each side. ' + PRIV_EN,
      faq: [
        ['How do I crop a PDF?', 'Open the PDF, enter the margins in millimetres and click “Crop PDF”.'],
        ['Can I crop only some pages?', 'Yes, via the pages field.'],
        ['Is the cropped content deleted?', 'It is hidden (crop box), not removed. Use a redaction tool for real removal.'],
      ] },
  },
  'edit-metadata': {
    de: { kw: 'PDF Metadaten bearbeiten', title: 'PDF Metadaten bearbeiten – Titel & Autor ändern, kostenlos',
      intro: 'Titel, Autor, Betreff und Stichwörter Ihres PDFs ändern – wichtig für Bewerbungen, Veröffentlichungen und damit Suchmaschinen Ihr Dokument richtig verstehen. ' + PRIV_DE,
      faq: [
        ['Wie ändere ich den Titel eines PDFs?', 'PDF öffnen – die vorhandenen Werte werden angezeigt. Titel anpassen und speichern.'],
        ['Warum sind PDF-Metadaten wichtig?', 'Der Titel erscheint im Browser-Tab und in Suchergebnissen; ein falscher Autor kann unprofessionell wirken.'],
        ['Kann ich Metadaten auch löschen?', 'Ja, leeren Sie einfach die Felder und speichern Sie.'],
      ] },
    en: { kw: 'Edit PDF metadata', title: 'Edit PDF metadata – change title and author for free',
      intro: 'Change the title, author, subject and keywords of your PDF – useful for applications, publishing and search engines. ' + PRIV_EN,
      faq: [
        ['How do I change a PDF’s title?', 'Open the PDF – current values are shown. Edit the title and save.'],
        ['Why do PDF metadata matter?', 'The title shows in browser tabs and search results.'],
        ['Can I remove metadata?', 'Yes, clear the fields and save.'],
      ] },
  },
  'protect-pdf': {
    de: { kw: 'PDF mit Passwort schützen', title: 'PDF mit Passwort schützen – PDF verschlüsseln (AES), kostenlos',
      intro: 'Verschlüsseln Sie Steuerunterlagen, Gehaltsabrechnungen oder Verträge mit einem Passwort. Da alles lokal im Browser passiert, verlässt weder die Datei noch Ihr Passwort jemals Ihr Gerät. ',
      faq: [
        ['Wie schütze ich ein PDF mit einem Passwort?', 'PDF öffnen, Passwort zweimal eingeben und auf „PDF schützen“ klicken. Ohne Passwort lässt sich die Datei danach nicht mehr öffnen.'],
        ['Wie sicher ist die Verschlüsselung?', 'Wir verwenden AES-Verschlüsselung nach PDF-Standard. Wählen Sie ein langes Passwort mit mindestens 12 Zeichen.'],
        ['Was passiert, wenn ich das Passwort vergesse?', 'Dann kann niemand die Datei öffnen – auch wir nicht. Bewahren Sie das Passwort sicher auf.'],
      ] },
    en: { kw: 'Protect PDF', title: 'Protect PDF with a password – encrypt PDF (AES) for free',
      intro: 'Encrypt tax papers, payslips or contracts with a password. Because everything happens locally, neither the file nor your password ever leaves your device.',
      faq: [
        ['How do I password-protect a PDF?', 'Open the PDF, enter the password twice and click “Protect PDF”.'],
        ['How secure is it?', 'Standard PDF AES encryption. Use a long password of at least 12 characters.'],
        ['What if I forget the password?', 'Then nobody can open the file – not even us.'],
      ] },
  },
  'unlock-pdf': {
    de: { kw: 'PDF Passwort entfernen', title: 'PDF Passwort entfernen – PDF entsperren, kostenlos',
      intro: 'Sie kennen das Passwort, möchten es aber nicht bei jedem Öffnen eingeben? Entfernen Sie den Kennwortschutz und speichern Sie eine ungeschützte Kopie. ' + PRIV_DE,
      faq: [
        ['Wie entferne ich das Passwort aus einem PDF?', 'PDF öffnen, das aktuelle Passwort eingeben und auf „PDF entsperren“ klicken.'],
        ['Kann ich ein PDF ohne Passwort knacken?', 'Nein. Das Werkzeug ist nur für eigene Dateien gedacht, deren Passwort Sie kennen.'],
        ['Werden auch Druck- und Kopiersperren entfernt?', 'Ja, die gespeicherte Kopie hat keine Einschränkungen mehr.'],
      ] },
    en: { kw: 'Unlock PDF', title: 'Unlock PDF – remove a PDF password for free',
      intro: 'You know the password but don’t want to type it every time? Remove the protection and save an unlocked copy. ' + PRIV_EN,
      faq: [
        ['How do I remove a PDF password?', 'Open the PDF, enter the current password and click “Unlock PDF”.'],
        ['Can I crack a PDF without the password?', 'No. This tool is for your own files whose password you know.'],
        ['Are print and copy restrictions removed too?', 'Yes, the saved copy has no restrictions.'],
      ] },
  },
  'pdf-to-word': {
    de: { kw: 'PDF in Word umwandeln', title: 'PDF in Word umwandeln – PDF zu DOCX, kostenlos',
      intro: 'Wandeln Sie PDFs in bearbeitbare Word-Dokumente (DOCX) um, um Texte zu ändern oder weiterzuverwenden. Am besten funktioniert es mit textbasierten PDFs; für Scans nutzen Sie vorher unser OCR-Werkzeug. ' + PRIV_DE,
      faq: [
        ['Wie wandle ich ein PDF in Word um?', 'PDF auswählen und auf „In Word umwandeln“ klicken. Sie erhalten eine DOCX-Datei für Word, LibreOffice oder Google Docs.'],
        ['Bleibt das Layout erhalten?', 'Text und Absätze werden übernommen; komplexe Layouts mit Spalten oder Tabellen können vereinfacht werden.'],
        ['Was mache ich mit einem gescannten PDF?', 'Erst mit „OCR PDF“ Text erkennen lassen, dann in Word umwandeln.'],
      ] },
    en: { kw: 'PDF to Word', title: 'PDF to Word – convert PDF to DOCX for free',
      intro: 'Convert PDFs into editable Word documents (DOCX). Works best with text-based PDFs; for scans run OCR first. ' + PRIV_EN,
      faq: [
        ['How do I convert a PDF to Word?', 'Select the PDF and click “Convert to Word”. You get a DOCX for Word, LibreOffice or Google Docs.'],
        ['Is the layout kept?', 'Text and paragraphs are kept; complex layouts may be simplified.'],
        ['What about scanned PDFs?', 'Run “OCR PDF” first, then convert.'],
      ] },
  },
  'pdf-to-jpg': {
    de: { kw: 'PDF in JPG umwandeln', title: 'PDF in JPG umwandeln – jede Seite als Bild, kostenlos',
      intro: 'Speichern Sie jede PDF-Seite als JPG-Bild – ideal für Social Media, Präsentationen oder WhatsApp. Wählen Sie die Auflösung von 72 bis 300 DPI. ' + PRIV_DE,
      faq: [
        ['Wie wandle ich ein PDF in JPG um?', 'PDF auswählen, Auflösung wählen und auf „In JPG umwandeln“ klicken. Mehrere Seiten erhalten Sie als ZIP.'],
        ['Welche Auflösung soll ich nehmen?', '150 DPI für Bildschirm und Teilen, 300 DPI für Druck.'],
        ['Was ist besser, JPG oder PNG?', 'JPG ist kleiner und gut für Fotos; PNG ist verlustfrei und besser für Text und Grafiken.'],
      ] },
    en: { kw: 'PDF to JPG', title: 'PDF to JPG – convert every page to an image',
      intro: 'Save every PDF page as a JPG image – perfect for social media, slides or messaging. Choose 72 to 300 DPI. ' + PRIV_EN,
      faq: [
        ['How do I convert a PDF to JPG?', 'Select the PDF, choose the resolution and click “Convert to JPG”. Multiple pages come as a ZIP.'],
        ['Which resolution should I use?', '150 DPI for screens, 300 DPI for print.'],
        ['JPG or PNG?', 'JPG is smaller and good for photos; PNG is lossless and better for text.'],
      ] },
  },
  'pdf-to-png': {
    de: { kw: 'PDF in PNG umwandeln', title: 'PDF in PNG umwandeln – verlustfreie Bilder, kostenlos',
      intro: 'Exportieren Sie PDF-Seiten als verlustfreie PNG-Bilder mit scharfem Text – ideal für Dokumentationen, Websites und Präsentationen. ' + PRIV_DE,
      faq: [
        ['Wie wandle ich ein PDF in PNG um?', 'PDF auswählen, Auflösung wählen und auf „In PNG umwandeln“ klicken.'],
        ['Warum PNG statt JPG?', 'PNG hat keine Kompressionsartefakte – Text und Linien bleiben gestochen scharf.'],
        ['Bekomme ich alle Seiten?', 'Ja, jede Seite wird ein eigenes Bild, gesammelt in einem ZIP.'],
      ] },
    en: { kw: 'PDF to PNG', title: 'PDF to PNG – lossless page images for free',
      intro: 'Export PDF pages as lossless PNG images with crisp text – great for docs, websites and slides. ' + PRIV_EN,
      faq: [
        ['How do I convert a PDF to PNG?', 'Select the PDF, choose the resolution and click “Convert to PNG”.'],
        ['Why PNG instead of JPG?', 'PNG has no compression artefacts – text stays sharp.'],
        ['Do I get all pages?', 'Yes, one image per page, bundled in a ZIP.'],
      ] },
  },
  'pdf-to-text': {
    de: { kw: 'PDF in Text umwandeln', title: 'PDF in Text umwandeln – Text aus PDF extrahieren, kostenlos',
      intro: 'Ziehen Sie den reinen Text aus einem PDF heraus, um ihn zu kopieren, zu übersetzen oder weiterzuverarbeiten. Sie erhalten eine einfache TXT-Datei. ' + PRIV_DE,
      faq: [
        ['Wie extrahiere ich Text aus einem PDF?', 'PDF auswählen und auf „In Text umwandeln“ klicken – fertig ist die TXT-Datei.'],
        ['Warum ist der Text leer?', 'Dann ist das PDF ein Scan (nur Bilder). Nutzen Sie „OCR PDF“ mit Ausgabe „Text“.'],
        ['Bleiben Umlaute erhalten?', 'Ja, die Datei wird in UTF-8 gespeichert.'],
      ] },
    en: { kw: 'PDF to text', title: 'PDF to text – extract text from a PDF for free',
      intro: 'Pull the plain text out of a PDF to copy, translate or process it. You get a simple TXT file. ' + PRIV_EN,
      faq: [
        ['How do I extract text from a PDF?', 'Select the PDF and click “Convert to text”.'],
        ['Why is the text empty?', 'The PDF is a scan. Use “OCR PDF” with output “Text”.'],
        ['Are special characters kept?', 'Yes, the file is saved as UTF-8.'],
      ] },
  },
  'jpg-to-pdf': {
    de: { kw: 'JPG in PDF umwandeln', title: 'JPG in PDF umwandeln – Bilder zu PDF, kostenlos',
      intro: 'Machen Sie aus Handyfotos, Quittungen oder Scans ein ordentliches PDF: mehrere Bilder auswählen, Reihenfolge festlegen, Seitenformat (A4, Letter oder Bildgröße) und Rand wählen. ' + PRIV_DE,
      faq: [
        ['Wie wandle ich mehrere Bilder in ein PDF um?', 'Bilder auswählen, Reihenfolge ziehen, Seitenformat wählen und auf „In PDF umwandeln“ klicken.'],
        ['Welche Bildformate werden unterstützt?', 'JPG, PNG, WebP und weitere gängige Formate, die Ihr Browser öffnen kann.'],
        ['Werden Hochformat- und Querformat-Fotos richtig ausgerichtet?', 'Ja, mit „Automatisch“ wird jede Seite passend zum Bild ausgerichtet.'],
      ] },
    en: { kw: 'JPG to PDF', title: 'JPG to PDF – convert images to PDF for free',
      intro: 'Turn phone photos, receipts or scans into a tidy PDF: pick several images, set the order, choose page size (A4, Letter or fit) and margin. ' + PRIV_EN,
      faq: [
        ['How do I turn several images into one PDF?', 'Select images, drag to reorder, choose page size and click “Convert to PDF”.'],
        ['Which formats are supported?', 'JPG, PNG, WebP and other formats your browser can open.'],
        ['Are portrait and landscape handled?', 'Yes, “Auto” orients each page to its image.'],
      ] },
  },
  'word-to-pdf': {
    de: { kw: 'Word in PDF umwandeln', title: 'Word in PDF umwandeln – DOCX zu PDF, kostenlos',
      intro: 'Wandeln Sie Word-Dokumente (DOCX) ohne Microsoft Office in PDF um – praktisch für Bewerbungen, Rechnungen und Formulare, die überall gleich aussehen sollen. ' + PRIV_DE,
      faq: [
        ['Wie wandle ich Word in PDF um?', 'DOCX-Datei auswählen und auf „In PDF umwandeln“ klicken.'],
        ['Brauche ich Microsoft Word dafür?', 'Nein, die Umwandlung passiert direkt in Ihrem Browser.'],
        ['Werden alte .doc-Dateien unterstützt?', 'Nur .docx. Alte .doc-Dateien bitte zuerst in Word oder LibreOffice als .docx speichern.'],
      ] },
    en: { kw: 'Word to PDF', title: 'Word to PDF – convert DOCX to PDF for free',
      intro: 'Convert Word documents (DOCX) to PDF without Microsoft Office – handy for applications, invoices and forms. ' + PRIV_EN,
      faq: [
        ['How do I convert Word to PDF?', 'Select the DOCX file and click “Convert to PDF”.'],
        ['Do I need Microsoft Word?', 'No, conversion runs in your browser.'],
        ['Are old .doc files supported?', 'Only .docx. Save .doc files as .docx first.'],
      ] },
  },
  'text-to-pdf': {
    de: { kw: 'Text in PDF umwandeln', title: 'Text in PDF umwandeln – TXT zu PDF, kostenlos',
      intro: 'Text einfügen oder eine TXT-, Markdown- oder CSV-Datei auswählen und als sauber gesetztes PDF speichern – mit automatischem Seitenumbruch. ' + PRIV_DE,
      faq: [
        ['Wie mache ich aus Text ein PDF?', 'Text in das Feld einfügen oder Datei wählen, Schriftgröße einstellen und auf „In PDF umwandeln“ klicken.'],
        ['Brauche ich eine Datei?', 'Nein, Sie können den Text auch direkt einfügen.'],
        ['Werden lange Texte umbrochen?', 'Ja, Zeilen und Seiten werden automatisch umbrochen.'],
      ] },
    en: { kw: 'Text to PDF', title: 'Text to PDF – convert TXT to PDF for free',
      intro: 'Paste text or pick a TXT, Markdown or CSV file and save it as a cleanly typeset PDF with automatic page breaks. ' + PRIV_EN,
      faq: [
        ['How do I turn text into a PDF?', 'Paste text or choose a file, set the font size and click “Convert to PDF”.'],
        ['Do I need a file?', 'No, you can paste text directly.'],
        ['Is long text wrapped?', 'Yes, lines and pages break automatically.'],
      ] },
  },
  'ocr-pdf': {
    de: { kw: 'OCR PDF', title: 'OCR PDF – Text in gescannten PDFs erkennen, durchsuchbar machen',
      intro: 'Machen Sie gescannte PDFs durchsuchbar und kopierbar: Unsere Texterkennung (OCR) unterstützt Deutsch, Englisch, Französisch, Spanisch, Italienisch, Türkisch, Polnisch, Arabisch, Russisch und Ukrainisch. ' + PRIV_DE,
      faq: [
        ['Wie mache ich ein gescanntes PDF durchsuchbar?', 'PDF öffnen, Sprache wählen, Ausgabe „PDF“ einstellen und starten. Sie erhalten ein PDF mit unsichtbarer Textebene.'],
        ['Welche Sprachen erkennt die OCR?', 'Deutsch, Englisch, Deutsch+Englisch, Französisch, Spanisch, Italienisch, Türkisch, Polnisch, Arabisch, Russisch und Ukrainisch.'],
        ['Warum dauert OCR länger?', 'Jede Seite wird als Bild analysiert – je nach Gerät einige Sekunden pro Seite.'],
      ] },
    en: { kw: 'OCR PDF', title: 'OCR PDF – make scanned PDFs searchable for free',
      intro: 'Make scanned PDFs searchable and copyable. Our OCR supports German, English, French, Spanish, Italian, Turkish, Polish, Arabic, Russian and Ukrainian. ' + PRIV_EN,
      faq: [
        ['How do I make a scanned PDF searchable?', 'Open the PDF, choose the language, set output to “PDF” and start.'],
        ['Which languages are supported?', 'German, English, French, Spanish, Italian, Turkish, Polish, Arabic, Russian and Ukrainian.'],
        ['Why does OCR take longer?', 'Each page is analysed as an image – a few seconds per page.'],
      ] },
  },
  'image-to-text': {
    de: { kw: 'Bild in Text umwandeln', title: 'Bild in Text umwandeln – Text aus Foto erkennen (OCR), kostenlos',
      intro: 'Fotografierter Brief, Screenshot oder Visitenkarte? Unsere Texterkennung liest den Text aus Ihren Bildern aus, sodass Sie ihn kopieren und bearbeiten können. ' + PRIV_DE,
      faq: [
        ['Wie bekomme ich Text aus einem Foto?', 'Bild auswählen, Sprache wählen und starten. Der erkannte Text erscheint zum Kopieren und als TXT-Download.'],
        ['Wie wird das Ergebnis besser?', 'Gerade fotografieren, gutes Licht, scharfer Text – und die richtige Sprache wählen.'],
        ['Funktioniert Handschrift?', 'Nur eingeschränkt. Gedruckter Text wird deutlich zuverlässiger erkannt.'],
      ] },
    en: { kw: 'Image to text', title: 'Image to text – extract text from photos (OCR) for free',
      intro: 'Photo of a letter, a screenshot or a business card? Our OCR reads the text from your images so you can copy and edit it. ' + PRIV_EN,
      faq: [
        ['How do I get text from a photo?', 'Choose the image, pick the language and start. Copy the text or download it as TXT.'],
        ['How do I get better results?', 'Straight shot, good light, sharp text, right language.'],
        ['Does handwriting work?', 'Only partly. Printed text works much better.'],
      ] },
  },
  'compress-image': {
    de: { kw: 'Bild komprimieren', title: 'Bild komprimieren – JPG & PNG verkleinern, kostenlos',
      intro: 'Verkleinern Sie Fotos für Website, E-Mail oder Online-Shop: Qualität, maximale Breite und Format (JPEG oder WebP) einstellen – mehrere Bilder auf einmal. ' + PRIV_DE,
      faq: [
        ['Wie verkleinere ich ein Bild?', 'Bilder auswählen, Qualität (z. B. 70 %) und maximale Breite festlegen und starten.'],
        ['Was ist WebP?', 'Ein modernes Bildformat, das bei gleicher Qualität meist 25–35 % kleiner als JPEG ist.'],
        ['Kann ich viele Bilder gleichzeitig komprimieren?', 'Ja, Sie erhalten alle Ergebnisse gesammelt als ZIP.'],
      ] },
    en: { kw: 'Compress image', title: 'Compress image – shrink JPG & PNG for free',
      intro: 'Shrink photos for websites, email or shops: set quality, max width and format (JPEG or WebP) – many images at once. ' + PRIV_EN,
      faq: [
        ['How do I make an image smaller?', 'Choose images, set quality (e.g. 70 %) and max width, and start.'],
        ['What is WebP?', 'A modern format, usually 25–35 % smaller than JPEG at similar quality.'],
        ['Can I compress many images?', 'Yes, results come as a ZIP.'],
      ] },
  },
  'convert-image': {
    de: { kw: 'Bild umwandeln', title: 'Bild umwandeln – PNG, JPG & WebP konvertieren, kostenlos',
      intro: 'Konvertieren Sie Bilder zwischen JPG, PNG und WebP – z. B. WebP in JPG für ältere Programme oder PNG in WebP für schnellere Websites. ' + PRIV_DE,
      faq: [
        ['Wie wandle ich WebP in JPG um?', 'WebP-Bild auswählen, Zielformat „JPG“ wählen und starten.'],
        ['Geht Transparenz verloren?', 'Bei JPG ja (wird weiß gefüllt). PNG und WebP behalten Transparenz.'],
        ['Kann ich mehrere Bilder konvertieren?', 'Ja, beliebig viele auf einmal.'],
      ] },
    en: { kw: 'Convert image', title: 'Convert image – PNG, JPG & WebP converter for free',
      intro: 'Convert images between JPG, PNG and WebP – e.g. WebP to JPG for older apps or PNG to WebP for faster websites. ' + PRIV_EN,
      faq: [
        ['How do I convert WebP to JPG?', 'Choose the WebP image, pick “JPG” and start.'],
        ['Is transparency lost?', 'With JPG yes (filled white). PNG and WebP keep it.'],
        ['Can I convert several images?', 'Yes, as many as you like.'],
      ] },
  },
  'resize-image': {
    de: { kw: 'Bildgröße ändern', title: 'Bildgröße ändern – Bilder skalieren in Pixel oder %, kostenlos',
      intro: 'Ändern Sie die Bildgröße prozentual oder auf exakte Pixelmaße – z. B. für Bewerbungsfotos, Profilbilder oder Online-Formulare mit Größenvorgabe. ' + PRIV_DE,
      faq: [
        ['Wie ändere ich die Größe eines Bildes?', 'Bild auswählen, „Prozent“ oder „Pixel“ wählen, Wert eingeben und starten.'],
        ['Bleibt das Seitenverhältnis erhalten?', 'Ja, wenn Sie nur die Breite angeben, wird die Höhe automatisch berechnet.'],
        ['Kann ich Bilder auch vergrößern?', 'Ja, bis 200 %. Dabei kann das Bild jedoch unschärfer wirken.'],
      ] },
    en: { kw: 'Resize image', title: 'Resize image – scale images by pixels or % for free',
      intro: 'Resize images by percentage or to exact pixel sizes – for profile photos, applications or upload forms with size limits. ' + PRIV_EN,
      faq: [
        ['How do I resize an image?', 'Choose the image, pick “Percent” or “Pixels”, enter a value and start.'],
        ['Is the aspect ratio kept?', 'Yes, if you only enter the width, the height is calculated.'],
        ['Can I enlarge images?', 'Yes, up to 200 %, though the image may look softer.'],
      ] },
  },
};
