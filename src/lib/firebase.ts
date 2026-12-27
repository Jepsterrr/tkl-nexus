import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

// getApps()-kollen: modulen kan utvärderas flera gånger (HMR) — återanvänd appen.
// OBS: Auth initieras i firebase-auth.ts (enbart admin-vägar) — importera
// den ALDRIG härifrån till publika sidor. Storage används inte (Cloudinary).
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Persistent IndexedDB-cache (delad mellan flikar) — förutsättningen för
// cacheVersion-strategin i services/cacheVersion.ts. initializeFirestore kastar
// om Firestore redan initierats (HMR); då används befintlig instans.
let db: Firestore;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch {
  db = getFirestore(app);
}

// Lokal emulator: importera connectFirestoreEmulator från firebase/firestore
// och kommentera in raden nedan (körs enbart i development).
// if (process.env.NODE_ENV === "development") connectFirestoreEmulator(db, "127.0.0.1", 8080);

export { app, db };
