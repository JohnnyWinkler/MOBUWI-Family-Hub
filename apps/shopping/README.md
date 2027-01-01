# MOBUWI Shopping

Digitale Einkaufsliste für das Weberhaus. **React + Vite**, bereit für Cloudflare Workers unter `shopping.mobuwi.party`.

## Funktionen

- Einkaufsläden: Migros, Coop, Aldi, Lidl, Denner, OTTO’S, Andere; eigene Läden ergänzen
- Produkte erfassen, bearbeiten, löschen, abhaken und nach Laden filtern
- Mengen, Einheiten, Einzelpreise in CHF, automatische Zwischensummen
- Optional Produktbild-URL, Produktseiten-Link, Notizen
- Händlerbezogene Websuche beim Erfassen (keine automatische Übernahme)
- JSON-Export/Import als Backup

**Wichtig:** Noch keine Live-Preisabfrage oder automatische Händlerbildübernahme. Die Websuche hilft beim Finden, Werte werden manuell eingetragen. Produktbilder von externen URLs können wegen Hotlink-Schutz fehlen. Preise sind nicht verifiziert und können abweichen. Die App speichert Daten lokal pro Browser, nicht gemeinsam über Geräte. Für geteilte Listen und verlässliche Live-Produktdaten braucht es ein Backend, eine Datenbank und eine geeignete lizenzierte Händler-API. Die Website ist ohne zusätzlichen Zugriffsschutz öffentlich erreichbar.

## Lokal

```bash
npm install
npm run dev
```

## GitHub / Cloudflare Worker

1. Neues GitHub-Repository **`MOBUWI-Shopping`** erstellen.
2. Den Inhalt dieses Projektordners ins Repository hochladen.
3. Cloudflare Dashboard → **Workers & Pages → Create → GitHub** → Repository auswählen.
4. **Worker-Name:** `mobuwi-shopping` (muss mit `wrangler.jsonc` übereinstimmen).
5. **Build command:** `npm run build`
6. **Deploy command:** `npx wrangler deploy`
7. Nach dem ersten Deployment: Worker → **Settings → Domains & Routes → Add → Custom Domain** → `shopping.mobuwi.party`.
8. Die Domain `mobuwi.party` muss in einer aktiven Cloudflare-Zone liegen.

Cloudflare-Worker kann alternativ lokal mit `npm run build && npx wrangler deploy` veröffentlicht werden.

### Family Hub

Im MOBUWI Family Hub den Link für Shopping auf `https://shopping.mobuwi.party` setzen. Dieser ist im bisherigen Hub bereits als Standardlink hinterlegt.
