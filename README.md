# MOBUWI Food - Integration in den bestehenden einen Worker

**Kein zweiter Worker, kein neues GitHub-Repository.** Nutzt die bestehende D1-Datenbank und dieselben Benutzerkonten. Auf `food.mobuwi.party` ist eine separate Anmeldung mit denselben Zugangsdaten erforderlich, weil Cookies hostgebunden sind.

## Enthaltene Funktionen
- Gemeinsam synchronisiertes Lebensmittel-Inventar (D1, automatisches Nachladen alle 10 Sekunden)
- Mengen, Einheiten, Lagerorte, Ablaufdaten, Mindestbestand, Notizen
- Übersicht und Kennzeichnung für bald ablaufende und abgelaufene Lebensmittel
- Erstellen, Bearbeiten, Löschen, Suche, Filter
- Button **Auf Einkaufsliste setzen**: legt das Produkt im vorhandenen Shopping-Backend an, standardmässig bei Migros; vermeidet exakte offene Dubletten gleichen Namens und Ladens
- Login mit vorhandenen MOBUWI-Benutzern; erzwungener Passwortwechsel wird im Shopping erledigt

## Noch nicht enthalten
- Barcode-Kamera-Scanner, automatische Rezepte, Push-Nachrichten, automatisch erkannte Produktbilder und Händlerpreise. Diese sind für spätere Versionen vorgesehen.
- Automatisches Zurückbuchen von Einkäufen aus Shopping ins Inventar.

## Installation
1. Vorher einen funktionierenden Git-Stand sichern.
2. ZIP entpacken, den **Inhalt** des Ordners `MOBUWI-Food` in den Root deines bestehenden Repositories kopieren.
3. PowerShell im Repository-Root öffnen und ausführen:

```powershell
python apply_food.py
```

4. D1-Datenbank **vor der Migration sichern**:

```powershell
npx wrangler login
npx wrangler d1 export mobuwi-db --remote --output mobuwi-backup.sql
```

   Backup-Datei niemals ins GitHub-Repository hochladen. Sie enthält möglicherweise persönliche Daten.
5. Tabellen anlegen:

```powershell
npx wrangler d1 execute mobuwi-db --remote --file=./migrations/0004_food.sql
```

6. Syntax und Build prüfen:

```powershell
node --check worker/index.js
node --check scripts/build-all.mjs
npm run build
```

   Prüfe, ob `dist/hub`, `dist/shopping` und `dist/food` vorhanden sind.
7. Erst dann deployen:

```powershell
npx wrangler deploy
```

8. Im Cloudflare-Dashboard unter dem **bestehenden** Worker `mobuwi-family-hub` → **Settings → Domains & Routes** die Custom Domain `food.mobuwi.party` hinzufügen. DNS sollte von Cloudflare angelegt werden, wenn die Zone dort verwaltet wird.
9. `food.mobuwi.party` aufrufen und mit bestehendem Benutzerkonto anmelden.

## Hinweise
- Das Installationsskript ändert nur `worker/index.js` und `scripts/build-all.mjs` und legt davon `.bak`-Kopien an. Diese Backup-Dateien nicht committen.
- Vorhandene Shopping- und Hub-Dateien bleiben unverändert.
- `0004_food.sql` fügt nur eine neue Tabelle mit Indizes hinzu.
- Die neue Anwendung wurde syntaktisch vorbereitet, aber noch nicht in deinem Cloudflare-Konto getestet.
- Wenn das Skript wegen abweichendem Worker-Code abbricht, **nicht blind manuell ersetzen**.
