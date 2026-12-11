import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import type { ScanResult } from '../src/lib/messages';

// Renders the built popup with a stand-in for the extension APIs and a realistic scan result, to
// check the layout (nothing wider than the popup) in both color schemes.
const OUTPUT = '.output/chrome-mv3';
const ORIGIN = 'http://popup.test';
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
};

const LONG_URL = 'https://designsystem.digital.gov/documentation/migration/';
const RESULT: ScanResult = {
  uswdsElementCount: 422,
  findings: [
    {
      rule: 'form-input-missing-label',
      severity: 'error',
      selector: '#search-field-en-small',
      explanation:
        'This form control has no <label>, only a placeholder. USWDS requires a visible label; a placeholder disappears or isn’t shown to everyone.',
      suggestedFix: 'Add <label class="usa-label" for="…"> with a matching id on the control.',
    },
    ...['usa-nav__primary--mobile', 'usa-nav__primary--desktop'].map((name, i) => ({
      rule: 'custom-usa-class',
      severity: 'notice' as const,
      selector: `html > body > nav > div.usa-nav__inner > ul:nth-of-type(${i + 1})`,
      explanation: `"${name}" isn't a USWDS class; it looks like this site's own class. USWDS uses the "usa-" prefix to keep its classes apart from other styles, so a custom class with it can't be told apart from official ones and could collide with a future USWDS class.`,
      suggestedFix:
        'Consider a site-specific prefix for custom classes. See https://github.com/uswds/uswds#css-architecture',
    })),
    ...['usa-heading', 'usa-content-list', 'usa-layout-docs__main', 'usa-width-one-half'].map((name) => ({
      rule: 'deprecated-uswds-class',
      severity: 'warning' as const,
      selector: '#when-to-use-the-range-slider-component-and-a-very-long-identifier-that-keeps-going',
      explanation: `"${name}" was removed in USWDS 2.0. It only works while the site still loads older USWDS styles.`,
      suggestedFix: `USWDS doesn't document a direct replacement. See ${LONG_URL}`,
    })),
  ],
};

async function openPopup(page: Page, result: ScanResult) {
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = join(OUTPUT, path === '/' ? 'popup.html' : path);
    route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
  });
  await page.addInitScript((scan) => {
    const w = window as unknown as { chrome: unknown };
    w.chrome = {
      runtime: { id: 'popup-test' },
      tabs: {
        query: async () => [{ id: 1 }],
        sendMessage: async (_tab: number, message: { type: string }) => (message.type === 'scan' ? scan : null),
      },
      scripting: { executeScript: async () => [] },
    };
  }, result);
  await page.setViewportSize({ width: 420, height: 600 });
  await page.goto(`${ORIGIN}/popup.html`);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`popup renders grouped findings without overflow (${colorScheme})`, async ({ page, browserName }) => {
    await page.emulateMedia({ colorScheme });
    await openPopup(page, RESULT);
    await page.getByRole('button', { name: 'Scan this page' }).click();

    await expect(page.locator('#error-count')).toHaveText('1');
    await expect(page.locator('#warning-count')).toHaveText('4');
    await expect(page.locator('#notice-count')).toHaveText('2');
    await expect(page.locator('#element-count')).toHaveText('422');
    await expect(page.locator('.group')).toHaveCount(3);
    await expect(page.locator('.group').first()).toContainText('Form control has no label');
    await page.screenshot({ path: `test-results/popup-${browserName}-${colorScheme}.png` });

    // Open every group, then check nothing is wider than the popup.
    for (const group of await page.locator('.group > summary').all()) {
      if (!(await group.evaluate((el) => (el.parentElement as HTMLDetailsElement).open))) await group.click();
    }
    await expect(page.locator('.group:not([open])')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Migration guide ↗' })).toHaveCount(4);
    await expect(page.getByRole('link', { name: 'USWDS naming guidance ↗' })).toHaveCount(2);
    await expect(page.locator('.group').last()).toContainText('Custom class using the USWDS prefix');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test('popup shows a success state for a clean page', async ({ page }) => {
  await openPopup(page, { uswdsElementCount: 37, findings: [] });
  await page.getByRole('button', { name: 'Scan this page' }).click();
  await expect(page.getByRole('status')).toHaveText('No problems found in 37 USWDS elements.');
  await expect(page.locator('#clear')).toBeHidden();
});
