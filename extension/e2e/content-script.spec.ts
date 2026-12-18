import { expect, type Page, test } from '@playwright/test';
import type { ComponentsResult, FocusResult, PanelMessage, ScanResult } from '../src/lib/messages';

// Loads the built content script into the test page with a minimal stand-in for the
// extension messaging API, then drives it the way the side panel does. This checks the real
// bundle and the highlighting in each browser engine; the side panel and executeScript
// injection still need a manual check in the real browsers.
const SCANNER = '.output/chrome-mv3/content-scripts/scanner.js';

type Listener = (message: unknown, sender: unknown, sendResponse: (response: unknown) => void) => void;

/** Globals the stub adds to the test page. */
interface TestWindow {
  chrome: unknown;
  __listener: Listener;
  __send: (message: unknown) => Promise<unknown>;
}

async function loadScanner(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as TestWindow;
    w.chrome = {
      runtime: {
        id: 'test-extension',
        onMessage: {
          addListener: (fn: Listener) => {
            w.__listener = fn;
          },
        },
      },
    };
    w.__send = (message: unknown) => new Promise((resolve) => w.__listener(message, {}, resolve));
  });
  await page.goto('/test-pages/');
  await page.addScriptTag({ path: SCANNER });
}

function send<T>(page: Page, message: PanelMessage): Promise<T> {
  return page.evaluate((m) => (window as unknown as TestWindow).__send(m), message) as Promise<T>;
}

test('scans the test page and highlights findings', async ({ page }) => {
  await loadScanner(page);
  const result = await send<ScanResult>(page, { type: 'scan' });

  const count = (rule: string) => result.findings.filter((f) => f.rule === rule).length;
  expect(count('alert-missing-body')).toBe(2);
  expect(count('alert-missing-variant')).toBe(1);
  expect(count('unknown-usa-class')).toBe(1);
  expect(count('custom-usa-class')).toBe(1);
  expect(count('accordion-button-not-button')).toBe(1);
  expect(count('accordion-missing-aria-expanded')).toBe(1);
  expect(count('accordion-missing-aria-controls')).toBe(1);
  expect(count('accordion-aria-controls-missing-target')).toBe(1);
  expect(count('button-wrong-element')).toBe(1);
  expect(count('button-link-missing-href')).toBe(1);
  expect(count('deprecated-uswds-class')).toBe(1);
  expect(count('card-missing-container')).toBe(1);
  expect(count('hardcoded-color')).toBe(1);
  // From axe-core, reported under the issue ids they map to.
  expect(count('form-input-missing-label')).toBe(1);
  expect(count('image-missing-alt')).toBe(1);
  expect(count('skipped-heading-level')).toBe(1);
  expect(result.findings).toHaveLength(17);

  // Every selector resolves to exactly one element.
  for (const finding of result.findings) {
    await expect(page.locator(finding.selector)).toHaveCount(1);
  }

  // Highlights are applied with the right style. One element can have several findings
  // (the broken accordion toggle has three), and errors win over warnings.
  await expect(page.locator('[data-uswds-reviewer="error"]')).toHaveCount(8);
  await expect(page.locator('[data-uswds-reviewer="warning"]')).toHaveCount(5);
  await expect(page.locator('[data-uswds-reviewer="notice"]')).toHaveCount(1);
  const outline = await page
    .locator('[data-uswds-reviewer="error"]')
    .first()
    .evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).toBe('solid');

  // Focusing a finding marks it; clearing removes all marks.
  await send(page, { type: 'focus', index: 0 });
  await expect(page.locator('[data-uswds-reviewer-focus]')).toHaveCount(1);
  await send(page, { type: 'clear' });
  await expect(page.locator('[data-uswds-reviewer], [data-uswds-reviewer-focus]')).toHaveCount(0);
});

test('re-injecting the script does not duplicate listeners', async ({ page }) => {
  await loadScanner(page);
  const first = await send<ScanResult>(page, { type: 'scan' });
  await page.addScriptTag({ path: SCANNER });
  const second = await send<ScanResult>(page, { type: 'scan' });
  expect(second.findings).toEqual(first.findings);
});

test('showing a finding outlines just that element, and says when it is hidden', async ({ page }) => {
  await loadScanner(page);
  await send<ScanResult>(page, { type: 'scan' });
  const { components } = await send<ComponentsResult>(page, { type: 'components' });
  expect(components.length).toBeGreaterThan(1);
  const focused = page.locator('[data-uswds-reviewer-focus]');

  // AI findings point at components the rules may not have outlined; the selection outline must show anyway.
  expect(await send<FocusResult>(page, { type: 'focus-component', index: 0 })).toEqual({ found: true, visible: true });
  await expect(focused).toHaveCount(1);
  const style = await focused.evaluate((el) => {
    const { outlineStyle, outlineColor } = getComputedStyle(el);
    return { outlineStyle, outlineColor };
  });
  expect(style).toEqual({ outlineStyle: 'solid', outlineColor: 'rgb(0, 94, 162)' });

  // Selecting another finding moves the outline; it stays after the flash ends.
  await send(page, { type: 'focus', index: 1 });
  await expect(focused).toHaveCount(1);
  await page.waitForTimeout(1600);
  expect(await focused.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');

  // An element that takes no space can't be shown.
  await page.evaluate(() => {
    const el = document.querySelector('[data-uswds-reviewer-focus]') as HTMLElement;
    el.style.display = 'none';
  });
  expect(await send<FocusResult>(page, { type: 'focus', index: 1 })).toEqual({ found: true, visible: false });
  expect(await send<FocusResult>(page, { type: 'focus', index: 999 })).toEqual({ found: false, visible: false });
});
