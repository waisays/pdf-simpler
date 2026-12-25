# Deployment auf Hostinger

PDF Simpler ist ein SaaS: Die PDF-Verarbeitung läuft im Browser, der Node-Server
(`server.js`) liefert die Seite aus und betreibt Konten, das Gratis-Kontingent
(20 Aufgaben / 24 Std.) und Pro-Abos (Stripe). Daten liegen in MySQL.

## Node.js-Website (Produktion)

1. hPanel → Websites → Node.js-App (`pdfsimpler.com`), **Node 20**, Start `npm start`, Einstieg `server.js`.
   Quelle: GitHub-Repo `waisays/pdf-simpler` (Auto-Deploy) oder ZIP-Archiv.
2. hPanel → Datenbanken → MySQL-Datenbank anlegen. Die Tabellen legt der Server beim Start selbst an.
3. Umgebungsvariablen setzen (hPanel → Node.js → Umgebungsvariablen), siehe `.env.example`:

| Variable | Pflicht | Beispiel / Hinweis |
|---|---|---|
| `NODE_ENV` | ja | `production` |
| `BASE_URL` | ja | `https://pdfsimpler.com` |
| `DB_HOST` `DB_PORT` `DB_USER` `DB_PASSWORD` `DB_NAME` | ja | Host `127.0.0.1`, Port `3306` |
| `JWT_SECRET` | ja | lange Zufallszeichenkette (min. 32 Zeichen) |
| `ADMIN_EMAILS` | empfohlen | Ihre E-Mail – öffnet `/admin.html` |
| `STRIPE_SECRET_KEY` | für Zahlungen | `sk_live_…` aus dem Stripe-Dashboard |
| `STRIPE_WEBHOOK_SECRET` | für Zahlungen | `whsec_…` (Webhook-URL: `https://pdfsimpler.com/api/stripe/webhook`, Ereignisse `checkout.session.completed`, `customer.subscription.*`) |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` | für E-Mails | Hostinger-Postfach, z. B. `smtp.hostinger.com`, `465` |
| `STRIPE_TAX_RATE_ID` | empfohlen | Steuersatz aus Stripe (Produkte → Steuersätze, „USt. 19 %“, **inklusive**), z. B. `txr_…`. Weist die Umsatzsteuer auf jeder Pro-Rechnung aus; die Preise bleiben brutto |
| `STRIPE_AUTOMATIC_TAX` | optional | `1` = Stripe Tax berechnet die USt. je EU-Land (OSS). Erst Stripe Tax im Dashboard aktivieren und beim BZSt für OSS registrieren. Die Bruttopreise bleiben gleich; Preisseite/AGB nennen weiter 19 % (für Kunden aus Deutschland) |
| `FREE_DAILY_LIMIT` / `FREE_WINDOW_HOURS` | nein | Standard `20` / `24` |
| `REQUIRE_SIGNUP` | nein | Standard: für jede Aufgabe ist ein kostenloses Konto nötig. `0` = Gäste nutzen das Gratis-Kontingent ohne Konto (dann auch die Werbetexte in `frontend/js/lang/*.js`, `frontend/index.html` und die AGB anpassen) |
| `GOOGLE_SITE_VERIFICATION` | nein | Code aus der Google Search Console (Methode „HTML-Tag“), wird als Meta-Tag ausgegeben |
| `BING_SITE_VERIFICATION` | nein | Code aus Bing Webmaster Tools (Meta-Tag `msvalidate.01`) |
| `INDEXNOW_KEY` | nein | Eigener IndexNow-Schlüssel (sonst der feste Schlüssel aus server/seo.js); nach jedem Deploy `npm run indexnow` |
| `PRICE_MONTHLY_CENTS` / `PRICE_YEARLY_CENTS` / `CURRENCY` | nein | Standard `599` / `4799` / `eur` |

4. Prüfen: `https://pdfsimpler.com/healthz` → `{"status":"ok","database":"ok","payments":true,"mail":true}`.

Ohne Stripe-Schlüssel funktioniert alles außer dem Kauf (Hinweis „Zahlungen noch nicht freigeschaltet“).
Ohne SMTP werden E-Mails nur ins Server-Log geschrieben. Ohne Datenbank läuft die Seite ohne Konten und ohne Limit.

## Vor dem Livegang

- [ ] `frontend/impressum.html`, `agb.html`, `widerruf.html` – Platzhalter in [eckigen Klammern] ausfüllen.
- [ ] `frontend/datenschutz.html` prüfen (Stripe, Konto, Newsletter sind beschrieben).
- [ ] AGB/Widerruf/Datenschutz anwaltlich prüfen lassen (keine Rechtsberatung).
- [ ] Stripe: Konto verifizieren, Steuern (Stripe Tax oder Preise inkl. MwSt.), Kundenportal aktivieren.
- [ ] SSL in hPanel aktiv, HTTPS-Weiterleitung an.

## Datenschutz-Grundsätze (nicht ändern)

- Dateien werden **nie** hochgeladen oder gespeichert.
- Newsletter nur mit ausdrücklichem Häkchen **und** bestätigter E-Mail (Double-Opt-in); die Admin-CSV enthält nur diese Personen.
