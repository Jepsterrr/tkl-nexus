import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { waitForAppReady } from './helpers';

/**
 * Automatiserad a11y-smoke med axe-core på nyckelsidor, i båda temana.
 * Gate: inga critical/serious-violations (WCAG 2.1 AA-taggar).
 * Axe fångar ~30-40 % av WCAG — manuell granskning krävs fortfarande
 * för fokusordning, skärmläsarflöden och kognitiv belastning.
 */

const PAGES = [
  '/', '/students', '/corporate', '/corporate/post', '/corporate/services',
  '/events', '/career', '/students/deals', '/about', '/privacy',
];

for (const theme of ['light', 'dark'] as const) {
  for (const path of PAGES) {
    test(`axe (${theme}): ${path} har inga critical/serious-violations`, async ({ page }) => {
      // Temat seedas före första paint — samma nyckel som inline-scriptet i layout.tsx läser
      await page.addInitScript((t) => localStorage.setItem('tkl-theme', t), theme);
      await page.goto(path);
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      await waitForAppReady(page, 3000);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      const blocking = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );

      expect(
        blocking,
        blocking
          .map((v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.length} noder`)
          .join('\n'),
      ).toEqual([]);
    });
  }
}
