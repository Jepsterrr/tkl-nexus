import { doc, getDocFromServer, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { withFetchTimeout } from '@/lib/fetch-timeout';

/**
 * Cache-invalidering för publika läsningar (sparar Firestore-reads på Spark).
 * Admin-skrivningar bumpar en tidsstämpel per CacheKey i settings/cacheVersion;
 * klienten jämför den mot localStorage och läser från IndexedDB-cachen
 * (firebase.ts) när inget ändrats. Används via getDocsWithCacheStrategy
 * (firestore-helpers.ts) och getSettingsDoc (settings.ts). eventTypes och
 * timeline delar nyckeln 'settings'.
 */

export type CacheKey = 'events' | 'career' | 'deals' | 'products' | 'settings';

const TTL_MS = 60_000;

let versionsPromise: Promise<Record<string, number> | null> | null = null;
let fetchedAt = 0;

/**
 * Läser settings/cacheVersion från servern, memoiserat i 60 s.
 * Alla nycklar bor i samma dokument — en sidvisning som hämtar events,
 * deals och settings kostar därmed EN versions-read istället för tre.
 */
function getServerVersions(): Promise<Record<string, number> | null> {
  const now = Date.now();
  if (versionsPromise && now - fetchedAt <= TTL_MS) return versionsPromise;

  fetchedAt = now;
  versionsPromise = withFetchTimeout(
    getDocFromServer(doc(db, 'settings', 'cacheVersion'))
  )
    .then((snap) => {
      if (!snap.exists()) return null;
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(snap.data())) {
        if (v && typeof (v as { toMillis?: unknown }).toMillis === 'function') {
          out[k] = (v as { toMillis(): number }).toMillis();
        }
      }
      return out;
    })
    .catch((e) => {
      // Misslyckad hämtning ska inte memoiseras i 60 s
      versionsPromise = null;
      throw e;
    });

  return versionsPromise;
}

// Färskhet lagras per query/dokument (scope): flera queries delar samma
// serverversion, men en lyckad hämtning av en får inte göra en annan "färsk".
const localKey = (key: CacheKey, scope?: string) =>
  scope ? `cacheVersion_${key}_${scope}` : `cacheVersion_${key}`;

/**
 * Jämför serverversionen mot localStorage.
 * Returnerar 'cache' om lokal data är färsk, 'server' annars.
 * Faller alltid tillbaka till 'server' vid nätverks- eller localStorage-fel.
 */
export async function getDataSource(key: CacheKey, scope?: string): Promise<'cache' | 'server'> {
  try {
    const versions = await getServerVersions();
    const serverVersion = versions?.[key];
    if (!serverVersion) return 'server';

    let localVersion: number | null = null;
    try {
      const raw = localStorage.getItem(localKey(key, scope));
      localVersion = raw ? Number(raw) : null;
    } catch {
      return 'server';
    }

    // Första besöket (ingen lokal version) eller äldre lokal version:
    // hämta från server. Den lokala versionen bumpas INTE här utan i
    // markCacheFresh() — först när serverhämtningen faktiskt lyckats.
    // Annars markeras cachen som färsk trots att datan aldrig kom fram.
    if (localVersion === null || serverVersion > localVersion) {
      return 'server';
    }

    return 'cache';
  } catch {
    return 'server';
  }
}

/**
 * Markerar lokal cache som färsk för `key`. Anropas efter en LYCKAD
 * serverhämtning — nästa sidvisning kan då gå mot IndexedDB-cachen.
 * Återanvänder den memoiserade versionsläsningen (ingen extra read).
 */
export async function markCacheFresh(key: CacheKey, scope?: string): Promise<void> {
  try {
    const versions = await getServerVersions();
    const serverVersion = versions?.[key];
    if (!serverVersion) return;
    localStorage.setItem(localKey(key, scope), String(serverVersion));
  } catch {
    // Kunde inte läsa version eller skriva localStorage — nästa besök
    // går mot servern igen, vilket är det säkra utfallet.
  }
}

/**
 * Bumpar rätt fält i settings/cacheVersion med serverTimestamp().
 * Anropas fire-and-forget i admin write-funktioner.
 * setDoc med merge: true skapar dokumentet om det saknas.
 */
export async function bumpCacheVersion(key: CacheKey): Promise<void> {
  await setDoc(
    doc(db, 'settings', 'cacheVersion'),
    { [key]: serverTimestamp() },
    { merge: true }
  );
  // Nästa läsning i samma session ska se den nya versionen direkt
  versionsPromise = null;
}
