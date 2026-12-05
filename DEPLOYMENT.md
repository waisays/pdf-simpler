# Deployment auf Hostinger

Zwei Varianten – beide kostenlos im Betrieb, da keine Datenbank nötig ist.

## A) Node.js-Website (empfohlen, mit Sicherheits-Headern)

1. hPanel → Websites → *Node.js-App hinzufügen* → GitHub-Repo `waisays/pdf-simpler` verbinden.
2. Branch wählen, **Node 20**, Startbefehl `npm start`, Einstiegsdatei `server.js`.
3. Keine Umgebungsvariablen nötig (`PORT` setzt Hostinger selbst).
4. Nach dem Build prüfen: `https://<domain>/healthz` → `{"status":"ok"}`.

## B) Statisches Hosting (jeder Webspace)

Inhalt von `frontend/` in `public_html/` hochladen. Fertig.
Hinweis: `.mjs`-Dateien müssen als `text/javascript` ausgeliefert werden – die
mitgelieferte `frontend/.htaccess` erledigt das auf Apache/LiteSpeed.

## Vor dem Livegang

- [ ] `frontend/impressum.html` – Name, Anschrift, E-Mail eintragen (Pflicht in DE).
- [ ] `frontend/datenschutz.html` prüfen.
- [ ] Eigene Domain + SSL in hPanel aktivieren.
