# Cloudinary delete-proxy (Cloudflare Worker)

Håller `CLOUDINARY_API_SECRET` utanför webbläsaren. Klienten anropar Workern
med sin Firebase ID-token; Workern verifierar admin-status via Firestore REST
(med användarens egen token — security rules är admin-kontrollen) och utför
den signerade raderingen mot Cloudinary.

## Deploy (engångsjobb, ~5 min)

1. Skapa gratis Cloudflare-konto: https://dash.cloudflare.com/sign-up
2. ```bash
   cd workers/cloudinary-delete
   npx wrangler login
   npx wrangler secret put CLOUDINARY_CLOUD_NAME
   npx wrangler secret put CLOUDINARY_API_KEY
   npx wrangler secret put CLOUDINARY_API_SECRET
   npx wrangler deploy
   ```
   VARNING (Windows): pipea ALDRIG värden till `secret put` från PowerShell —
   pipen lägger till BOM/radbrytning och Cloudinary svarar då 401
   ("Unknown API key ﻿..."). Skriv värdet interaktivt, eller använd
   `npx wrangler secret bulk <fil.json>` med en BOM-fri JSON-fil.
3. Kopiera URL:en som `deploy` skriver ut (nuvarande produktion:
   `https://tkl-cloudinary-delete.tklnexus.workers.dev`) och lägg i `.env.local`
   samt som GitHub-secret med samma namn (används av E2E/Deploy/SEO-workflows):
   ```
   NEXT_PUBLIC_CLOUDINARY_DELETE_URL=https://tkl-cloudinary-delete.tklnexus.workers.dev
   ```
4. Bygg om och deploya sajten.

Ändringar i `worker.js`/`wrangler.toml` deployas med `npx wrangler deploy` —
Workern ingår inte i GitHub Actions-deployen.

## Konfiguration (`wrangler.toml`)

- `ALLOWED_ORIGINS` — CORS-whitelist, enbart produktionsdomänerna.
- `PUBLIC_ID_PREFIX = "deals/logos/"` — radering tillåts bara i upload-presetens
  mapp. Byts mappen i Cloudinary-presetet måste prefixet följa med.
- `[[ratelimits]]` — 20 anrop/minut per klient-IP (`RATE_LIMITER`).
- `[env.dev]` — separat worker som tillåter `http://localhost:3000`:
  `npx wrangler deploy --env dev` (eller `wrangler dev --env dev`).

## Säkerhetsinvarianter

1. Firestore-dokumentet `secrets/cloudinary` ska bara innehålla `cloudName`
   och `uploadPreset` (krävs för unsigned upload). `apiKey`/`apiSecret` får
   aldrig ligga där — klienten läser dokumentet.
2. CSP:n (`connect-src`) tillåter den exakta Worker-URL:en. Byts URL:en måste
   både `firebase.json` och `next.config.ts` uppdateras (paritetstestet i
   `e2e/unit/security-headers-parity.spec.ts` fångar om de skiljer sig).

## Felsökning

- `403 not admin` — kontot saknar dokument i `admins`-kollektionen, e-posten
  är inte verifierad, eller ID-token har gått ut (Firestore avvisar den; logga
  ut/in i admin).
- `403 publicId utanför tillåten mapp` — bilden ligger inte under `PUBLIC_ID_PREFIX`.
- `401 missing token` / `401 invalid token` — Authorization-header saknas,
  eller JWT:n går inte att avkoda/saknar e-post.
- `429 too many requests` — rate limit (20/min per IP) nådd.
- `502 cloudinary svarade 401` — fel API-nyckel/secret i Workern (se
  BOM-varningen ovan).
- CORS-fel — kontrollera `ALLOWED_ORIGINS` i `wrangler.toml` och deploya om.
