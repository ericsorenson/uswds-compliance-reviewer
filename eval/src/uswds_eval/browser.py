"""Rule-based baselines that run in a real browser: axe-core and the extension's own rules.

Historical (D8): part of the feasibility harness (`uv run feasibility`), whose results in feasibility/results/ the
decision log cites. Not part of the current pipeline (docs/DEPLOYMENT.md).
"""

import time
from collections.abc import Iterator
from contextlib import contextmanager

from playwright.sync_api import Browser, Page, sync_playwright

from .cases import Case, page_html
from .paths import AXE_JS, SCANNER_JS, USWDS_CSS
from .systems import Result
from .taxonomy import issue_for_tool_rule

# Minimal stand-in for the extension messaging API, so the built content script can run in a
# plain page. Mirrors extension/e2e/content-script.spec.ts.
_EXTENSION_STUB = """
() => {
  window.chrome = {
    runtime: {
      id: 'eval-harness',
      onMessage: { addListener: (fn) => { window.__listener = fn; } },
    },
  };
}
"""

_SCAN = "() => new Promise((resolve) => window.__listener({ type: 'scan' }, {}, resolve))"


@contextmanager
def chromium() -> Iterator[Browser]:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            yield browser
        finally:
            browser.close()


def _load(browser: Browser, case: Case) -> Page:
    # A fresh page per case: the content script keeps state on `window`.
    page = browser.new_page()
    page.set_content(page_html(case.html))
    page.add_style_tag(path=USWDS_CSS)
    return page


class AxeSystem:
    name = "axe-core"

    def __init__(self, browser: Browser) -> None:
        self._browser = browser

    def run(self, case: Case) -> Result:
        start = time.perf_counter()
        page = _load(self._browser, case)
        try:
            page.add_script_tag(path=AXE_JS)
            results = page.evaluate("() => axe.run(document, { resultTypes: ['violations'] })")
        finally:
            page.close()
        rule_ids = sorted({v["id"] for v in results["violations"]})
        return Result(
            case_id=case.id,
            detected={issue_for_tool_rule("axe", r) for r in rule_ids},
            raw=rule_ids,
            latency_s=time.perf_counter() - start,
        )


class ExtensionRulesSystem:
    name = "extension-rules"

    def __init__(self, browser: Browser) -> None:
        if not SCANNER_JS.exists():
            raise FileNotFoundError(f"{SCANNER_JS} is missing; run `npm run build` in extension/ first")
        self._browser = browser

    def run(self, case: Case) -> Result:
        start = time.perf_counter()
        page = _load(self._browser, case)
        try:
            page.evaluate(_EXTENSION_STUB)
            page.add_script_tag(path=SCANNER_JS)
            scan = page.evaluate(_SCAN)
        finally:
            page.close()
        rule_ids = sorted({f["rule"] for f in scan["findings"]})
        return Result(
            case_id=case.id,
            detected={issue_for_tool_rule("extension", r) for r in rule_ids},
            raw=rule_ids,
            latency_s=time.perf_counter() - start,
        )
