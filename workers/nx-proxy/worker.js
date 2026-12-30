// Reverse proxy till PostHog EU — PostHogs officiella Cloudflare Worker
// (posthog.com/docs/advanced/proxy/cloudflare). Adblockers blockerar på
// *.posthog.com; via egen workers.dev-host går skript och events igenom.
// Samtycket styrs fortfarande av cookie-bannern (opt_out_capturing_by_default).

const API_HOST = 'eu.i.posthog.com';
const ASSET_HOST = 'eu-assets.i.posthog.com';

async function handleRequest(request, ctx) {
  const url = new URL(request.url);
  const pathWithParams = url.pathname + url.search;
  if (url.pathname.startsWith('/static/') || url.pathname.startsWith('/array/')) {
    return retrieveAsset(request, pathWithParams, ctx);
  }
  return forwardRequest(request, pathWithParams);
}

async function retrieveAsset(request, pathWithParams, ctx) {
  // Origin måste med till PostHog, annars saknar svaret Access-Control-Allow-Origin.
  // Den ingår i cachenyckeln (Cache API ignorerar Vary: Origin).
  const origin = request.headers.get('Origin') ?? '';
  const keyUrl = new URL(request.url);
  keyUrl.searchParams.set('__origin', origin);
  const cacheKey = new Request(keyUrl);
  let response = await caches.default.match(cacheKey);
  if (!response) {
    response = await fetch(`https://${ASSET_HOST}${pathWithParams}`, {
      headers: origin ? { Origin: origin } : {},
    });
    // Cacha bara lyckade svar — ett tillfälligt fel ska inte fastna i edge-cachen
    if (response.ok) ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
  }
  return response;
}

async function forwardRequest(request, pathWithParams) {
  const headers = new Headers(request.headers);
  // Våra cookies ska aldrig till PostHog; bara PostHog-nycklar får följa med
  headers.delete('cookie');
  if (!/^Bearer ph[csx]_/.test(headers.get('authorization') ?? '')) headers.delete('authorization');
  headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');

  return fetch(new Request(`https://${API_HOST}${pathWithParams}`, {
    method: request.method,
    headers,
    body: request.method !== 'GET' && request.method !== 'HEAD' ? await request.arrayBuffer() : null,
    redirect: request.redirect,
  }));
}

export default {
  fetch(request, env, ctx) {
    return handleRequest(request, ctx);
  },
};
