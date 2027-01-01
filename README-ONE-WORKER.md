# MOBUWI Family Hub: EIN Worker für alle Subdomains

Dieses Paket wird **in das Root deines bestehenden GitHub-Repositories `MOBUWI-Family-Hub` kopiert**. Die bestehende Family-Hub-App (`src`, `index.html`, `vite.config.js`) bleibt erhalten.

## 1. Dateien kopieren

- `apps/shopping/` hinzufügen
- `worker/index.js` hinzufügen
- `scripts/build-all.mjs` hinzufügen
- `wrangler.jsonc` im Root **ersetzen**
- **Wichtig:** `package.json` im Root behalten und dessen Scripts anpassen (siehe unten)

## 2. Root-package.json anpassen

In deinem bestehenden `package.json` nur die Scripts `build` und `deploy` wie folgt setzen:

```json
"build": "node scripts/build-all.mjs",
"deploy": "npm run build && wrangler deploy"
```

Die anderen Scripts und Abhängigkeiten bleiben unverändert. Der bisherige Hub und die Shopping-App nutzen beide React, Vite und lucide-react, die bereits im bisherigen Hub-Projekt vorhanden sind.

## 3. Cloudflare

**Nur den bestehenden Worker `mobuwi-family-hub` verwenden!**

- GitHub-Repository: `MOBUWI-Family-Hub`
- Root directory: `/` (Repository-Root)
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Worker-Name: `mobuwi-family-hub`

Unter **Workers & Pages → mobuwi-family-hub → Settings → Domains & Routes → Add → Custom Domain** beide Hostnamen demselben Worker zuweisen:

- `mobuwi.party` → Family Hub
- `shopping.mobuwi.party` → Shopping-App

Die Domain muss in einer aktiven Cloudflare-Zone liegen. Es ist **kein zweiter Worker** nötig. Falls ein separater `mobuwi-shopping`-Worker bereits existiert, muss die Subdomain vor dem Umhängen von dessen Custom Domain entfernt werden.

## 4. Funktionsweise

Ein Build erzeugt:

```text
dist/
  hub/index.html
  hub/assets/...
  shopping/index.html
  shopping/assets/...
```

`worker/index.js` liest den Hostnamen und liefert die jeweils passende App aus. Weitere Apps können nach demselben Muster ergänzt werden (Build-Zeile, Domain-Mapping, Custom Domain).

## 5. Lokal testen

Für die beiden Frontends unabhängig:

```bash
npm install
npm run dev
```

Shopping separat:

```bash
npx vite apps/shopping
```

Für den **gesamten Worker**:

```bash
npm run build
npx wrangler dev
```

Lokal wird standardmässig der Hub angezeigt, weil `localhost` nicht zu den Shopping-Hostnamen gehört. Zum Testen des Shopping-Hostroutings kann ein Host-Header mit `shopping.mobuwi.party` gesendet werden (z.B. curl). Nach Deployment die beiden echten Domains im Browser testen.

## Hinweise

- Der Shopping-Link ist im bestehenden Hub bereits auf `https://shopping.mobuwi.party` gesetzt.
- Die Daten beider Apps werden derzeit **nur im jeweiligen Browser** gespeichert, nicht geräteübergreifend synchronisiert.
- Händlerpreise und Produktbilder werden nicht automatisch übernommen; die Produktsuche öffnet nur eine Websuche.
- Ohne zusätzliche Zugriffskontrolle sind die Apps öffentlich erreichbar.

## Korrektur bei ERR_TOO_MANY_REDIRECTS

In der ursprünglichen Worker-Datei wurde `/hub/index.html` angefordert. Cloudflare normalisiert das auf `/hub/`; dadurch konnte eine Redirect-Schleife entstehen. Diese Version fragt stattdessen den kanonischen Pfad `/hub/` bzw. `/shopping/` an. Nach dem Austausch erneut deployen.

Bei `DNS_PROBE_FINISHED_NXDOMAIN` muss `shopping.mobuwi.party` im Cloudflare Worker als **Custom Domain** hinzugefügt werden. Cloudflare erzeugt dann normalerweise den DNS-Eintrag.
