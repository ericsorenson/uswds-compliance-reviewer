import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import type { ComponentsResult, ScanResult } from '../src/lib/messages';

// Renders the built side panel with a stand-in for the extension APIs and a realistic scan result, to
// check the layout (nothing wider than a narrow panel) in both color schemes.
const OUTPUT = '.output/chrome-mv3';
const ORIGIN = 'http://panel.test';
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

const SERVER = 'http://127.0.0.1:8787';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' };

const COMPONENTS: ComponentsResult = {
  total: 1,
  components: [
    {
      index: 0,
      component: 'alert',
      pageTitle: 'Apply',
      precedingHeading: 'Status',
      html: '<div class="usa-alert usa-alert--error"><p class="usa-alert__text">Your application was submitted.</p></div>',
    },
  ],
};

/** Opens the panel. With `review`, a stand-in reviewer server answers with those findings; without it the server
 * is unreachable (even if a real one is running), so the AI review stays hidden. */
async function openPanel(page: Page, result: ScanResult, review?: { check: string; evidence: string }[]) {
  await page.route(`${SERVER}/**`, (route) => {
    if (!review) return route.abort();
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const path = new URL(route.request().url()).pathname;
    const body =
      path === '/health'
        ? { status: 'ok', model: 'ollama:test', examples: true, temperature: 0, votes: 1 }
        : {
            findings: review.map((f) => ({ index: 0, component: 'alert', ...f })),
            components: [{ index: 0, error: null }],
          };
    return route.fulfill({ headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = join(OUTPUT, path === '/' ? 'sidepanel.html' : path);
    route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
  });
  await page.addInitScript(
    ([scan, components]) => {
      const w = window as unknown as { chrome: unknown };
      w.chrome = {
        runtime: { id: 'panel-test' },
        tabs: {
          query: async () => [{ id: 1 }],
          sendMessage: async (_tab: number, message: { type: string; index?: number }) =>
            message.type === 'scan'
              ? scan
              : message.type === 'components'
                ? components
                : message.type.startsWith('focus')
                  ? // Rule finding 2 stands in for an element hidden on the page.
                    { found: true, visible: !(message.type === 'focus' && message.index === 2) }
                  : null,
          onActivated: { addListener: () => {} },
          onUpdated: { addListener: () => {} },
        },
        scripting: { executeScript: async () => [] },
      };
    },
    [result, COMPONENTS] as const,
  );
  // Chrome's side panel can be dragged as narrow as 320 px.
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${ORIGIN}/sidepanel.html`);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`side panel renders grouped findings without overflow (${colorScheme})`, async ({ page, browserName }) => {
    await page.emulateMedia({ colorScheme });
    await openPanel(page, RESULT);
    await page.getByRole('button', { name: 'Check this page' }).click();

    await expect(page.locator('#error-count')).toHaveText('1');
    await expect(page.locator('#warning-count')).toHaveText('4');
    await expect(page.locator('#notice-count')).toHaveText('2');
    await expect(page.locator('#element-count')).toHaveText('422');
    await expect(page.locator('.group')).toHaveCount(3);
    await expect(page.locator('.group').first()).toContainText('Form control has no label');
    await page.screenshot({ path: `test-results/sidepanel-${browserName}-${colorScheme}.png` });

    // Open every group, then check nothing is wider than the panel.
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

test('side panel shows a success state for a clean page', async ({ page }) => {
  await openPanel(page, { uswdsElementCount: 37, findings: [] });
  await page.getByRole('button', { name: 'Check this page' }).click();
  await expect(page.getByRole('status')).toHaveText('No problems found in 37 USWDS elements.');
  await expect(page.locator('#clear')).toBeHidden();
});

test('one check shows the rule findings and the AI review together', async ({ page }) => {
  await openPanel(page, RESULT, [
    { check: 'alert-wrong-severity', evidence: 'An error alert says the application was submitted.' },
  ]);
  await expect(page.locator('#ai')).toBeVisible();
  await expect(page.locator('#ai-enabled')).toBeChecked();
  await page.getByRole('button', { name: 'Check this page' }).click();

  await expect(page.locator('#ai-status')).toHaveText(/AI reviewed 1 component in \d+ s: 1 possible problem\./);
  // Two rule notices plus the AI finding; errors and warnings are the rules' alone.
  await expect(page.locator('#error-count')).toHaveText('1');
  await expect(page.locator('#warning-count')).toHaveText('4');
  await expect(page.locator('#notice-count')).toHaveText('3');
  const titles = await page.locator('.group .group-title').allTextContents();
  expect(titles).toEqual([
    'Form control has no label',
    'Deprecated USWDS class',
    'Alert type doesn’t fit the messageAI',
    'Custom class using the USWDS prefix',
  ]);
  await expect(page.locator('.ai-group')).toContainText('An error alert says the application was submitted.');
  await page.screenshot({ path: 'test-results/sidepanel-combined.png', fullPage: true });
});

test('with the AI review off, the check runs the rules only', async ({ page }) => {
  await openPanel(page, { uswdsElementCount: 37, findings: [] }, []);
  await page.locator('#ai-enabled').uncheck();
  await page.getByRole('button', { name: 'Check this page' }).click();
  await expect(page.locator('#status')).toHaveText('No problems found in 37 USWDS elements.');
  await expect(page.locator('#ai-status')).toBeEmpty();
});

test('a clean page stays clean when the AI review finds nothing too', async ({ page }) => {
  await openPanel(page, { uswdsElementCount: 37, findings: [] }, []);
  await page.getByRole('button', { name: 'Check this page' }).click();
  await expect(page.locator('#ai-status')).toHaveText(/0 possible problems/);
  await expect(page.locator('#status')).toHaveText('No problems found in 37 USWDS elements.');
});

test('clicking a finding selects it and notes when its element is hidden', async ({ page }) => {
  await openPanel(page, RESULT, [{ check: 'alert-wrong-severity', evidence: 'An error alert says it was submitted.' }]);
  await page.getByRole('button', { name: 'Check this page' }).click();
  await expect(page.locator('#ai-status')).toHaveText(/1 possible problem/);

  const ai = page.locator('.ai-group .finding');
  await expect(ai).toContainText('Show this alert on the page');
  await ai.locator('.finding-main').click();
  await expect(page.locator('.finding.selected')).toHaveCount(1);
  await expect(ai).toHaveClass(/selected/);
  await expect(page.locator('.locate-note')).toHaveCount(0);

  // Rule finding 2 (the second custom class) is "hidden": the selection moves and a note explains.
  const custom = page.locator('.group', { hasText: 'Custom class using the USWDS prefix' });
  await custom.locator('summary').click();
  const hidden = custom.locator('.finding').nth(1);
  await hidden.locator('.finding-main').click();
  await expect(page.locator('.finding.selected')).toHaveCount(1);
  await expect(hidden).toHaveClass(/selected/);
  await expect(hidden.locator('.locate-note')).toContainText('hidden right now');
  await page.screenshot({ path: 'test-results/sidepanel-selected.png' });
});
