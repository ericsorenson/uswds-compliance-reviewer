# USWDS Compliance Reviewer – browser extension

Checks the current page for incorrect use of [USWDS](https://designsystem.digital.gov/) components, outlines the
problem elements, and lists each finding with what to do. Runs in Chrome and Firefox from one codebase using
[WXT](https://wxt.dev/). The project overview, results and full documentation are in the
[repository README](../README.md).

## How it works

1. Clicking the toolbar icon opens the side panel. That click is also what lets the extension read the current tab.
2. **Check this page** injects the content script into the tab (`scripting.executeScript`). It runs the rules in
   `src/rules/` and the mapped axe-core rules against the live page, outlines flagged elements, and returns the
   findings. These appear at once.
3. If **Also review how components are used, with AI** is ticked, the content script collects the page's buttons,
   links, alerts, cards, accordions and modals (`src/ai/components.ts`), and the panel sends them to the chosen
   model:
   - the **reviewer server** on this computer (`src/ai/server.ts`, the [reviewer API](../docs/API.md)), or
   - **Gemini Nano** in Chrome (`src/ai/nano.ts`), for buttons, links, cards and alerts only. Modals and
     accordions need the reviewer server, because Nano flagged every clean one in the eval (D30).

   AI findings join the same list, tagged "AI" and counted under "To review".
4. Clicking a finding scrolls to its element and keeps a blue outline on it.

**Permissions:** `activeTab`, `scripting` and, in Chrome, `sidePanel`. The extension reads a page only after you
click its icon on that page, and never runs in the background. Markup goes only to Gemini Nano on the device, or to
the reviewer server on `127.0.0.1`.

## Rules

Severities: **error** (breaks the component or its accessibility), **warning** (likely a mistake, or
outdated), **notice**, shown as "To review" (works, but goes against a USWDS convention). Outlines on the page:
solid red, dashed amber, dotted teal.

| Rule                                     | Severity | Checks                                                                                                                                                                                                                          |
| ---------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unknown-usa-class`                      | warning  | A `usa-` class USWDS never defined that closely matches a real one (a likely typo). Suggests the real class.                                                                                                                    |
| `custom-usa-class`                       | notice   | A `usa-` class USWDS never defined with no close match: the site's own class using the USWDS prefix. Not a defect, but the prefix exists to keep USWDS classes apart from other styles, so a site-specific prefix is suggested. |
| `deprecated-uswds-class`                 | warning  | A `usa-` class from USWDS 1.x or 2.x that isn't in USWDS 3, with the replacement from the official migration guide where there is one.                                                                                          |
| `alert-missing-body`                     | error    | `.usa-alert` with no direct `.usa-alert__body` child                                                                                                                                                                            |
| `alert-missing-variant`                  | warning  | `.usa-alert` with no `--info/--warning/--error/--success/--emergency` modifier                                                                                                                                                  |
| `accordion-button-not-button`            | error    | `.usa-accordion__button` that isn't a `<button>`                                                                                                                                                                                |
| `accordion-missing-aria-expanded`        | error    | Accordion toggle with no `aria-expanded`                                                                                                                                                                                        |
| `accordion-missing-aria-controls`        | error    | Accordion toggle with no `aria-controls`                                                                                                                                                                                        |
| `accordion-aria-controls-missing-target` | error    | `aria-controls` that points to an id not on the page                                                                                                                                                                            |
| `button-wrong-element`                   | error    | `.usa-button` on something other than `<button>`, `<a>` or an input button                                                                                                                                                      |
| `button-link-missing-href`               | warning  | `<a class="usa-button">` with no `href`                                                                                                                                                                                         |
| `card-missing-container`                 | error    | `.usa-card` with no direct `.usa-card__container` child                                                                                                                                                                         |
| `hardcoded-color`                        | warning  | An inline `style` that sets a color on an element with a `usa-` class, instead of USWDS color utilities or theme settings                                                                                                       |
| `form-input-missing-label`               | error    | A USWDS form control (`.usa-input`, `.usa-select`, `.usa-textarea`, checkbox, radio, range) with no `<label>`. Stricter than axe-core, which also accepts a placeholder, `title` or `aria-label`.                               |

**axe-core checks.** The scanner also runs four [axe-core](https://github.com/dequelabs/axe-core) rules and
reports them under the issue they map to in the eval's issue list (`eval/taxonomy.json`):

| axe-core rule          | Reported as                | Severity |
| ---------------------- | -------------------------- | -------- |
| `label`, `select-name` | `form-input-missing-label` | error    |
| `image-alt`            | `image-missing-alt`        | error    |
| `heading-order`        | `skipped-heading-level`    | warning  |

When axe-core and a USWDS rule report the same issue on the same element, it's listed once. Other axe-core rules don't run: general accessibility auditing is what axe's own extension is for.

The list of valid classes (`src/rules/known-classes.json`) is generated from the installed
`@uswds/uswds` package: its stylesheet, component JavaScript and component templates. The list of
deprecated classes (`src/rules/deprecated-classes.json`) is every `usa-` class in the last USWDS 1.x and
2.x stylesheets (dev dependencies `uswds-v1` and `uswds-v2`) that isn't a USWDS 3 class, with
replacements from the official migration table in the USWDS website source. After upgrading USWDS,
run `npm run generate:classes`, which regenerates both.

## Icon

The icon is drawn in `assets/icon.svg` (48 and 128 px) and `assets/icon-small.svg` (a simplified
version for 16 and 32 px). `npm run generate:icons` renders them to `public/icon/<size>.png`, which WXT
uses as the extension and toolbar icons.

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
npm test               # unit tests: rules and AI helpers (Vitest + happy-dom)
npm run test:e2e       # builds, then tests the content script and side panel in Chromium and Firefox (Playwright)
npm run typecheck
npm run lint           # Biome: lint + formatting check (npm run lint:fix to apply fixes)
npm run check          # typecheck + lint + unit tests
```

The unit tests run every rule against the official USWDS component test templates and require
zero findings, apart from a short list of documented exceptions where the templates are stale
(see `EXPECTED_IN_TEMPLATES` in `tests/rules.test.ts`). This guards against false positives on
correct markup.

The end-to-end tests load the built content script into the test page, and the built side panel into a page, with
stand-ins for the extension APIs and the reviewer server. They cover the rule findings, highlighting, the combined
rules-and-AI results and selecting a finding. Opening the side panel from the toolbar and script injection in the
real browsers still need a manual check.

`npm run generate:guidance` copies the reviewer's prompts, checks and worked examples from
`eval/guidance/rag-prompts.json` into `src/ai/rag-prompts.json`, so the extension uses exactly what the evaluation
scored.
