import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { SERVER_URL as SERVER } from '../src/ai/server-url';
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
        'This form field has no <label>, only placeholder text, which disappears as soon as people start typing. USWDS requires a visible label.',
      suggestedFix: 'Add <label class="usa-label" for="…"> with a matching id on the field.',
    },
    ...['usa-nav__primary--mobile', 'usa-nav__primary--desktop'].map((name, i) => ({
      rule: 'custom-usa-class',
      severity: 'notice' as const,
      selector: `html > body > nav > div.usa-nav__inner > ul:nth-of-type(${i + 1})`,
      explanation: `"${name}" isn’t a USWDS class; it looks like one of this site’s own. Because it starts with "usa-", it’s easy to mistake for an official USWDS class, and a future USWDS version could add a class with the same name.`,
      suggestedFix:
        'Give the site’s own classes a different prefix. See https://github.com/uswds/uswds#css-architecture',
    })),
    ...['usa-heading', 'usa-content-list', 'usa-layout-docs__main', 'usa-width-one-half'].map((name) => ({
      rule: 'deprecated-uswds-class',
      severity: 'warning' as const,
      selector: '#when-to-use-the-range-slider-component-and-a-very-long-identifier-that-keeps-going',
      explanation: `"${name}" was removed in USWDS 2.0. It works only if the site still loads styles from that older version.`,
      suggestedFix: `USWDS doesn’t name a direct replacement. See ${LONG_URL}`,
    })),
  ],
};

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

/** Opens the panel. With `review`, a stand-in reviewer server answers with those findings; with 'drops reviews' it
 * answers /health but drops review requests (as if it crashed); without either it is unreachable (even if a real
 * one is running), so the AI review stays hidden. */
async function openPanel(
  page: Page,
  result: ScanResult,
  review?: { check: string; evidence: string }[] | 'drops reviews',
  components: ComponentsResult = COMPONENTS,
) {
  await page.route(`${SERVER}/**`, (route) => {
    if (!review) return route.abort();
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const path = new URL(route.request().url()).pathname;
    if (review === 'drops reviews' && path === '/review') return route.abort();
    const body =
      path === '/health'
        ? { status: 'ok', model: 'ollama:test', examples: true, temperature: 0, votes: 1 }
        : {
            findings: (review === 'drops reviews' ? [] : review).map((f) => ({ index: 0, component: 'alert', ...f })),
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
    [result, components] as const,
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
    await expect(page.locator('.group').first()).toContainText('Form field has no label');
    await page.screenshot({ path: `test-results/sidepanel-${browserName}-${colorScheme}.png` });

    // Open every group, then check nothing is wider than the panel.
    for (const group of await page.locator('.group > summary').all()) {
      if (!(await group.evaluate((el) => (el.parentElement as HTMLDetailsElement).open))) await group.click();
    }
    await expect(page.locator('.group:not([open])')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Migration guide ↗' })).toHaveCount(4);
    await expect(page.getByRole('link', { name: 'USWDS naming guidance ↗' })).toHaveCount(2);
    await expect(page.locator('.group').last()).toContainText('Site class that looks like a USWDS class');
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

  await expect(page.locator('#ai-status')).toHaveText(
    /^AI review done: 1 possible problem in 1 component \(\d+ seconds?\)\.$/,
  );
  // Two rule notices plus the AI finding; errors and warnings are the rules' alone.
  await expect(page.locator('#error-count')).toHaveText('1');
  await expect(page.locator('#warning-count')).toHaveText('4');
  await expect(page.locator('#notice-count')).toHaveText('3');
  // Group order: rule errors and warnings, then AI findings, then the rules' notices. (The AI group's title is
  // followed by its "AI" tag, so it's matched by its start.)
  const titles = await page.locator('.group .group-title').allTextContents();
  expect(titles).toEqual([
    'Form field has no label',
    'Outdated USWDS class',
    expect.stringMatching(/^Alert type doesn’t fit the message/),
    'Site class that looks like a USWDS class',
  ]);
  await expect(page.locator('.ai-group .ai-tag')).toHaveText('AI');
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
  const custom = page.locator('.group', { hasText: 'Site class that looks like a USWDS class' });
  await custom.locator('summary').click();
  const hidden = custom.locator('.finding').nth(1);
  await hidden.locator('.finding-main').click();
  await expect(page.locator('.finding.selected')).toHaveCount(1);
  await expect(hidden).toHaveClass(/selected/);
  await expect(hidden.locator('.locate-note')).toContainText('hidden right now');
  await page.screenshot({ path: 'test-results/sidepanel-selected.png' });
});

test('if the AI review fails on a clean page, the panel says the rules found nothing', async ({ page }) => {
  await openPanel(page, { uswdsElementCount: 37, findings: [] }, 'drops reviews');
  await page.getByRole('button', { name: 'Check this page' }).click();
  await expect(page.locator('#ai-status')).toContainText('The AI review stopped');
  await expect(page.locator('#status')).toHaveText('The rule checks found no problems in 37 USWDS elements.');
});

test('Gemini Nano reviews buttons, links, cards and alerts, and says what it left to the server', async ({ page }) => {
  // A stand-in for Chrome's built-in model that answers "no problem" to every check it's asked about.
  await page.addInitScript(() => {
    const session = {
      prompt: async (_input: string, options: { responseConstraint: { properties: object } }) =>
        JSON.stringify(
          Object.fromEntries(
            Object.keys(options.responseConstraint.properties).map((id) => [id, { evidence: 'Fine.', applies: false }]),
          ),
        ),
      clone: async () => session,
      destroy: () => {},
    };
    (window as unknown as { LanguageModel: unknown }).LanguageModel = {
      availability: async () => 'available',
      create: async () => session,
    };
  });
  const context = { pageTitle: 'Apply', precedingHeading: 'Status' };
  await openPanel(page, { uswdsElementCount: 12, findings: [] }, undefined, {
    total: 3,
    components: [
      { index: 0, component: 'button', html: '<button class="usa-button">Apply now</button>', ...context },
      { index: 1, component: 'modal', html: '<div class="usa-modal"><h2>Leaving</h2></div>', ...context },
      { index: 2, component: 'accordion', html: '<div class="usa-accordion"></div>', ...context },
    ],
  });
  await expect(page.locator('#ai-text')).toContainText('modals and accordions need the reviewer server');
  await page.getByRole('button', { name: 'Check this page' }).click();
  await expect(page.locator('#ai-status')).toHaveText(
    /^AI review done: 0 possible problems in 1 component \(\d+ seconds?\)\. 2 modals and accordions weren’t reviewed: Gemini Nano isn’t reliable on them, so only the reviewer server reviews them\.$/,
  );
  await expect(page.locator('#status')).toHaveText('No problems found in 12 USWDS elements.');
});
