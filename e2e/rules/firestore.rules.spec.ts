import { readFileSync } from 'node:fs';
import { test } from '@playwright/test';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, deleteDoc, collection, query, where, getDocs,
} from 'firebase/firestore';

/**
 * firestore.rules är den enda serverside-gränsen på Spark: publik läsning
 * styrs av published == true och all skrivning av admins-kollektionen.
 * Körs mot emulatorn (npm run test:rules) — ingen trafik till riktiga Firebase.
 */

const ADMIN = 'admin@teknologkaren.se';
const USER = 'student@ltu.se';

let env: RulesTestEnvironment;

test.beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tkl-nexus',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

test.afterAll(async () => {
  await env?.cleanup();
});

test.beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins', ADMIN), { email: ADMIN });
    for (const col of ['events', 'career', 'deals', 'products']) {
      await setDoc(doc(db, col, 'pub'), { published: true, title: 'Publik' });
      await setDoc(doc(db, col, 'draft'), { published: false, title: 'Utkast' });
    }
    await setDoc(doc(db, 'settings', 'eventTypes', 'items', 'pub'), { published: true });
    await setDoc(doc(db, 'settings', 'eventTypes', 'items', 'draft'), { published: false });
    await setDoc(doc(db, 'settings', 'links'), { teknologkaren: 'https://teknologkaren.se' });
    await setDoc(doc(db, 'secrets', 'cloudinary'), { apiKey: 'x' });
  });
});

const anon = () => env.unauthenticatedContext().firestore();
const user = (email = USER, verified = true) =>
  env.authenticatedContext(email, { email, email_verified: verified }).firestore();
const admin = () => user(ADMIN);

const validEvent = { published: true, date: '2030-01-01T10:00:00.000Z', endDate: '2030-01-01T12:00:00.000Z', title: 'X' };

test.describe('Publik läsning', () => {
  for (const col of ['events', 'career', 'deals', 'products']) {
    test(`${col}: publicerat läsbart, utkast nekas`, async () => {
      await assertSucceeds(getDoc(doc(anon(), col, 'pub')));
      await assertFails(getDoc(doc(anon(), col, 'draft')));
      // Klientens query måste filtrera på published — annars nekas hela listningen
      await assertSucceeds(getDocs(query(collection(anon(), col), where('published', '==', true))));
      await assertFails(getDocs(collection(anon(), col)));
    });
  }

  test('eventTypes: utkast nekas publikt', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'settings', 'eventTypes', 'items', 'pub')));
    await assertFails(getDoc(doc(anon(), 'settings', 'eventTypes', 'items', 'draft')));
  });

  test('settings är publikt läsbara, secrets är det inte', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'settings', 'links')));
    await assertFails(getDoc(doc(anon(), 'secrets', 'cloudinary')));
    await assertFails(getDoc(doc(user(), 'secrets', 'cloudinary')));
    await assertSucceeds(getDoc(doc(admin(), 'secrets', 'cloudinary')));
  });

  test('admin läser utkast', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'events', 'draft')));
  });
});

test.describe('Skrivning', () => {
  test('anonym, inloggad icke-admin och overifierad admin-e-post nekas', async () => {
    await assertFails(setDoc(doc(anon(), 'events', 'new'), validEvent));
    await assertFails(setDoc(doc(user(), 'events', 'new'), validEvent));
    // Inbjudan finns men kontot är inte verifierat — självregistrering får inte ge admin
    await assertFails(setDoc(doc(user(ADMIN, false), 'events', 'new'), validEvent));
  });

  test('admin skriver giltigt event; fel typer nekas', async () => {
    await assertSucceeds(setDoc(doc(admin(), 'events', 'new'), validEvent));
    await assertFails(setDoc(doc(admin(), 'events', 'bad1'), { ...validEvent, published: 'true' }));
    await assertFails(setDoc(doc(admin(), 'events', 'bad2'), { ...validEvent, endDate: 123 }));
  });

  test('href-fält får inte vara javascript:-URL:er', async () => {
    const career = { published: true, deadline: '2030-01-01', title: 'X' };
    await assertSucceeds(setDoc(doc(admin(), 'career', 'ok'), { ...career, applyUrl: 'https://ex.se' }));
    // Zod accepterar versaler i schemat (/i) — reglerna måste också göra det
    await assertSucceeds(setDoc(doc(admin(), 'career', 'ok2'), { ...career, applyUrl: 'HTTPS://ex.se' }));
    await assertFails(setDoc(doc(admin(), 'career', 'xss3'), { ...career, applyUrl: 'JavaScript:alert(1)' }));
    await assertFails(setDoc(doc(admin(), 'career', 'xss'), { ...career, applyUrl: 'javascript:alert(1)' }));
    await assertFails(setDoc(doc(admin(), 'deals', 'xss'), { published: true, link: 'javascript:alert(1)' }));
    await assertFails(setDoc(doc(admin(), 'deals', 'xss2'), { published: true, logoUrl: 'javascript:alert(1)' }));
  });

  test('settings/links: schema för href och max 4 sektionslänkar', async () => {
    const link = { label: 'L', href: 'https://ex.se' };
    await assertSucceeds(setDoc(doc(admin(), 'settings', 'links'), { sectionLinks: [link, link] }));
    await assertFails(setDoc(doc(admin(), 'settings', 'links'), { teknologkaren: 'javascript:alert(1)' }));
    await assertFails(setDoc(doc(admin(), 'settings', 'links'), { sectionLinks: [link, { ...link, href: 'javascript:x' }] }));
    await assertFails(setDoc(doc(admin(), 'settings', 'links'), { sectionLinks: [link, link, link, link, link] }));
    await assertFails(setDoc(doc(user(), 'settings', 'links'), { teknologkaren: 'https://ex.se' }));
  });

  test('okänd kollektion nekas även för admin (ingen catch-all)', async () => {
    await assertFails(setDoc(doc(admin(), 'okand', 'x'), { a: 1 }));
    await assertFails(getDoc(doc(admin(), 'okand', 'x')));
  });
});

test.describe('admins-kollektionen', () => {
  test('verifierad användare läser bara sitt eget dokument', async () => {
    await assertSucceeds(getDoc(doc(user(ADMIN), 'admins', ADMIN)));
    await assertFails(getDoc(doc(user(), 'admins', ADMIN)));
    await assertFails(getDoc(doc(user(ADMIN, false), 'admins', ADMIN)));
  });

  test('icke-admin kan inte göra sig själv till admin', async () => {
    await assertFails(setDoc(doc(user(), 'admins', USER), { email: USER }));
  });

  test('admin kan ta bort andra men inte sig själv', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'admins', USER), { email: USER }));
    await assertFails(deleteDoc(doc(admin(), 'admins', ADMIN)));
    await assertSucceeds(deleteDoc(doc(admin(), 'admins', USER)));
  });
});
