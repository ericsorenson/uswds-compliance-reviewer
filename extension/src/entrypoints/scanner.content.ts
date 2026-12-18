import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { collectComponents } from '../ai/components';
import type { ComponentsResult, FocusResult, PanelMessage, ScanResult } from '../lib/messages';
import { cssSelector } from '../lib/selector';
import { scanPage } from '../rules';
import { type ElementFinding, SEVERITY_ORDER, type Severity } from '../rules/types';

const ATTR = 'data-uswds-reviewer';
const FOCUS_ATTR = 'data-uswds-reviewer-focus';
const STYLE_ID = 'uswds-reviewer-style';

const STYLES = `
[${ATTR}="error"] { outline: 3px solid #d83933 !important; outline-offset: 2px !important; }
[${ATTR}="warning"] { outline: 3px dashed #e5a000 !important; outline-offset: 2px !important; }
[${ATTR}="notice"] { outline: 2px dotted #00bde3 !important; outline-offset: 2px !important; }
[${FOCUS_ATTR}][${FOCUS_ATTR}] {
  outline: 4px solid #005ea2 !important; outline-offset: 4px !important;
  box-shadow: 0 0 0 8px rgba(0, 94, 162, 0.25) !important;
  animation: uswds-reviewer-flash 0.45s ease-in-out 3 !important;
}
@keyframes uswds-reviewer-flash { 50% { outline-offset: 10px; box-shadow: 0 0 0 16px rgba(0, 94, 162, 0.15); } }
`;

declare global {
  interface Window {
    __uswdsReviewerLoaded?: boolean;
  }
}

export default defineContentScript({
  // Injected by the side panel with scripting.executeScript when the user clicks "Check this page", never
  // automatically, so the extension needs no host permissions.
  registration: 'runtime',
  main() {
    // The side panel injects this script on every scan; only attach the listener once per page.
    if (window.__uswdsReviewerLoaded) return;
    window.__uswdsReviewerLoaded = true;

    let current: ElementFinding[] = [];
    let components: Element[] = [];

    function clearHighlights() {
      for (const el of document.querySelectorAll(`[${ATTR}]`)) el.removeAttribute(ATTR);
      for (const el of document.querySelectorAll(`[${FOCUS_ATTR}]`)) el.removeAttribute(FOCUS_ATTR);
    }

    function addStyles() {
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = STYLES;
      document.head.append(style);
    }

    function highlight(findings: ElementFinding[]) {
      addStyles();
      for (const finding of findings) {
        // An element with several findings is outlined for the most severe one.
        const existing = finding.element.getAttribute(ATTR) as Severity | null;
        if (!existing || SEVERITY_ORDER[finding.severity] < SEVERITY_ORDER[existing]) {
          finding.element.setAttribute(ATTR, finding.severity);
        }
      }
    }

    async function scan(): Promise<ScanResult> {
      clearHighlights();
      current = await scanPage(document);
      highlight(current);
      return {
        findings: current.map(({ element, ...rest }) => ({ ...rest, selector: cssSelector(element) })),
        uswdsElementCount: document.querySelectorAll('[class*="usa-"]').length,
      };
    }

    function listComponents(): ComponentsResult {
      const { found, total } = collectComponents(document);
      components = found.map(({ element }) => element);
      return { components: found.map(({ context }) => context), total };
    }

    /** Selects one element: a blue outline that stays until another is selected or highlights are cleared. */
    function focus(element: Element | undefined): FocusResult {
      for (const el of document.querySelectorAll(`[${FOCUS_ATTR}]`)) el.removeAttribute(FOCUS_ATTR);
      if (!element?.isConnected) return { found: false, visible: false };
      const box = element.getBoundingClientRect();
      const visible = box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== 'hidden';
      addStyles();
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Force a reflow so the flash animation restarts on repeat clicks.
      void (element as HTMLElement).offsetWidth;
      element.setAttribute(FOCUS_ATTR, '');
      return { found: true, visible };
    }

    // Respond via sendResponse: returning a Promise from the listener is not supported in every
    // browser. For the asynchronous scan (axe-core is async), returning true keeps the channel open
    // until sendResponse is called.
    browser.runtime.onMessage.addListener((message: PanelMessage, _sender, sendResponse) => {
      switch (message.type) {
        case 'scan':
          scan().then(sendResponse, (error: unknown) => {
            console.error(error);
            sendResponse(null);
          });
          return true;
        case 'focus':
          sendResponse(focus(current[message.index]?.element));
          break;
        case 'components':
          sendResponse(listComponents());
          break;
        case 'focus-component':
          sendResponse(focus(components[message.index]));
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
