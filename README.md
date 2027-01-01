# MOBUWI Shopping v3: Installationspaket

Dieses Paket basiert auf deinen hochgeladenen `worker/index.js`, `0001_init.sql` und `0002_user_management.sql` sowie der zuvor hochgeladenen `main.jsx`. Es erweitert **denselben Worker und dieselbe D1-Datenbank**. Kein zweites Repository.

## Was funktioniert nach erfolgreicher Installation?
- **Einkaufsmodus:** pro Laden filtern, grosse Abhakflächen, Fortschritt; Änderungen über die vorhandene D1-API.
- **Wer kauft was:** Zuweisungen an bestehende Bewohner; in D1 gespeichert.
- **Aktivitäten:** In-App-Feed über erstellte, aktualisierte, gelöschte und zugewiesene Produkte. Kein Web-Push bei geschlossener App.
- **Statistiken:** Listenwerte nach Laden und aufgezeichnete Einzelpreise nach Monat. Nicht mit tatsächlich bezahlten Beträgen verwechseln.
- **Produktsuche und Preisvergleich:** Suche über *selbst erfasste* Produktpreise; Vergleiche nach Laden. Es sind keine Live-Preise der Händler, und die Liste enthält erst nach neuen Produktänderungen Einträge. Echte Händler-APIs müssen später zusätzlich angebunden werden.

## Wichtige Sicherheitsmassnahmen
1. Zuerst einen funktionierenden Git-Commit/Branch sichern.
2. Datenbank sichern, z.B. im Repository-Root nach `npx wrangler login`:

```powershell
npx wrangler d1 export mobuwi-db --remote --output mobuwi-backup.sql
```

   Backup-Datei nicht auf GitHub hochladen, da sie Benutzerdaten enthält.
3. Das Skript schreibt `.bak`-Kopien von `worker/index.js` und `apps/shopping/src/main.jsx`. `.bak`-Dateien nicht auf GitHub hochladen.

## Installation
1. ZIP entpacken, den gesamten Inhalt des Ordners `MOBUWI-Shopping-v3` in den **Root** deines lokalen Repositories kopieren.
2. PowerShell im Repository-Root öffnen:

```powershell
python apply_shopping_v3.py
```

   Bei fehlendem Python: `py apply_shopping_v3.py`.
   Das Skript prüft die erwarteten Code-Stellen und bricht bei Abweichungen ab.
3. **Datenbankmigration vor Deployment ausführen:**

```powershell
npx wrangler d1 execute mobuwi-db --remote --file=./migrations/0003_shopping_v3.sql
```

4. Code lokal prüfen:

```powershell
node --check worker/index.js
npm run build
```

5. Erst nach erfolgreichem Build die geänderten Dateien committen und deployen:

```powershell
npx wrangler deploy
```

6. Shopping im Browser testen, idealerweise zuerst mit einem Testprodukt und einem zweiten Benutzerkonto.

## Bekannte Grenzen
- Noch keine automatische Händler-Produktdatenanbindung, daher keine verifizierten Live-Preise oder automatischen Produktbilder.
- Noch keine Smartphone-Push-Benachrichtigungen. Für Push sind Service Worker, Abonnements und VAPID nötig.
- Produktpreis-Historie wird bei jedem Speichern eines Artikels mit Preis ergänzt, auch wenn sich der Preis nicht geändert hat. Monatsstatistik zählt also **Preisaufzeichnungen**, nicht Einkäufe.
- Für einen echten Preisvergleich müssen Produkte hinsichtlich Marke, Packungsgrösse und Einheit identisch sein. Die aktuelle Suche vergleicht nur gleich/ähnlich benannte Artikel; bitte selbst prüfen.
- Das Paket wurde nicht in deinem Cloudflare-Account ausgeführt und ist nicht live getestet.
