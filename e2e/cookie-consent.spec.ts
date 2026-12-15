import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { waitForAppReady } from './helpers';

/**
 * Cookie-samtycke: bannern (CookieConsent) och toggeln på /privacy
 * (CookieSettings), som synkas via CONSENT_EVENT.
 * Nollställer playwright.config.ts förbesvarade samtycke — ny besökare.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const KEY = 'tkl-cookie-consent';
const banner = (page: Page) => page.getByRole('dialog', { name: /cookies/i });
const consent = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);

test('ny besökare ser bannern; Neka sparas och bannern kommer inte tillbaka', async ({ page }) => {
  await page.goto('/');
  await waitForAppReady(page, 0);
  await expect(banner(page)).toBeVisible();

  await banner(page).getByRole('button', { name: /^(Neka|Decline)$/ }).click();
  await expect(banner(page)).toBeHidden();
  expect(await consent(page)).toBe('declined');

  await page.reload();
  await waitForAppReady(page);
  await expect(banner(page)).toHaveCount(0);
});

test('Acceptera sparas och syns som påslagen toggle på /privacy', async ({ page }) => {
  await page.goto('/');
  await banner(page).getByRole('button', { name: /^(Acceptera|Accept)$/ }).click();
  await expect(banner(page)).toBeHidden();
  expect(await consent(page)).toBe('accepted');

  await page.goto('/privacy');
  await expect(page.getByRole('button', { name: /Analys-cookies|Analytics cookies/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('/privacy: bannern och toggeln synkas åt båda håll', async ({ page }) => {
  await page.goto('/privacy');
  const toggle = page.getByRole('button', { name: /Analys-cookies|Analytics cookies/ });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(banner(page)).toBeVisible();

  // Banner → toggle
  await banner(page).getByRole('button', { name: /^(Acceptera|Accept)$/ }).click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');

  // Toggle → återkallat samtycke
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(await consent(page)).toBe('declined');
});

test('toggeln döljer bannern när valet görs där', async ({ page }) => {
  await page.goto('/privacy');
  await expect(banner(page)).toBeVisible();
  await page.getByRole('button', { name: /Analys-cookies|Analytics cookies/ }).click();
  await expect(banner(page)).toBeHidden();
  expect(await consent(page)).toBe('accepted');
});

const POSTHOG_HOSTS = /posthog\.com|tkl-nx\.tklnexus\.workers\.dev/;

test('ingen analysdata skickas och inga ph_-cookies sätts före samtycke', async ({ page, context }) => {
  // Utan nyckel initieras PostHog aldrig och testet blir trivialt grönt (CI sätter en dummy)
  test.skip(!process.env.NEXT_PUBLIC_POSTHOG_KEY, 'NEXT_PUBLIC_POSTHOG_KEY saknas — PostHog laddas inte');
  // Skicka aldrig något till riktiga PostHog från tester
  // Både direkt-hosten och proxyn (workers/nx-proxy) — beroende på NEXT_PUBLIC_POSTHOG_HOST i bygget
  await page.route(POSTHOG_HOSTS, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  // PostHog släpper events från automatiserade webbläsare (navigator.webdriver,
  // HeadlessChrome i userAgentData) — utan detta kan den positiva kontrollen aldrig gå igenom
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
  });
  const captures: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    // PostHogs ingest-endpoints (events, batch, session recording)
    if (POSTHOG_HOSTS.test(url.hostname) && /^\/(e|batch|s|i\/v0\/e)\b/.test(url.pathname)) {
      captures.push(req.url());
    }
  });

  await page.goto('/');
  await waitForAppReady(page, 4000);
  await expect(banner(page)).toBeVisible();

  expect(captures, 'inga events före samtycke').toEqual([]);
  const phCookies = (await context.cookies()).filter((c) => c.name.startsWith('ph_'));
  expect(phCookies).toEqual([]);

  // Positiv kontroll: efter Acceptera skickas data — bevisar att PostHog faktiskt var laddat
  await banner(page).getByRole('button', { name: /^(Acceptera|Accept)$/ }).click();
  await expect.poll(() => captures.length, { timeout: 15_000 }).toBeGreaterThan(0);
});

test('bannern visas inte på /admin', async ({ page }) => {
  await page.goto('/admin');
  await page.waitForTimeout(2000);
  await expect(banner(page)).toHaveCount(0);
});

test('axe: bannern har inga critical/serious-violations', async ({ page }) => {
  await page.goto('/');
  await waitForAppReady(page, 3000);
  await expect(banner(page)).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(blocking, blocking.map((v) => `${v.id}: ${v.help}`).join('\n')).toEqual([]);
});
