# TKL NEXUS

**Teknologkårens arbetsmarknadsportal** — kopplar samman studenter vid Luleå tekniska universitet med företag via exjobb, events, kårförmåner och direktkontakt.

Produktion: **[tklnexus.se](https://tklnexus.se)**

> Det här dokumentet är skrivet som en överlämning till nästa webmästare. Läs det uppifrån och ner en gång — särskilt [Spark-begränsningarna](#firebase-spark--absoluta-begränsningar), de förklarar varför koden ser ut som den gör.

---

## Innehåll

- [Snabbstart](#snabbstart)
- [Kommandon](#kommandon)
- [Miljövariabler](#miljövariabler)
- [Tech stack](#tech-stack)
- [Arkitektur](#arkitektur)
- [Firebase Spark — absoluta begränsningar](#firebase-spark--absoluta-begränsningar)
- [Firestore — datamodell och säkerhet](#firestore--datamodell-och-säkerhet)
- [Adminpanelen](#adminpanelen)
- [Bilduppladdning (Cloudinary + Cloudflare Worker)](#bilduppladdning-cloudinary--cloudflare-worker)
- [Deploy](#deploy)
- [Tester och CI](#tester-och-ci)
- [Design, teman och i18n](#design-teman-och-i18n)
- [SEO](#seo)
- [Analytics och GDPR](#analytics-och-gdpr)
- [Feature-flaggor](#feature-flaggor)
- [Konton och tjänster du behöver åtkomst till](#konton-och-tjänster-du-behöver-åtkomst-till)
- [Kända fällor](#kända-fällor)
- [Licens och ägande](#licens-och-ägande)

---

## Snabbstart

Förkunskaper: Node.js 24 (samma som CI), npm, ett Firebase-konto med åtkomst till projektet `tkl-nexus`. Java 25 behövs bara för regeltesterna (`npm run test:rules`). Firebase CLI finns som devDependency — kör den med `npx firebase-tools`.

> **Firebase CLI + `firebase.json`:** eftersom `hosting.source` är `"."` (Web Frameworks) vägrar CLI:t läsa `firebase.json` utan experimentet `webframeworks` — även för emulatorer, regeltester och `--only firestore`. Kör en gång per maskin: `npx firebase-tools experiments:enable webframeworks` (eller sätt env `FIREBASE_CLI_EXPERIMENTS=webframeworks`).

```bash
git clone https://github.com/Jepsterrr/tkl-nexus.git
cd tkl-nexus
npm install
```

Skapa `.env.local` i projektroten — se [Miljövariabler](#miljövariabler). Starta:

```bash
npm run dev   # http://localhost:3000
```

Sajten hämtar all data direkt från live-Firestore — det finns ingen lokal databas att seeda. Vill du jobba isolerat mot Firestore: importera `connectFirestoreEmulator` från `firebase/firestore` och kommentera in raden i `src/lib/firebase.ts`, kör sedan `npx firebase-tools emulators:start --only firestore` (port 8080, kräver experimentet ovan). Emulatorn startar **tom** — sajten visar inget innehåll förrän du lagt in data. Auth är **inte** kopplad till emulatorn (det finns ingen `connectAuthEmulator` i `src/lib/firebase-auth.ts`), så admininloggning går fortfarande mot riktiga Firebase Auth; auth-emulatorn på 9099 i `firebase.json` används inte av koden.

## Kommandon

| Kommando               | Gör                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| `npm run dev`          | Dev-server på http://localhost:3000                                                       |
| `npm run build`        | Produktionsbygge — ska alltid gå igenom med 0 TS-fel och utan dynamiska routes (`ƒ`)      |
| `npm run start`        | Kör produktionsbygget lokalt                                                              |
| `npm run lint`         | ESLint (`workers/**` ignoreras)                                                           |
| `npm run test:e2e`     | Playwright: enhetstester + E2E (kräver `npm run build` först)                             |
| `npm run test:e2e:ui`  | Playwright i interaktivt UI-läge                                                          |
| `npm run test:rules`   | Firestore-regeltester mot lokal emulator (kräver Java 25 + `webframeworks`-experimentet, se [Snabbstart](#snabbstart); demo-projekt, ingen trafik till Firebase) |
| `npm run seo:generate` | Genererar JSON-LD + `llms.txt` från live-Firestore (kräver att `.env.local` finns, annars avbryter Node), se [SEO](#seo) |

## Miljövariabler

Lägg i `.env.local` (gitignorerad — följer **inte** med repot, måste överlämnas separat eller återskapas). Samma värden ligger som GitHub-secrets för CI/deploy. `NEXT_PUBLIC_*` bakas in i JS-bundlen vid bygget och är alltså publika; de hålls som secrets av hygienskäl.

| Variabel                                   | Krävs | Används till                                                                                   |
| ------------------------------------------ | ----- | ---------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` m.fl. (6 st: `API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`) | Ja | Firebase-webconfig. Finns i Firebase Console → Project settings → General → Your apps |
| `NEXT_PUBLIC_CLOUDINARY_DELETE_URL`        | Admin | URL till Workern `tkl-cloudinary-delete` (bildradering), se `workers/cloudinary-delete/README.md` |
| `NEXT_PUBLIC_POSTHOG_KEY`                  | Nej   | PostHog-projektnyckel. Utan den initieras PostHog aldrig                                       |
| `NEXT_PUBLIC_POSTHOG_HOST`                 | Nej   | PostHogs api-host — i produktion proxyn `https://tkl-nx.tklnexus.workers.dev`. Standard `https://eu.i.posthog.com` |
| `NEXT_PUBLIC_POSTHOG_DASHBOARD_URL`        | Nej   | Embed-URL till delad PostHog-dashboard som visas på `/admin/analytics`                         |

Endast i GitHub: `FIREBASE_SERVICE_ACCOUNT` (JSON-nyckel för deploy, se [Deploy](#deploy)).

GitHub-secrets per workflow: **E2E** behöver de 6 Firebase-variablerna + `NEXT_PUBLIC_CLOUDINARY_DELETE_URL` (PostHog får en dummynyckel). **Deploy** och **SEO Refresh** behöver dessutom de tre `NEXT_PUBLIC_POSTHOG_*` och `FIREBASE_SERVICE_ACCOUNT`.

Endast i Cloudflare: Workerns secrets `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` och `CLOUDINARY_API_SECRET` (sätts med `wrangler secret put`, se `workers/cloudinary-delete/README.md`). De finns varken i `.env.local` eller GitHub.

## Tech stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript 6**
- **Firebase** Firestore + Auth — på **Spark-planen** (gratis, inga Cloud Functions — se begränsningarna nedan). Firestore-databasen `(default)` ligger i `europe-north2`.
- **Tailwind CSS v4** — ingen `tailwind.config.ts`; all temakonfiguration via `@theme`-direktivet i `src/app/globals.css`
- **Framer Motion** — animationer
- **Zod v4** — runtime-validering av all Firestore-data
- **lucide-react** (v1) — ikoner. Varumärkesikoner (Instagram/LinkedIn) togs bort i v1 och ligger som egna kopior i `src/components/ui/BrandIcons.tsx`
- **@dnd-kit** — drag-och-släpp-sortering i adminpanelen
- **posthog-js** — produktanalys (se [Analytics och GDPR](#analytics-och-gdpr))
- **Playwright** + **@axe-core/playwright** + **@firebase/rules-unit-testing** — tester
- **Cloudflare Workers** — två små Workers i `workers/` (bildradering och PostHog-proxy)

## Arkitektur

### Mappstruktur

```
src/
├── app/           # Rutter — page.tsx + *Content.tsx per sida (se tvåfilsmönstret)
├── components/    # ui/ (kort, drawers, hero, kalender), layout/ (Navbar, Footer, GlobalBanner), providers/, admin/, motion/
└── lib/           # firebase.ts, firebase-auth.ts, i18n.ts, types.ts, features.ts, analytics.ts,
                   # schemas/ (Zod), services/ (Firestore), hooks/, generated/ (SEO-data från skript)
e2e/               # Playwright: E2E-specar, unit/ (rena Node-tester), rules/ (Firestore-regler), helpers.ts
scripts/           # generate-seo-data.mjs, stamp-sitemap.mjs (körs i CI)
workers/           # Cloudflare Workers: cloudinary-delete/, nx-proxy/
public/            # Statiska filer: sitemap.xml, robots.txt, llms.txt, seo-hash.txt, og-image, Logo/, images/heroes/
firestore.rules    # Firestore säkerhetsregler
firestore.indexes.json
firebase.json      # Hosting-konfig, produktionens security headers, emulatorer
```

### Tvåfilsmönstret

Varje sida består av två filer:

1. `page.tsx` — Server Component. Exporterar `metadata` (SEO, canonical) och renderar JSON-LD. Ingen interaktivitet.
2. `*Content.tsx` — Client Component (`"use client"`). All UI, state och datahämtning.

### Publika rutter

| Route                 | Content-fil            | Beskrivning                                                                 |
| --------------------- | ---------------------- | --------------------------------------------------------------------------- |
| `/`                   | `HomeContent.tsx`      | Startsida med RootNetwork-navigering                                        |
| `/students`           | `StudentsContent.tsx`  | Student-hub                                                                 |
| `/students/deals`     | `DealsContent.tsx`     | Kårförmåner med klick-för-kopiera rabattkoder. **Dold just nu** (`noindex`), se [Feature-flaggor](#feature-flaggor) |
| `/corporate`          | `CorporateContent.tsx` | Företagslandning med Settings-driven statistik                              |
| `/corporate/post`     | `PostContent.tsx`      | Självbetjäningsformulär — bygger ett mailto, skriver inget till Firestore   |
| `/corporate/services` | `ServicesContent.tsx`  | Produktportfölj (`products`), kategorier activities/services/marketing      |
| `/events`             | `EventsContent.tsx`    | Två flikar: kårens events (Firestore) + Campus (LUDD-API) med veckokalender |
| `/career`             | `CareerContent.tsx`    | Exjobb/jobb/sommarjobb/praktik/trainee med filtrering                       |
| `/about`              | `AboutContent.tsx`     | Om kåren, Firestore-driven tidslinje, kontakt (`/about#kontakt` är gemensamt kontaktmål) |
| `/privacy`            | `PrivacyContent.tsx`   | Integritetspolicy + `CookieSettings` för att ändra samtycke i efterhand     |

Utöver dessa: `/verify` (lösenordsval för inbjudna admins, `noindex`) och `/admin/*` (se [Adminpanelen](#adminpanelen)). 404-sidan är `src/app/not-found.tsx`.

### Dataflöde

```
Firestore  →  src/lib/services/*  →  Content-komponent
              (async queries,         (useEffect + state)
               Timestamp→ISO,
               Zod-parsning)
```

Regler som **alltid** gäller:

- All datahämtning sker **på klienten** via Firestore SDK — aldrig API Routes eller Server Actions (se Spark-begränsningarna).
- Publika queries filtrerar alltid på `published == true` — reglerna nekar annars hela queryn.
- Nya Firestore-fält definieras alltid som `.optional()` i Zod-schemat — bakåtkompatibilitet med gamla dokument.
- TypeScript-typer härleds **alltid** via `z.infer<>` — aldrig manuellt definierade vid sidan om schemat.
- Publika Content-komponenter importerar service-lagret **dynamiskt** (`await import('@/lib/services/...')` i effekter) — statisk import drar in hela Firestore-SDK:t (~145 kB gzip) i root-bundlen och förstör LCP. Admin-komponenter får importera statiskt.
- Firebase Auth ligger separat i `src/lib/firebase-auth.ts` och får **endast** importeras av admin-kod. Publika sidor drar annars in ~40 kB extra och SDK:t försöker ladda `apis.google.com`, som CSP:n blockerar. `src/lib/firebase.ts` exporterar bara `app` + `db`.
- Nya service-filer bygger på hjälparna i `src/lib/services/firestore-helpers.ts` — duplicera inte mönstret.
- Alla Firestore-läsningar har 6 s timeout via `withFetchTimeout` (`src/lib/fetch-timeout.ts`) och visar sedan ett feltillstånd med "Försök igen".
- "Idag" (vad som räknas som pågående/utgånget) räknas från midnatt **Europe/Stockholm** oavsett besökarens tidszon (`startOfTodayStockholmIso`).

**Cache:** Firestore körs med `persistentLocalCache` (IndexedDB, multi-tab). Admin-skrivningar bumpar en tidsstämpel per område i `settings/cacheVersion` (`events`, `career`, `deals`, `products`, `settings`) via `bumpCacheVersion()`. Klienten läser från lokal cache så länge versionen den sett är aktuell; versionsdokumentet memoiseras i 60 s (`src/lib/services/cacheVersion.ts`). Sedd version sparas per query/dokument i `localStorage` (`cacheVersion_<key>_<scope>`) och markeras först efter en lyckad serverhämtning (`markCacheFresh`). Tidslinjen och eventtyperna delar nyckeln `settings`.

### Providers (root-layouten)

`LanguageProvider` → `SettingsProvider` → `ThemeProvider` → `NavbarStateProvider` → `ScrollProvider` → sidinnehåll. `GlobalBanner`, `Navbar`, scroll-containern (main + Footer) och `CookieConsent` renderas där.

- **`SettingsProvider`** läser `settings/{stats,contact,about,services,links,banner,hero-images}` en gång per sidladdning (dynamisk import, 15 s total timeout). Vid fel blir värdet `null` och komponenterna faller tillbaka på i18n-texter. Läs via `useSettings()`.
- **`NavbarStateProvider`** döljer navbaren medan drawers/bottom-sheets är öppna (`useHideNavbarWhileOpen`).
- **`ScrollProvider`** sätter `MotionConfig reducedMotion="user"` för hela appen.
- Navbar, Footer, GlobalBanner och CookieConsent visas inte på `/admin/*`, som har egen layout.

**Obs — inner-scroll:** `body` scrollar aldrig (`overflow: hidden`, `height: 100svh`). All scroll sker i `div.scroll-container` (`ScrollContainer.tsx`). Scroll-logik och Framer Motion `useScroll` måste därför använda `useScrollContainer()`. `ScrollContainer` fångar klick på `#hash`-länkar själv och `ScrollResetter` nollställer scrollen vid route-byte.

### Drawers och URL-synk

Detaljvyerna (`CareerDrawer`, `EventDrawer`, `DealDrawer`) synkas mot `?id=<docId>` via `useDrawerUrl` (pushState) så att direktlänkar och Bakåt fungerar. LUDD-event får id-prefixet `ludd-`. Filtren på `/career` synkas till `?type=`, `?org=`, `?company=`, `?location=`, `?q=` med `replaceState` (ingen ny historikpost; `q` debouncas 250 ms).

## Firebase Spark — absoluta begränsningar

Sajten hostas på Firebase Hostings gratisplan, som **saknar Node.js-server i produktion**. Bryts någon av dessa regler kraschar deployen eller så genereras en Cloud Function som kostar pengar:

1. **Inga Route Handlers** (`src/app/api/...`), inga Server Actions, ingen `getServerSideProps`.
2. **Använd aldrig `next/image`** — Image Optimization triggar en Cloud Function. Använd alltid vanlig `<img>` (Cloudinary-bilder optimeras i stället via URL-transformationer, se `src/lib/cloudinary-url.ts`).
3. **Inga dynamiska `[id]`-segment** — de kräver server-runtime. Edit-sidor använder `/admin/<typ>/edit?id=<docId>` och läser id:t med `useSearchParams` inuti `<Suspense>`. CI failar bygget om build-loggen innehåller en dynamisk route (`ƒ`).
4. **Ingen `output: 'export'`** i `next.config.ts` — det bryter Framer Motion-animationerna.
5. **Security headers finns på TVÅ ställen**: `next.config.ts` (gäller bara `next dev`/`next start`) och `firebase.json` (**enda** som gäller i produktion). Ändrar du CSP eller headers — uppdatera **båda**. Testet `e2e/unit/security-headers-parity.spec.ts` failar om de skiljer sig. Enda medvetna skillnaden: under `next dev` läggs `'unsafe-eval'` till i `script-src` (krävs av dev-läget); paritetstestet jämför produktionsvarianten.

## Firestore — datamodell och säkerhet

| Kollektion / dokument       | Innehåll                                                  | Läsning                    | Skrivning |
| --------------------------- | --------------------------------------------------------- | -------------------------- | --------- |
| `events`                    | Kårens events                                             | Publik (`published==true`) | Admin     |
| `career`                    | Karriärannonser (exjobb, jobb, sommarjobb, praktik, trainee) | Publik (`published==true`) | Admin  |
| `deals`                     | Kårförmåner                                               | Publik (`published==true`) | Admin     |
| `products`                  | Produktportfölj (`/corporate/services`), sorteras på `order` | Publik (`published==true`) | Admin  |
| `settings/{docId}`          | `stats`, `contact`, `about`, `services`, `links`, `banner`, `hero-images`, `cacheVersion` | Publik | Admin |
| `settings/timeline/items`   | Tidslinjeposter (`/about`)                                | Publik                     | Admin     |
| `settings/eventTypes/items` | Eventtyper (styr formuläret på `/corporate/post`)         | Publik (`published==true`) | Admin     |
| `admins/{email}`            | E-post i **gemener** som dokument-id — existens = adminbehörighet | Egen post / admin  | Admin (kan inte radera sig själv) |
| `secrets/cloudinary`        | `cloudName`, `uploadPreset` (inga API-hemligheter)        | Admin                      | Admin     |

- Reglerna (`firestore.rules`) har **ingen catch-all** — allt som inte matchas nekas. **En ny kollektion måste få en explicit regel**, annars kan varken besökare eller admins läsa den.
- `isAdmin()` kräver `email_verified == true` **och** ett dokument i `admins/{email}`.
- Reglerna validerar även skrivningar: `published` måste vara bool, `events.date`/`endDate` och `career.deadline` måste vara strängar, och href-fält (`applyUrl`, deals `link`/`logoUrl`, `settings/links`, `settings/contact`) måste vara `http(s)://` eller tomma. `settings/links.sectionLinks` får ha högst 4 poster.
- **Datumfält lagras som ISO-strängar** (events i UTC). Ett Firestore-`Timestamp` i `date`/`endDate`/`deadline` gör att dokumentet tyst försvinner ur range-queries.
- Fältvalideringen täcker bara det som räknas upp ovan. `settings/timeline/items` och `settings/eventTypes/items` har ingen fältvalidering, `products` validerar bara `published` och admin kan skriva valfritt `settings/{docId}`. Zod på klienten är den egentliga kontrollen.
- Index ligger i `firestore.indexes.json`. De publika listorna kräver sammansatta index: `events` (`published` + `endDate >= idag`, sorterat på `endDate`, `date`), `career` (`published` + `deadline >= idag`, sorterat på `deadline`, `createdAt` desc) och `products` (`published`, sorterat på `order`). "Pågående" bygger alltså på `endDate` för events och `deadline` för annonser, och ett dokument som **saknar** ett sorteringsfält (t.ex. `createdAt`) faller tyst ur queryn. Regler och index deployas **manuellt** (se [Deploy](#deploy)).

Schemas ligger i `src/lib/schemas/`, service-lagret i `src/lib/services/`.

## Adminpanelen

`/admin/*` — lösenordsskyddad CRUD för allt innehåll. Skyddas av `AuthGuard` (Firebase Auth **+** dokument i `admins`); saknas dokumentet loggas användaren ut direkt. Admin-sidorna har `noindex`.

| Route                        | Innehåll                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `/admin/dashboard`           | Antal poster per kollektion + de senaste (`/admin` redirectar hit)              |
| `/admin/events`, `/career`, `/deals`, `/products` | Listor, `new` och `edit?id=`. Listorna hämtar om när fönstret får fokus |
| `/admin/settings/*`          | `stats`, `about`, `banner`, `contact`, `links`, `media` (hero-bilder + campusfoto), `services`, `timeline`, `event-types` (`/admin/settings` redirectar till `stats`) |
| `/admin/admins`              | Bjud in/ta bort admins, skicka lösenordsåterställning                           |
| `/admin/analytics`           | Inbäddad PostHog-dashboard (kräver `NEXT_PUBLIC_POSTHOG_DASHBOARD_URL`)         |

Bra att veta:

- Produkter och eventtyper sorteras med drag-och-släpp; ordningen sparas i `order` som `(index+1)*10` (produkter per kategori).
- Settings sparas med `merge`, och **ett tomt fält i ett formulär raderar fältet** i Firestore (`deleteField()`).
- Admin-UI:t erbjuder fem förvalda bannerfärger som klarar AA-kontrast mot vit text. Schemat accepterar valfri hex/oklch, så ändra inte färgen manuellt i Console.
- Publicera/avpublicera-toggeln körs som en Firestore-transaktion (`togglePublishedField`), så samtidiga admins skriver inte över varandra.
- Adminpanelen är medvetet enbart på svenska med hårdkodade strängar (ingen i18n). Sidomenyns läge sparas i `localStorage` (`admin-sidebar-collapsed`).

**Lägga till en ny admin** (t.ex. din efterträdare):

1. Logga in → `/admin/admins` → lägg till e-postadressen. Det skapar `admins/{email}` och skickar en Firebase email-link.
2. Mottagaren klickar länken → hamnar på `/verify` → bekräftar e-post → väljer lösenord (minst 8 tecken) → klar.

## Bilduppladdning (Cloudinary + Cloudflare Worker)

Bilder (deal-logotyper, hero-foton, campusfoto) lagras hos **Cloudinary** — inte Firebase Storage.

- **Uppladdning** sker direkt från admin-klienten (unsigned upload med `cloudName` + `uploadPreset` från `secrets/cloudinary`). Klienten tillåter max 1 MB och PNG/JPG/WebP/SVG. **Alla** bilder, även hero- och campusfoton, går via samma preset, som laddar upp till `asset_folder` `deals/logos`. Den mappen måste matcha `PUBLIC_ID_PREFIX = "deals/logos/"` i Workerns `wrangler.toml`. Byts mappen i presetet nekar Workern raderingen (403).
- **Radering** kräver Cloudinarys API-secret, som aldrig får nå webbläsaren. Därför går delete via Workern **`tkl-cloudinary-delete`** (`workers/cloudinary-delete/`), som verifierar anroparens Firebase ID-token mot `admins`-kollektionen innan den raderar. Den har origin-lista (`tklnexus.se` + `www`; localhost bara i en separat dev-Worker via `[env.dev]`, se [Kända fällor](#kända-fällor)) och rate limit. Worker-URL:en ligger i `NEXT_PUBLIC_CLOUDINARY_DELETE_URL`.
- Gamla bilder raderas först **efter** lyckad Firestore-skrivning — ett fel lämnar hellre en föräldralös bild än en trasig länk.
- URL:er sparas i original; transformationer (`f_auto,q_auto,w_…`) läggs på vid rendering via `optimizeCloudinaryUrl` (`src/lib/cloudinary-url.ts`).

Deploy, secrets och felsökning: `workers/cloudinary-delete/README.md`.

## Deploy

### Hosting — automatiskt via GitHub Actions

Push till `master` → workflowen **E2E** körs → är den grön triggas **Deploy** (`.github/workflows/deploy.yml`, via `workflow_run`), som deployar exakt den testade commiten. Deploy körs bara när E2E-körningen kom från en push i samma repo, aldrig från PR:er eller forkar. Deploy och SEO Refresh delar concurrency-gruppen `deploy-production` (köas, avbryts inte), så två produktionsdeployer körs aldrig samtidigt.

`npm ci` → `generate-seo-data.mjs` → `stamp-sitemap.mjs` → `firebase-tools experiments:enable webframeworks` → `firebase deploy --only hosting --project tkl-nexus --force`

Kräver secreten `FIREBASE_SERVICE_ACCOUNT` (JSON-nyckel för ett service account med rollerna *Firebase Hosting Admin* + *Service Usage Consumer* — instruktion överst i `deploy.yml`) samt alla `NEXT_PUBLIC_*`-secrets.

Hosting använder Firebase Web Frameworks (`hosting.source: "."` i `firebase.json`) — Next.js byggs och paketeras av Firebase CLI.

### Manuell deploy

Firebase CLI bygger Next.js lokalt och bakar in `NEXT_PUBLIC_*` från `.env.local`. Saknas filen får produktionen en tom Firebase-config.

```bash
npm run build                                   # verifiera 0 fel lokalt först
npx firebase-tools experiments:enable webframeworks
npx firebase-tools login
npx firebase-tools deploy --only hosting --project tkl-nexus
```

### Firestore-regler och index — alltid manuellt

Actions deployar **aldrig** regler. Efter ändring i `firestore.rules` eller `firestore.indexes.json` (kör `npm run test:rules` först):

```bash
npx firebase-tools experiments:enable webframeworks   # krävs för att CLI:t ska läsa firebase.json
npx firebase-tools deploy --only firestore --project tkl-nexus
```

### Cloudflare Workers — manuellt

Båda Workers deployas för hand med `npx wrangler deploy` i respektive mapp under `workers/` och ingår inte i GitHub Actions. Se README i varje mapp.

### Domän

`tklnexus.se` pekas via DNS hos **Simply.com** mot Firebase Hosting. (`www.tklnexus.se` saknar i skrivande stund DNS-post — se `ToDo.md` för färdig instruktion.)

## Tester och CI

**Playwright** (`playwright.config.ts`) har tre projekt:

- `unit` — rena Node-tester i `e2e/unit/` (karriärfilter, mailto, veckologik, header-paritet mellan `next.config.ts` och `firebase.json`).
- `desktop` (Desktop Chrome) och `mobile` (Pixel 7) — E2E i `e2e/*.spec.ts`: navigation/404, språk- och tematoggle, drawers (URL-synk, Escape, fokus), karriär-bottom-sheet (mobil), filter och URL-synk, deals, LUDD-mock, ankarlänkar, corporate/post-formuläret, cookie-samtycke, axe-tillgänglighet (gate på critical/serious) och security headers.

```bash
npx playwright install chromium   # en gång — CI installerar också bara Chromium
npm run build && npm run test:e2e
npm run test:rules     # Firestore-regler, e2e/rules/ — egen config playwright.rules.config.ts
```

Viktigt att veta:

- E2E går mot produktionsbygget (`npm run start` på :3000) och mot **live Firestore**. Datadrivna fall skippas när kollektioner är tomma — skippade tester är förväntat, inte fel. Kör `npm run dev` redan på :3000 återanvänds den lokalt (`reuseExistingServer`) och testerna går då mot dev-servern, inte produktionsbygget.
- Misslyckade tester körs om automatiskt (2 gånger i CI, 1 lokalt) eftersom live-Firestore ger enstaka timeouts. Trace sparas vid första omkörningen, och vid fel laddas HTML-rapporten (`playwright-report/`) upp som artifact i CI. En kvarglömd `test.only` failar CI (`forbidOnly`).
- Använd **aldrig** `waitForLoadState('networkidle')` — Firestore long-pollar så nätverket blir aldrig idle. Använd `waitForAppReady()` från `e2e/helpers.ts`.
- LUDD-API:t mockas alltid. Datumberoende tester styrs av env-variabeln `TEST_NOW` (t.ex. `TEST_NOW=2026-10-29`).
- Alla tester utom cookie-samtyckestestet startar med `tkl-cookie-consent=declined` så bannern inte täcker UI:t.
- Regeltesterna kör mot emulatorn med projekt-id `demo-tkl-nexus` (offline, ingen trafik till riktiga Firebase). De körs seriellt (`workers: 1`) eftersom emulatordatabasen är delad och töms före varje test. Firebase CLI kräver `webframeworks`-experimentet (se [Snabbstart](#snabbstart)).

**CI (GitHub Actions):**

| Workflow          | Trigger                                   | Gör                                                                                         |
| ----------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| `e2e.yml`         | PR och push mot `master`                  | Jobb `rules` (regeltester, Java 25) + jobb `e2e` (lint → build → vakt mot `ƒ` → Playwright). Använder dummynyckeln `phc_e2e_dummy` för PostHog |
| `deploy.yml`      | Grön E2E-körning efter push på `master`   | Deployar hosting (se [Deploy](#deploy))                                                      |
| `seo-refresh.yml` | Dagligen 04:00 UTC + manuellt             | Bygger om från senaste E2E-gröna commit och deployar **bara** om publik data ändrats (hash mot live `/seo-hash.txt`) |

**Dependabot** (`.github/dependabot.yml`) öppnar PR:ar varje måndag 06:00 svensk tid. npm: minor/patch samlas i en grupperad PR och majors kommer separat (max 5 öppna PR:ar). GitHub Actions: alla bumpar, även majors, i en enda PR. Majors av `@types/node` och `eslint` ignoreras medvetet (motivering i filen). E2E-workflowen är kvalitetsgrinden.

Kvalitetskrav i övrigt: `npm run build` med noll TypeScript-fel före varje merge, och Zod-validering på all inkommande Firestore-data.

## Design, teman och i18n

- **Två teman:** High-Contrast Light (**standard**) och Cosmic Dark (opt-in — djupa svarta, neonaccenter, glassmorphism). Val sparas i `localStorage` (`tkl-theme`: `light`/`dark`/`system`). Ett blockerande inline-skript i `<head>` sätter `.dark`/`.light` före första paint (därför `'unsafe-inline'` i `script-src`). `light:` och `dark:` är egna Tailwind-varianter i `globals.css`.
- **Accentfärger** per sida (`red, purple, green, blue, orange`) styrs av `ACCENT_COLOR_MAP` i `src/lib/types.ts`.
- **Glasskort** använder alltid CSS-variabler (`var(--glass-bg-subtle)` osv.) — aldrig hårdkodad rgba.
- **Typsnitt:** Unbounded (rubriker) och Hanken Grotesk (brödtext) via `next/font/google`.
- **Mobile-first:** bygg för mobil, skala upp med `sm:`/`md:`/`lg:`. Använd `svh` i stället för `vh` (iOS-reflow).
- **Animationer:** enbart GPU-säkra egenskaper (`transform`, `opacity`, `filter`, `clip-path`), alltid `prefers-reduced-motion`-fallback.
- **Hero-rubriker (LCP):** animeras med CSS-klassen `.hero-reveal` i `globals.css` — **aldrig** Framer Motion. Framer serialiserar `initial` som `opacity:0` i SSR-HTML:en, så rubriken målas först efter hydration (uppmätt LCP-skillnad: 5,5 s → 1,5 s). `.hero-reveal` speglar `RevealItem` i `src/components/motion/StaggerReveal.tsx` — ändra båda samtidigt.
- **Hero-bilder** kan sättas per sida i `/admin/settings/media`; annars används `/images/heroes/<sida>.svg`.
- **i18n:** alla UI-strängar (även felmeddelanden och tomma states) ligger i `src/lib/i18n.ts` (`sv` + `en`, samma nycklar i båda). Komponenter använder `t` från `useLanguage()`. **Inget hårdkodat copy i publika komponenter.** Locale sparas i `localStorage` (`tkl-locale`); servern renderar alltid `sv` och `<html lang>` uppdateras på klienten. Innehåll i Firestore har engelska fält med suffixet `En` (t.ex. `titleEn`), med svenska som fallback. De flesta är valfria, men i `products` är `nameEn`, `descriptionEn`, `highlightsEn` och `priceEn` obligatoriska (saknas de failar Zod-parsningen), och i eventtyper har de default `''`. Adminpanelen är undantagen från i18n.

## SEO

- `metadataBase` är `https://tklnexus.se`. Rotlayouten har Organization- och WebSite-JSON-LD; varje `page.tsx` exporterar canonical-URL och BreadcrumbList.
- **ItemList-JSON-LD för `/career`, `/events` och `/students/deals` genereras vid byggtid** av `scripts/generate-seo-data.mjs` till `src/lib/generated/*-jsonld.json`. Skriptet läser bara publicerad data med de publika nycklarna, utelämnar rabattkoder, skriver publicerade tjänster till `products.json` (startvärde för `/corporate/services`) och skriver även LISTINGS-sektionen i `public/llms.txt` och `public/seo-hash.txt`. Vid Firestore-fel behålls de committade filerna och skriptet avslutar utan fel. Deals tas bara med i `llms.txt` om `DEALS_ENABLED` är `true`.
- Datan hålls färsk av deploy-flödet och den dagliga cronen `seo-refresh.yml`. Cronen kör skriptet med `--check-live` och jämför mot `https://tklnexus.se/seo-hash.txt`. Går live-hashen inte att hämta räknas datan som ändrad och deployen körs. Saknas Firebase-env blir det ingen deploy.
- Lokalt: `npm run seo:generate` (kräver `.env.local`). Det skriver om `src/lib/generated/*.json`, `public/llms.txt` och `public/seo-hash.txt`, vilket ger diffar i git. Committa dem bara medvetet.
- `scripts/stamp-sitemap.mjs` sätter alla `<lastmod>` i `public/sitemap.xml` till deploy-datum — körs i CI, inte lokalt.
- All JSON-LD serialiseras via `toJsonLd()` (`src/lib/json-ld.ts`), som escapar `<`.
- `public/sitemap.xml`, `public/robots.txt` och resten av `public/llms.txt` uppdateras **manuellt**.

Checklista vid ny publik rutt: canonical + `openGraph.url` i `page.tsx`, BreadcrumbList JSON-LD, ny `<url>`-post i `sitemap.xml`, ny rad i `llms.txt`.

## Analytics och GDPR

PostHog (EU) är **påslaget** (`ANALYTICS_ENABLED = true` i `src/lib/analytics.ts`). Flaggan styr init i `instrumentation-client.ts`, cookie-bannern och alla `capture()`-anrop; `false` gör allt till no-ops. Init kräver dessutom `NEXT_PUBLIC_POSTHOG_KEY` — utan nyckel initieras PostHog inte.

- Trafiken går via en reverse proxy, Workern **`tkl-nx`** (`workers/nx-proxy/`), så adblockers inte blockerar på domännamn: `NEXT_PUBLIC_POSTHOG_HOST=https://tkl-nx.tklnexus.workers.dev`. Proxyn tar bort sajtens cookies. Workers.dev-domän används eftersom DNS ligger hos Simply.com. Se `workers/nx-proxy/README.md`.
- Samtycke krävs innan något lagras: opt-out som standard och `persistence: memory` tills besökaren accepterar cookie-bannern. Valet sparas i `localStorage` (`tkl-cookie-consent`) och kan ändras på `/privacy`. Session recording och heatmaps är avstängda.
- Formulär med personuppgifter markeras med klassen `ph-no-capture`.
- All tracking går via `capture()` i `src/lib/analytics.ts` — aldrig `posthog.capture` direkt, och aldrig statisk import av `posthog-js` utanför den filen.

## Feature-flaggor

`src/lib/features.ts`:

- **`DEALS_ENABLED = false`** — NEXUS Deals är dolt tillsvidare. Koden finns kvar; flaggan döljer länkar (Navbar, startsidan, `/students`, Deal-fliken på `/corporate/post`) och sätter `noindex` på `/students/deals`. **Vid återaktivering måste `public/sitemap.xml` och `public/llms.txt` uppdateras manuellt.**

`ANALYTICS_ENABLED` i `src/lib/analytics.ts` fungerar på samma sätt för PostHog.

## Konton och tjänster du behöver åtkomst till

| Tjänst                  | Används till                                       | Var                                       |
| ----------------------- | -------------------------------------------------- | ----------------------------------------- |
| **Firebase Console**    | Firestore, Auth, Hosting, service account för deploy | console.firebase.google.com → `tkl-nexus` |
| **GitHub**              | Källkod, CI (Actions), secrets, Dependabot         | github.com/Jepsterrr/tkl-nexus (bör flyttas till kår-ägd organisation vid överlämning) |
| **Cloudinary**          | Bildlagring                                        | cloudinary.com                            |
| **Cloudflare**          | Workers `tkl-cloudinary-delete` och `tkl-nx`       | dash.cloudflare.com                       |
| **Simply.com**          | DNS för tklnexus.se                                | simply.com                                |
| **PostHog (EU)**        | Produktanalys                                      | eu.posthog.com                            |
| **ao@teknologkaren.se** | Mottagare av företagens formulärinskick (fallback om `settings/contact.email` saknas) | Kårens mailsystem |

## Kända fällor

- **OneDrive + `.next` (Windows):** ligger projektet i en OneDrive-synkad mapp låser OneDrive filer i `.next` och builds kraschar med `EPERM: unlink`. Lösningen är att göra `.next` till en junction mot lokal disk (utanför synken):

  ```powershell
  Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
  New-Item -ItemType Junction -Path .next -Target "$env:LOCALAPPDATA\tkl-nexus-build\.next"
  # Krävs också (modulupplösning från fysiska sökvägen):
  New-Item -ItemType Junction -Path "$env:LOCALAPPDATA\tkl-nexus-build\node_modules" -Target "$PWD\node_modules"
  ```

  Målkatalogen `%LOCALAPPDATA%\tkl-nexus-build\.next` måste finnas innan junctions skapas.
- **CSP-blockningar:** misslyckas en fetch mot en extern domän utan att synas i Network-fliken — kontrollera CSP först. Nya externa domäner måste tillåtas i **både** `next.config.ts` och `firebase.json`. Worker-URL:er anges exakt, aldrig `*.workers.dev`.
- **`settings/cacheVersion`:** ändrar du data manuellt i Firebase Console bumpas inte cacheversionen — publika sidor kan då visa gammal cache tills nästa admin-skrivning i samma område.
- **Datum som `Timestamp`:** skapar du events/annonser manuellt i Firebase Console, lagra `date`/`endDate`/`deadline` som ISO-strängar, annars syns de inte.
- **Nya admins:** lägger du till dem manuellt i Console måste dokument-id:t i `admins` vara e-post i gemener (`/admin/admins` normaliserar det själv).
- **Bildradering från localhost:** produktions-Workern ger CORS-fel från localhost. Deploya dev-Workern (`wrangler deploy --env dev`), peka `NEXT_PUBLIC_CLOUDINARY_DELETE_URL` på dess URL och lägg tillfälligt till URL:en i `connect-src` i `next.config.ts`. Committa inte den ändringen, paritetstestet failar.
- **`wrangler secret put` från PowerShell:** pipea aldrig värden från PowerShell (BOM i värdet ger Cloudinary 401) — se `workers/cloudinary-delete/README.md`.
- **LUDD-API:et** (`events.ludd.ltu.se`) är en extern beroendepunkt för Campus-fliken — sajten hanterar fel/timeout (10 s), men bryts API-kontraktet behöver Zod-schemat/mappningen i `EventsContent.tsx` ses över.
- **Hydration-mismatch:** läs aldrig `localStorage` i en `useState`-initializer — initiera med default och läs i `useEffect`. Sätt heller aldrig Framer Motion `initial` villkorligt (t.ex. på `useReducedMotion`) i SSR-renderade komponenter.
- **Glasskort i light mode:** syns kortet dåligt, lägg `<div className="absolute inset-0 light:bg-white/50 pointer-events-none" aria-hidden="true" />` inuti kortet.
- **Känd brist:** sidomenyn i admin länkar till `/admin/partners`, som inte finns ännu (404).

## Licens och ägande

© Teknologkåren vid Luleå tekniska universitet. Alla rättigheter förbehållna.

Källkoden är publikt läsbar på GitHub i transparens- och överlämningssyfte, men **ingen öppen licens är beviljad** — koden får inte återanvändas, kopieras eller distribueras utan Teknologkårens tillstånd. (Enligt GitHubs användarvillkor får andra användare se och forka publika repos på plattformen, men utan licens ger det ingen rätt att använda koden utanför GitHub.)
