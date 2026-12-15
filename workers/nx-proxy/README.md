# PostHog reverse proxy (Cloudflare Worker)

Skickar PostHog-trafik via `tkl-nx.<konto>.workers.dev` i stället för
`*.posthog.com`, så adblockers som blockerar på domännamn inte stoppar
skript (t.ex. Web Vitals) och events. Egen subdomän under `tklnexus.se`
vore bättre, men DNS ligger hos simply.com och kan inte peka en Worker dit.

## Deploy

```bash
cd workers/nx-proxy
npx wrangler login
npx wrangler deploy
```

Verifiera: `https://tkl-nx.tklnexus.workers.dev/static/web-vitals.js` ska ge 200.

Sätt sedan `NEXT_PUBLIC_POSTHOG_HOST=https://tkl-nx.tklnexus.workers.dev` i
`.env.local` och som GitHub-secret, och deploya sajten. `ui_host` ska förbli
`https://eu.posthog.com`.

Byts Worker-URL:en måste CSP:n uppdateras i både `next.config.ts` och
`firebase.json` (paritetstestet fångar om de skiljer sig).
