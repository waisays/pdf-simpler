# Plan: Behörden-Formulare ausfüllen – PDF Simpler

Stand: Dezember 2026 · Status: Entwurf (noch nicht gebaut)

## Ziel
Menschen in Deutschland finden auf pdfsimpler.com jedes gängige Behördenformular, füllen es am Handy oder PC aus
und laden es fertig herunter. Pro Behörde eine Übersichtsseite, pro Formular eine eigene SEO-Seite
(„Kindergeldantrag online ausfüllen“).

## Entscheidungen (vom Inhaber bestätigt)
- **Formulare werden nicht auf unserer Seite gespeichert.** Jede Formularseite verlinkt die offizielle Quelle;
  Nutzer laden das PDF dort herunter und öffnen es in unserem Ausfüll-Tool. Ausnahme: **eigene Vorlagen**, die wir
  selbst schreiben (z. B. Wohnungsgeberbestätigung, Vollmacht) – die dürfen wir direkt anbieten.
- **Preis:** pro Nutzer und pro Formular **1× kostenlos**, danach **1 € pro Ausfüllen** (inkl. MwSt., Stripe).
- **Pro-Abo:** Formulare unbegrenzt inklusive.
- Dateien bleiben wie bisher im Browser – nichts wird hochgeladen.

## Teil A – Technik (einmalig)
1. **Tool „PDF-Formular ausfüllen“** (`/pdf-formular-ausfuellen`): liest die Formularfelder (Text, Checkbox,
   Radio, Dropdown, Datum) einer ausfüllbaren PDF und zeigt sie als handyfreundliches Formular mit Seitenvorschau.
   Download ausfüllbar oder „flach“ (nicht mehr änderbar). Läuft mit dem vorhandenen pdf-lib.
2. **Formular-Erkennung:** Fingerabdruck aus den Feldnamen → erkennt „das ist KG1“, auch bei neuer Version.
   Unbekannte PDFs zählen als eigenes Formular.
3. **Bezahlung:** neue Tabelle `app_form_fills` (Nutzer, Formular-ID, Anzahl). Erstes Ausfüllen frei, danach
   Stripe Checkout 1 € (Einmalzahlung) → Download freigeschaltet. Pro-Nutzer ohne Grenze.
4. **Rechtliches:** Preisangabe inkl. MwSt., Button „Zahlungspflichtig bestellen“, Checkbox zum vorzeitigen
   Erlöschen des Widerrufsrechts bei digitalen Inhalten (§ 356 Abs. 5 BGB), AGB-Abschnitt „Formular-Service“,
   Hinweis „keine Rechtsberatung, kein offizielles Angebot der Behörde“.
5. **SEO:** `/formulare` (Bibliothek), `/formulare/<behoerde>`, `/formulare/<behoerde>/<formular>` mit
   Kurzanleitung, Feld-Erklärungen, FAQ, JSON-LD (HowTo + FAQ), in sitemap + llms.txt.

**Grenzen (ehrlich):** XFA-Formulare und reine Online-Verfahren (ELSTER, viele Steuerformulare, OZG-Onlinedienste)
kann kein Web-Tool füllen → nur als Info-Seite mit Link. Da alles im Browser läuft, ist die 1-€-Sperre für Laien
sicher, aber nicht für Technik-Profis unknackbar.

## Teil B – Behörden & Formulare (Reihenfolge = Priorität)
Legende: ✅ meist ausfüllbares PDF · 🌐 hauptsächlich online/ELSTER (nur Info-Seite) · 🗺️ je Bundesland/Stadt unterschiedlich ·
✍️ eigene Vorlage möglich. Jede Quelle wird beim Bauen einzeln geprüft (Link, Version, ausfüllbar ja/nein).

### Welle 1 – größte Nachfrage, bundeseinheitlich
| Behörde | Formulare |
|---|---|
| **Familienkasse** | Antrag auf Kindergeld (KG1) ✅ · Anlage Kind ✅ · Veränderungsmitteilung ✅ · Kinderzuschlag + Anlagen ✅ · Erklärung volljähriges Kind ✅ |
| **Jobcenter (Bürgergeld)** | Hauptantrag ✅ · Anlagen WEP, KDU, EK, VM, KI, UH, SV ✅ · Weiterbewilligungsantrag ✅ · Veränderungsmitteilung ✅ · Anlage EKS (Selbständige) ✅ · Einkommensbescheinigung ✅ |
| **Agentur für Arbeit** | Arbeitsbescheinigung ✅ · Nebeneinkommensbescheinigung ✅ · Erklärung zum Beschäftigungsverhältnis (Ausländer) ✅ · Arbeitslosengeld-Antrag 🌐 |
| **Gerichte / Justiz** | Erklärung Prozesskostenhilfe ✅ · Antrag Beratungshilfe ✅ · Mahnantrag 🌐 |
| **Eigene Vorlagen** | Wohnungsgeberbestätigung ✍️ · Vollmacht (Behörde/Zulassung/Post) ✍️ · Kündigung (Wohnung, Vertrag) ✍️ · Widerspruch gegen Bescheid ✍️ |

### Welle 2 – Familie, Wohnen, Bildung
| Behörde | Formulare |
|---|---|
| **Elterngeldstelle** | Elterngeldantrag 🗺️✅ · Einkommensnachweis/Arbeitgeberbescheinigung ✅ |
| **Wohngeldstelle** | Wohngeldantrag (Mietzuschuss/Lastenzuschuss) 🗺️✅ · Mietbescheinigung ✅ · Verdienstbescheinigung ✅ |
| **BAföG-Amt** | Formblatt 1–8 ✅ (auch BAföG Digital 🌐) |
| **Jugendamt** | Unterhaltsvorschuss-Antrag 🗺️✅ · Kita-Gutschein/Betreuung 🗺️ |
| **Bürgeramt** | Anmeldung/Abmeldung 🗺️✅ · Antrag Führungszeugnis 🌐 · Meldebescheinigung 🗺️ |

### Welle 3 – Rente, Gesundheit, Aufenthalt
| Behörde | Formulare |
|---|---|
| **Deutsche Rentenversicherung** | Kontenklärung V0100 ✅ · Altersrente R0100 ✅ · Reha G0100 ✅ · Erwerbsminderung R0210 ✅ · Befreiung Minijob ✅ |
| **Ausländerbehörde** | Antrag Aufenthaltstitel/Verlängerung 🗺️✅ · Einbürgerungsantrag 🗺️✅ · Verpflichtungserklärung (nur vor Ort) |
| **Versorgungsamt** | Antrag Schwerbehindertenausweis 🗺️✅ |
| **Pflegekasse / Krankenkasse** | Pflegegrad-Antrag ✅ · Familienversicherung (je Kasse) ✅ |
| **Rundfunkbeitrag** | Befreiung/Ermäßigung ✅ · An-/Abmeldung 🌐 |

### Welle 4 – Fahrzeug, Steuer, Sonstiges
| Behörde | Formulare |
|---|---|
| **Zulassungsstelle / Zoll** | SEPA-Mandat Kfz-Steuer ✅ · Vollmacht Zulassung ✍️ |
| **Finanzamt** | Steuererklärung & Fragebogen 🌐 (nur Info + Link zu ELSTER) · Freistellungsauftrag (Bank) ✅ |
| **Gewerbeamt** | Gewerbeanmeldung/-abmeldung 🗺️✅ |
| **Standesamt** | Anträge Urkunden 🗺️ |

Ungefähr **80–100 Formularseiten** + 15–20 Behördenseiten nach allen Wellen.

## Teil C – Ablauf
1. **Schritt 1:** Tool + Erkennung + 1-€-Bezahlung + rechtliche Texte + Welle 1 (~25 Formularseiten). Danach live.
2. **Schritte 2–4:** je eine Welle pro Arbeitssitzung; jede Quelle einzeln geprüft.
3. Laufend: Social-Media-Posts (Postiz) zu jedem neuen Formular („Kindergeld in 5 Minuten ausfüllen“).

## Was der Inhaber vorher erledigen muss
- Stripe-Live-Schlüssel in Hostinger eintragen (falls noch nicht) – sonst kein 1-€-Kauf möglich.
- Impressum/AGB-Platzhalter ausfüllen (schon offen) – Pflicht, sobald Geld verlangt wird.
- Zum Prüfen der Quellen: Hosts wie `arbeitsagentur.de`, `deutsche-rentenversicherung.de`, `bafög.de`, `justiz.de`
  in der Cloud-Umgebung freigeben (sonst baue ich mit Link-Platzhaltern, die ich markiere).
