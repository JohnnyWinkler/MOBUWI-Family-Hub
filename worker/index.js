// One Worker, multiple subdomains. Static files are built to dist/hub and dist/shopping.
const domains = new Map([
  ['mobuwi.party', 'hub'],
  ['www.mobuwi.party', 'hub'],
  ['shopping.mobuwi.party', 'shopping'],
]);
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const app = domains.get(url.hostname) || 'hub';
    const prefix = `/${app}`;
    // Vite generates URLs with /hub/ or /shopping/ prefixes.
    // Allow only assets in the chosen application's directory.
    let path = url.pathname;
    if (path.startsWith(prefix + '/')) path = path.slice(prefix.length);
    if (path === '/') path = '/index.html';
    if (path.includes('..') || path.includes('\\')) return new Response('Bad request', {status: 400});
    const assetUrl = new URL(request.url);
    assetUrl.pathname = prefix + path;
    const response = await env.ASSETS.fetch(new Request(assetUrl, request));
    if (response.status !== 404) return response;
    // SPA fallback only for HTML navigation, not missing JS/CSS/images.
    if (request.method === 'GET' && (request.headers.get('accept') || '').includes('text/html') && !path.includes('.')) {
      assetUrl.pathname = prefix + '/index.html';
      return env.ASSETS.fetch(new Request(assetUrl, request));
    }
    return response;
  }
};
