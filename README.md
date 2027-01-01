# MOBUWI Shopping: Benutzerlogin und gemeinsame D1-Liste

**Erweiterung des BESTEHENDEN Repositories `MOBUWI-Family-Hub` und des EINEN Workers `mobuwi-family-hub`.**

## Funktionen

- Anmeldung mit persönlichen Benutzernamen und Passwörtern
- Administrator erstellt weitere Bewohner-Konten
- Anzeigename und Emoji-Avatar pro Profil (noch kein Foto-Upload)
- Eine zentrale Einkaufsliste in Cloudflare D1
- Automatisches Aktualisieren ca. alle 5 Sekunden und manuelle Aktualisierung
- Shop-Zuordnung, Produktbilder-URL, Preise, Mengen, Bearbeiten, Abhaken, Löschen
- HttpOnly/Secure/SameSite-Cookie, PBKDF2-Passworthashes, serverseitige Authentifizierung, Login-Drosselung

**Hinweis:** Die Family-Hub-Startseite `mobuwi.party` bleibt öffentlich. Die **Shopping-Daten und Shopping-API** sind nur nach Anmeldung zugänglich. Kein echter Profilbild-Upload, nur Emoji-Avatar. Bestehende Browser-localStorage-Einkaufslisten werden nicht automatisch migriert. Vor dem Wechsel unbedingt die bisherige Liste exportieren oder sichern. Die Datenbank ist nach der Einrichtung zunächst leer.

## Schritt 1: Dateien aktualisieren

Kopiere diese drei Pfade in das Root deines bestehenden GitHub-Repositories:

- `worker/index.js` **ersetzen**
- `apps/shopping/src/main.jsx` **ersetzen**
- `apps/shopping/src/secure.css` **hinzufügen**
- `migrations/0001_init.sql` **hinzufügen**

`apps/shopping/src/style.css`, `package.json`, `scripts/build-all.mjs` und die übrigen Hub-Dateien bleiben erhalten.

## Schritt 2: D1-Datenbank anlegen

In einem Terminal mit Wrangler-Anmeldung:

```bash
npx wrangler login
npx wrangler d1 create mobuwi-db
```

Kopiere die ausgegebene `database_id`.

## Schritt 3: D1-Binding in die bestehende `wrangler.jsonc` einfügen

Ergänze im Root **auf oberster JSON-Ebene** (neben `name`, `main` und `assets`):

```json
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "mobuwi-db",
    "database_id": "DEINE_ECHTE_DATABASE_ID"
  }
]
```

**Nicht** den vorhandenen Worker-Namen, `main`, `assets`, `run_worker_first` oder das Build-Script entfernen. Vorherige Kommas in JSON beachten.

## Schritt 4: Tabellen anlegen

Im Repository-Root:

```bash
npx wrangler d1 execute mobuwi-db --remote --file=./migrations/0001_init.sql
```

Dieser Schritt muss vor der Nutzung der Login-Seite erfolgen.

## Schritt 5: Einmaliges Bootstrap Secret

Erstelle ein **zufälliges Secret mit mindestens 24 Zeichen** und speichere es in Cloudflare unter **Worker → Settings → Variables and Secrets** als Secret mit dem exakten Namen:

`BOOTSTRAP_SECRET`

Alternativ per Wrangler:

```bash
npx wrangler secret put BOOTSTRAP_SECRET
```

Kein Secret und keine Passwörter ins GitHub-Repository schreiben!

## Schritt 6: Deployment

In Cloudflare Workers Builds beim bestehenden Worker:

- Repository: `MOBUWI-Family-Hub`
- Worker-Name: `mobuwi-family-hub`
- Build: `npm run build`
- Deploy: `npx wrangler deploy`
- Domains: `mobuwi.party` und `shopping.mobuwi.party` am **gleichen Worker**

Nach dem Push muss der Build erfolgreich sein und die D1-Bindung im Worker sichtbar sein.

## Schritt 7: Administrator einrichten

Öffne `https://shopping.mobuwi.party` → **Erste Einrichtung**. Gib deinen gewünschten Benutzernamen, Anzeigenamen, ein Passwort mit mindestens 12 Zeichen und das Bootstrap Secret ein. Danach anmelden.

Unter dem Benutzer-Icon oben rechts → **Bewohner verwalten** kannst du weitere Benutzer erstellen. Nur der erste Benutzer hat die Admin-Rolle.

Nach erfolgreicher Einrichtung kannst du `BOOTSTRAP_SECRET` aus Cloudflare entfernen. Die Einrichtung ist nach dem ersten Benutzer ohnehin serverseitig gesperrt.

## Wichtige Grenzen

- Die automatische Synchronisierung erfolgt per Polling etwa alle 5 Sekunden, nicht per WebSocket.
- Gleichzeitige Änderungen am selben Produkt: die letzte gespeicherte Änderung gewinnt.
- Es gibt noch keine Self-Service-Passwortzurücksetzung, keine Passwortänderung und keinen Foto-Upload.
- Bestehende Browserdaten werden nicht automatisch in D1 übernommen.
- Die Anmeldung schützt die Daten über API-Checks. Die öffentliche JavaScript-App selbst wird ausgeliefert, zeigt ohne gültige Session aber nur den Login.
- Die aktuelle Lösung ist für eine kleine private Hausgemeinschaft gedacht. Vor breiter öffentlicher Nutzung sollten Sicherheitsprüfungen, Account-Recovery, Audit-Logs und automatisierte Tests ergänzt werden.
