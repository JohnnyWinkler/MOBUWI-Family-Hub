# MOBUWI Family Hub – Benutzerverwaltung v2

Erweiterung für dein **bestehendes** GitHub-Repository `MOBUWI-Family-Hub` und **denselben** Cloudflare Worker `mobuwi-family-hub`. Kein zweiter Worker.

## Funktionen
- Übersichtliche Benutzerliste mit Suche, Rollen- und Kontostatus
- Benutzer hinzufügen, umbenennen, sperren/entsperren, löschen
- Admin kann ein temporäres Passwort vergeben; aktive Sitzungen werden dabei ungültig
- Neue Benutzer müssen beim ersten Login ihr Passwort ändern
- Eigene Profilbilder (JPG, PNG, WebP bis 2 MB) werden privat in Cloudflare R2 gespeichert
- Persönliches Profil mit Anzeigename, Emoji, Bild und optionalem Passwortwechsel
- Bestehende D1-Einkaufslisten und Family-Hub-Routing bleiben erhalten

## 1. Vorher sichern

Repository committen oder lokal sichern. D1-Datenbank vor Schemaänderungen sichern. **Keine bestehende D1-Datenbank löschen.**

## 2. Cloudflare R2 erstellen

```bash
npx wrangler r2 bucket create mobuwi-avatars
```

In der **bestehenden** `wrangler.jsonc` auf oberster Ebene ergänzen (bestehende `assets`, `main`, `d1_databases`, `name` behalten):

```json
"r2_buckets": [
  { "binding": "AVATARS", "bucket_name": "mobuwi-avatars" }
]
```

Kommas zwischen JSON-Feldern beachten. **Bucket nicht öffentlich machen.** Profilbilder werden nur nach Anmeldung über den Worker ausgeliefert.

## 3. Bestehende D1-Datenbank erweitern

Diese Datei in das Repository-Root kopieren: `migrations/0002_user_management.sql`.

Dann **einmalig** ausführen:

```bash
npx wrangler d1 execute mobuwi-db --remote --file=./migrations/0002_user_management.sql
```

Nicht mehrfach ausführen: SQLite `ALTER TABLE ADD COLUMN` meldet sonst doppelte Spalten.

## 4. Code aktualisieren

Den Inhalt dieses Pakets lokal bereitstellen. Im Terminal in das **Root** deines bestehenden Repositories wechseln und den Pfad zum Patch-Skript verwenden:

```bash
python /PFAD/ZUM/MOBUWI-User-Management-Update/apply_update.py
```

Das Skript erwartet die vorher erstellte Login-D1-Version und sichert die beiden geänderten Dateien als `*.before-user-management`. Es ergänzt:

- `worker/index.js`
- `apps/shopping/src/main.jsx`
- `apps/shopping/src/Management.jsx`
- `apps/shopping/src/management.css`
- `migrations/0002_user_management.sql`

Alternativ das Paket in das Repository-Root kopieren und ausführen:

```bash
python MOBUWI-User-Management-Update/apply_update.py
```

**Achtung:** Den Patch nicht zweimal ausführen. Bei abweichendem Code bricht er ohne Änderungen ab.

## 5. Testen und deployen

```bash
npm install
npm run build
npx wrangler deploy
```

Oder Änderungen committen und über GitHub/Cloudflare Workers Builds deployen. Der Worker-Name bleibt `mobuwi-family-hub`. Beide Domains bleiben am selben Worker.

**Empfohlene Tests:**
1. Als Admin einloggen, Benutzerliste öffnen.
2. Neuen Testbenutzer mit temporärem Passwort anlegen.
3. Testbenutzer auf anderem Gerät anmelden, Passwortwechsel erzwingen.
4. Mit neuem Passwort anmelden, altes Passwort muss abgewiesen werden.
5. JPG-Profilbild hochladen, auf anderem Gerät anzeigen.
6. Admin-Reset, Sperren/Entsperren und Löschung mit Testkonto prüfen.
7. Einkaufslisten-Synchronisation und Family-Hub-Startseite prüfen.

## Grenzen

- Der Passwort-Reset ist ein **Admin-Reset mit temporärem Passwort**, kein E-Mail-Reset.
- Admin muss das temporäre Passwort auf sicherem Weg übermitteln.
- R2-Uploads werden serverseitig auf Dateityp und 2 MB geprüft; für höhere Sicherheitsanforderungen sollten Bilder zusätzlich dekodiert und neu encodiert sowie die Authentifizierung professionell geprüft werden.
- Die Anwendung verwendet weiterhin PBKDF2 mit dem im bestehenden Worker eingestellten, funktionierenden Iterationswert (100'000). Nicht wieder auf 210'000 ändern.
- Keine Produktionsfreigabe ohne Test der echten Cloudflare-Laufzeit und der Datenbankmigration.
