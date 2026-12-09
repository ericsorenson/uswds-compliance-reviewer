# USWDS Compliance Reviewer – browser extension

Scans the current page for incorrect use of [USWDS](https://designsystem.digital.gov/) components,
highlights the problem elements, and lists each finding with a suggested fix. Runs in Chrome
and Firefox from one codebase using [WXT](https://wxt.dev/).

This slice is rules only; nothing leaves the browser.

## How it works

1. You click **Scan this page** in the toolbar popup.
2. The popup injects the scanner content script into the current tab (`scripting.executeScript`).
3. The scanner runs the rules in `src/rules/` against the live DOM, outlines flagged elements
   (solid red = error, dashed amber = warning), and returns the findings.
4. Clicking a finding in the popup scrolls to and flashes the element.

**Permissions:** only `activeTab` and `scripting`. The extension can read a page only after you
click Scan on it, and never runs in the background.

## Rules

| Rule                                     | Severity | Checks                                                                                                                                                    |
| ---------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unknown-usa-class`                      | warning  | A `usa-` class that USWDS doesn't define (typo, removed in an older version, or a custom class squatting on the prefix). Suggests the closest real class. |
| `alert-missing-body`                     | error    | `.usa-alert` with no direct `.usa-alert__body` child                                                                                                      |
| `alert-missing-variant`                  | warning  | `.usa-alert` with no `--info/--warning/--error/--success/--emergency` modifier                                                                            |
| `accordion-button-not-button`            | error    | `.usa-accordion__button` that isn't a `<button>`                                                                                                          |
| `accordion-missing-aria-expanded`        | error    | Accordion toggle with no `aria-expanded`                                                                                                                  |
| `accordion-missing-aria-controls`        | error    | Accordion toggle with no `aria-controls`                                                                                                                  |
| `accordion-aria-controls-missing-target` | error    | `aria-controls` that points to an id not on the page                                                                                                      |
| `button-wrong-element`                   | error    | `.usa-button` on something other than `<button>`, `<a>` or an input button                                                                                |
| `button-link-missing-href`               | warning  | `<a class="usa-button">` with no `href`                                                                                                                   |

The list of valid classes (`src/rules/known-classes.json`) is generated from the installed
`@uswds/uswds` package: its stylesheet, component JavaScript and component templates. After
upgrading USWDS, run `npm run generate:classes`.

## Development

```sh
npm install
npm run dev            # Chrome, with live reload (opens a browser with the extension loaded)
npm run dev:firefox    # Firefox, with live reload
npm run test-page      # serves a page of correct and broken components at http://localhost:8080/test-pages/
```

### Loading a build by hand

```sh
npm run build:all      # writes .output/chrome-mv3 and .output/firefox-mv3
```

- **Chrome:** `chrome://extensions` → turn on Developer mode → **Load unpacked** → choose `.output/chrome-mv3`.
- **Firefox (140+):** `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → choose
  `.output/firefox-mv3/manifest.json`. It is removed when Firefox quits.

## Tests

```sh
npm test               # rule unit tests (Vitest + happy-dom)
npm run test:e2e       # builds, then runs the content script in Chromium and Firefox (Playwright)
npm run typecheck
npm run lint           # Biome: lint + formatting check (npm run lint:fix to apply fixes)
npm run check          # typecheck + lint + unit tests
```

The unit tests run every rule against the official USWDS component test templates and require
zero findings, apart from a short list of documented exceptions where the templates are stale
(see `EXPECTED_IN_TEMPLATES` in `tests/rules.test.ts`). This guards against false positives on
correct markup.

The end-to-end tests load the built content script into the test page with a stand-in for the
extension messaging API. They don't cover the popup or script injection; check those by hand.
