import { defineContentScript } from 'wxt/utils/define-content-script';
import { browser } from 'wxt/browser';
import { cssSelector } from '../lib/selector';
import type { PopupMessage, ScanResult } from '../lib/messages';
import { runRules } from '../rules';
import type { ElementFinding } from '../rules/types';

const ATTR = 'data-uswds-reviewer';
const FOCUS_ATTR = 'data-uswds-reviewer-focus';
const STYLE_ID = 'uswds-reviewer-style';

const STYLES = `
[${ATTR}="error"] { outline: 3px solid #d83933 !important; outline-offset: 2px !important; }
[${ATTR}="warning"] { outline: 3px dashed #e5a000 !important; outline-offset: 2px !important; }
[${FOCUS_ATTR}] { animation: uswds-reviewer-flash 0.4s ease-in-out 3 !important; }
@keyframes uswds-reviewer-flash { 50% { outline-color: #005ea2; outline-offset: 6px; } }
`;

declare global {
  interface Window {
    __uswdsReviewerLoaded?: boolean;
  }
}

export default defineContentScript({
  // Injected by the popup with scripting.executeScript when the user clicks Scan, never
  // automatically, so the extension needs no host permissions.
  registration: 'runtime',
  main() {
    // The popup injects this script on every scan; only attach the listener once per page.
    if (window.__uswdsReviewerLoaded) return;
    window.__uswdsReviewerLoaded = true;

    let current: ElementFinding[] = [];

    function clearHighlights() {
      for (const el of document.querySelectorAll(`[${ATTR}]`)) el.removeAttribute(ATTR);
      for (const el of document.querySelectorAll(`[${FOCUS_ATTR}]`)) el.removeAttribute(FOCUS_ATTR);
    }

    function highlight(findings: ElementFinding[]) {
      if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = STYLES;
        document.head.append(style);
      }
      for (const finding of findings) {
        // Errors win over warnings when an element has both.
        if (finding.element.getAttribute(ATTR) !== 'error') {
          finding.element.setAttribute(ATTR, finding.severity);
        }
      }
    }

    function scan(): ScanResult {
      clearHighlights();
      current = runRules(document);
      highlight(current);
      return {
        findings: current.map(({ element, ...rest }) => ({ ...rest, selector: cssSelector(element) })),
        uswdsElementCount: document.querySelectorAll('[class*="usa-"]').length,
      };
    }

    function focus(index: number) {
      const element = current[index]?.element;
      if (!element?.isConnected) return;
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.removeAttribute(FOCUS_ATTR);
      // Force a reflow so the flash animation restarts on repeat clicks.
      void (element as HTMLElement).offsetWidth;
      element.setAttribute(FOCUS_ATTR, '');
    }

    // Respond synchronously via sendResponse: returning a Promise from the listener
    // is not supported in every browser.
    browser.runtime.onMessage.addListener((message: PopupMessage, _sender, sendResponse) => {
      switch (message.type) {
        case 'scan':
          sendResponse(scan());
          break;
        case 'focus':
          focus(message.index);
          sendResponse(null);
          break;
        case 'clear':
          clearHighlights();
          current = [];
          sendResponse(null);
          break;
      }
    });
  },
});
