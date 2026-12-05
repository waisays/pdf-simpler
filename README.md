# PDF Simpler – kostenlose PDF-Werkzeuge (Deutsch zuerst)

**27 kostenlose PDF- und Bildwerkzeuge**, die vollständig **im Browser** laufen.
Dateien werden nie hochgeladen → keine Serverkosten pro Datei, kein Limit, DSGVO-freundlich.

- 🇩🇪 **Deutsch** ist die Hauptsprache, 🇬🇧 **Englisch** die zweite.
- Weitere Sprachen: Französisch, Spanisch, Italienisch, Türkisch, Polnisch, Arabisch (RTL).
- Kostenlos ohne Konto: 20 Aufgaben pro 24 Stunden. Pro-Abo (Stripe) für unbegrenzte Nutzung.
- Konten (Registrierung, Login, Passwort-Reset, DSGVO-Export/-Löschung), Admin-Statistik, MySQL. Setup: `DEPLOYMENT.md`.

## Werkzeuge

| Kategorie | Werkzeuge |
|---|---|
| Organisieren | PDF zusammenfügen, teilen, sortieren (Drag & Drop), drehen, Seiten löschen, Seiten extrahieren |
| Bearbeiten & Unterschreiben | Komprimieren, Unterschreiben (zeichnen/tippen + platzieren), Text hinzufügen, Wasserzeichen, Seitenzahlen, Zuschneiden, Metadaten |
| Sicherheit | Passwortschutz (AES-256), Entsperren |
| Aus PDF | PDF → Word (.docx), JPG, PNG, Text |
| In PDF | Bild → PDF, Word (.docx) → PDF, Text → PDF |
| OCR | OCR PDF (durchsuchbares PDF), Bild → Text – Deutsch & Englisch lokal, weitere Sprachen per CDN |
| Bilder | Komprimieren, Umwandeln (JPG/PNG/WebP), Größe ändern |

## Starten

```bash
npm install
npm start            # http://localhost:3000
npm test             # E2E-Test aller Werkzeuge + Sprachen (Playwright + Chromium nötig)
```

Der Ordner `frontend/` ist eine reine statische Website. Er kann auch ohne Node
auf jedem Webspace liegen (z. B. Hostinger „Static“); `server.js` liefert nur
Dateien aus und setzt Sicherheits-Header.

## Struktur

```
frontend/
  index.html, tool.html        Startseite + generische Werkzeugseite (?t=<id>&lang=<code>)
  impressum.html, datenschutz.html   ⚠️ Platzhalter [ … ] vor dem Livegang ausfüllen
  css/app.css
  js/i18n.js                   Sprachsystem (Standard: de, Fallback: en)
  js/lang/<code>.js            Übersetzungen
  js/tools.js                  Werkzeug-Registry (Optionen, Kategorien)
  js/engine.js                 Verarbeitung (pdf-lib, pdf.js, tesseract.js, mammoth, JSZip)
  js/tool-page.js, home.js, app.js, handoff.js
  vendor/                      Lokal ausgelieferte Bibliotheken, Schrift DejaVu Sans, OCR-Daten deu/eng
server.js                      Express-Static-Server mit CSP
tests/run-e2e.js               Browser-Tests
legacy/                        Altes Express/MySQL-Backend (Login, Stripe) – nicht mehr verwendet
```

## Neue Sprache hinzufügen

1. `frontend/js/lang/de.js` nach `frontend/js/lang/<code>.js` kopieren und übersetzen.
2. Sprache in `LANGS` in `frontend/js/i18n.js` eintragen.
3. `npm test` – der i18n-Test prüft, dass keine Schlüssel fehlen.

Fehlende Schlüssel fallen automatisch auf Englisch, dann Deutsch zurück.

## Deployment auf Hostinger

Siehe [DEPLOYMENT.md](DEPLOYMENT.md).

## Lizenz

MIT. Mitgelieferte Bibliotheken behalten ihre Lizenzen (pdf-lib MIT, pdf.js Apache-2.0,
tesseract.js Apache-2.0, JSZip MIT, mammoth BSD-2, DejaVu-Schriften: freie Lizenz, siehe `frontend/vendor/fonts`).
