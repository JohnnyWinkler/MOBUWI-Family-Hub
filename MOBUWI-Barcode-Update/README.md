# MOBUWI Food Barcode-Erfassung

Dieses Update basiert auf den vom Benutzer gelieferten aktuellen Dateien `main 1.jsx` und `index 1.js`. Der Worker enthält bereits `/api/food2/barcode`. **Keine neue D1-Migration** und keine Änderungen am Worker nötig.

## Installation (PowerShell)
1. Repository und D1 sichern; Paket in einen separaten Ordner entpacken.
2. Im Repository-Hauptordner: `python "C:\Pfad\zum\MOBUWI-Barcode-Update\install_barcode.py"`
3. `npm run build` ausführen. Bei Fehler **nicht deployen**; `apps/food/src/main.jsx.before-barcode.bak` wiederherstellen.
4. Erst nach erfolgreichem Test: `npx wrangler deploy`.
5. Unter Food -> Lebensmittel erfassen Barcode eingeben oder Kamera nutzen; Daten prüfen und normal speichern.

Die Browser-API `BarcodeDetector` ist nicht in allen Browsern verfügbar. Manuelle Barcode-Eingabe funktioniert unabhängig davon. Produkte ohne Open-Food-Facts-Eintrag müssen manuell erfasst werden. Kein automatisches Zusammenführen bereits vorhandener Lebensmittel.

Das Update speichert Produktname, Bild-URL und optional Marke/Packungsgrösse im Notizfeld. Das Mindesthaltbarkeitsdatum wird nicht von Open Food Facts übernommen. Die Bild-URL wird wie bisher über das Food-Formular gespeichert.
