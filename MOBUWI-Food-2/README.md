# MOBUWI Food 2.0 – Integrationsentwurf (nicht produktionsgetestet)

Enthält: Ablaufwarnungen mit Vorwarnzeit, Barcode-Lookup Open Food Facts und Kamera-Scan (Browser-Unterstützung abhängig), einfache Rezeptvorschläge, Chargen, Shopping-Nachfüllfunktion auf Knopfdruck, Grundstatistik, Aktivitätslog und Wochenmenüplan (für spätere Calendar-Integration).

**Wichtige Grenzen:** Dies ist eine Vorabintegration und wurde nicht mit der aktuellen produktiven D1-Struktur getestet. Automatische Push-Benachrichtigungen sind nicht enthalten. Der Barcode-Scan zeigt Daten, legt aber noch keinen neuen Food-Artikel automatisch an. Rezeptideen sind feste Vorlagen. Die Nachfüllliste wird per Knopfdruck ausgelöst, nicht automatisch bei jeder Bestandsänderung. Die bisherigen +/- Buttons und Bearbeitungsfunktionen sind noch nicht chargensynchron. Nach Installation nur die neue Chargensteuerung nutzen, bis dies bereinigt ist. Die Shopping-API nutzt möglicherweise andere Tabellenspalten, weshalb die Shopping-Funktion vor Live-Betrieb getestet werden muss.

## Installation nur in Testkopie
1. Projekt und D1 sichern. ZIP in einen **separaten Ordner** entpacken, nicht alles direkt in `apps/food` kopieren.
2. `apply_food2.py` aus dem Paket im Repository-Hauptordner ausführen, zusammen mit den Unterordnern `patch`, `apps`, `migrations` des Pakets.
3. `node --check worker/index.js` und `npm run build` prüfen. Bei Fehler: NICHT deployen; die `.before-food2.bak`-Sicherungen sind vorhanden.
4. Migration `0006_food2.sql` erst auf einer Test-D1-Datenbank prüfen. Sie übernimmt vorhandene Bestände als jeweils eine Charge.
5. Erst nach Test der Endpunkte und der Shopping-Datenstruktur produktiv deployen.

**Hinweis:** Das Skript bricht ab, wenn es die erwartete Worker-Struktur nicht findet. Keine vorhandenen Dateien überschreiben, ohne Backup.
