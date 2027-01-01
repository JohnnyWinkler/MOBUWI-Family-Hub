# MOBUWI Food: Bestand mit + / - ändern

Die Buttons verändern den Bestand um **1 Einheit pro Klick**. Der Bestand wird nicht negativ. Die bestehende Food-API speichert Änderungen in D1, andere Bewohner sehen sie beim nächsten Nachladen.

1. Projektstand sichern.
2. `apply_stock_buttons.py` in den Hauptordner von `MOBUWI-Family-Hub` kopieren.
3. PowerShell im Hauptordner:

```powershell
python apply_stock_buttons.py
npm run build
```

4. Wenn der Build erfolgreich ist, deployen:

```powershell
npx wrangler deploy
```

5. `food.mobuwi.party` neu laden und auf einer Lebensmittelkarte + / - testen.

**Wichtig:** Keine neue Datenbankmigration nötig. Der bestehende Worker muss die Food-API bereits unterstützen. Die Änderung betrifft nur `apps/food/src/main.jsx` und `apps/food/src/style.css`. Das Skript erstellt Sicherungskopien. Diese nicht auf GitHub hochladen. Bei abweichendem Code bricht das Skript ab.
