# MOBUWI Family Hub

Startseite für **mobuwi.party** (Morof · Bürki · Winkler). React + Vite, als Cloudflare Worker mit statischen Assets deploybar.

## Lokal starten

```bash
npm install
npm run dev
```

## Build und Deployment

```bash
npm run build
npx wrangler login
npx wrangler deploy
```

Oder GitHub mit **Cloudflare Workers Builds** verbinden: Repository `MOBUWI-Family-Hub` auswählen, Build-Befehl `npm run build`, Deploy-Befehl `npx wrangler deploy`. Der Worker-Name ist `mobuwi-family-hub`.

Im Cloudflare-Dashboard unter **Workers & Pages → mobuwi-family-hub → Settings → Domains & Routes → Add → Custom Domain** die Domain `mobuwi.party` zuweisen. Die Domain muss in einer aktiven Cloudflare-Zone liegen.

## Features

- Responsives Dashboard mit 6 App-Kacheln
- Link-Adressen in den Einstellungen editierbar
- Pinnwand mit Notizen und Erledigt-Markierung
- Hell/Dunkel-Modus, Begrüssung nach Tageszeit

**Wichtig:** Links sind zunächst Platzhalter für eigenständige Apps. Diese Apps müssen separat bereitgestellt werden. Pinnwand, Link-Anpassungen und Design-Einstellung liegen nur im `localStorage` des jeweiligen Browsers, werden also nicht zwischen Bewohnern synchronisiert. Es gibt noch keinen Login und kein Backend. Die Website ist öffentlich, sofern nicht separat geschützt.

## GitHub

Ein neues Repository `MOBUWI-Family-Hub` erstellen und den Inhalt dieses Ordners (nicht den übergeordneten Ordner) ins Repository hochladen. `node_modules` und `dist` nicht committen.
