import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { collectComponents } from '../ai/components';
import type { ComponentsResult, PopupMessage, ScanResult } from '../lib/messages';
import { cssSelector } from '../lib/selector';
import { scanPage } from '../rules';
import type { ElementFinding } from '../rules/types';

const ATTR = 'data-uswds-reviewer';
const FOCUS_ATTR = 'data-uswds-reviewer-focus';
const STYLE_ID = 'uswds-reviewer-style';

const STYLES = `
[${ATTR}="error"] { outline: 3px solid #d83933 !important; outline-offset: 2px !important; }
[${ATTR}="warning"] { outline: 3px dashed #e5a000 !important; outline-offset: 2px !important; }
[${ATTR}="notice"] { outline: 2px dotted #00bde3 !important; outline-offset: 2px !important; }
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
    let components: Element[] = [];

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
      const rank = { error: 0, warning: 1, notice: 2 } as const;
      for (const finding of findings) {
        // An element with several findings is outlined for the most severe one.
        const existing = finding.element.getAttribute(ATTR) as keyof typeof rank | null;
        if (!existing || rank[finding.severity] < rank[existing]) {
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

    function focus(element: Element | undefined) {
      if (!element?.isConnected) return;
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.removeAttribute(FOCUS_ATTR);
      // Force a reflow so the flash animation restarts on repeat clicks.
      void (element as HTMLElement).offsetWidth;
      element.setAttribute(FOCUS_ATTR, '');
    }

    // Respond via sendResponse: returning a Promise from the listener is not supported in every
    // browser. For the asynchronous scan (axe-core is async), returning true keeps the channel open
    // until sendResponse is called.
    browser.runtime.onMessage.addListener((message: PopupMessage, _sender, sendResponse) => {
      switch (message.type) {
        case 'scan':
          scan().then(sendResponse, (error: unknown) => {
            console.error(error);
            sendResponse(null);
          });
          return true;
        case 'focus':
          focus(current[message.index]?.element);
          sendResponse(null);
          break;
        case 'components':
          sendResponse(listComponents());
          break;
        case 'focus-component':
          focus(components[message.index]);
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
