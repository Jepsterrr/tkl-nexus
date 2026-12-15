import { defineConfig } from '@playwright/test';

/**
 * Firestore-regeltester mot den LOKALA emulatorn — rör aldrig riktiga projektet.
 * Projekt-id:t `demo-*` är offline-only: Firebase vägrar koppla det till molnet.
 *
 * Kör:  npm run test:rules   (startar emulatorn via firebase emulators:exec)
 */
export default defineConfig({
  testDir: './e2e/rules',
  // Delad emulatordatabas som töms före varje test — kör seriellt
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
});
