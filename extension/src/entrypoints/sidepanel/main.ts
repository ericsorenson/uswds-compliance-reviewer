/** The side panel's wiring: the Check and Clear buttons, and keeping results tied to the tab they came from. The
 * parts live in results.ts (what's shown), ai-panel.ts (the AI review) and tabs.ts (talking to the page). */
import { browser } from 'wxt/browser';
import type { FocusResult, ScanResult } from '../../lib/messages';
import { aiReady, clearAiStatus, runAi, setUpAi } from './ai-panel';
import { requireElement } from './dom';
import { addAiFindings, type Locate, renderRules, resetResults, showClean, showStatus } from './results';
import { activeTabId, injectScanner, isNotAllowed, NOT_ALLOWED, send } from './tabs';

const scanButton = requireElement<HTMLButtonElement>('#scan');
const scanLabel = requireElement<HTMLSpanElement>('#scan-label');
const clearButton = requireElement<HTMLButtonElement>('#clear');

// The panel stays open across tabs and page loads; results always belong to the tab that was checked.
let scannedTab: number | null = null;

const locate: Locate = async (message) =>
  scannedTab === null ? null : send<FocusResult>(scannedTab, message).catch(() => null);

function forgetResults() {
  scannedTab = null;
  resetResults();
  clearAiStatus();
}

function setScanning(scanning: boolean) {
  scanButton.disabled = scanning;
  scanButton.classList.toggle('scanning', scanning);
  scanLabel.textContent = scanning ? 'Checking…' : 'Check this page';
}

browser.tabs.onActivated.addListener(async () => {
  if (scannedTab !== null && (await activeTabId().catch(() => null)) !== scannedTab) forgetResults();
});
browser.tabs.onUpdated.addListener((tabId, change) => {
  if (tabId === scannedTab && change.status === 'loading') forgetResults();
});

scanButton.addEventListener('click', async () => {
  setScanning(true);
  forgetResults();
  try {
    const tab = await activeTabId();
    await injectScanner(tab);
    const result = await send<ScanResult | null>(tab, { type: 'scan' });
    if (!result) throw new Error('The scan failed in the page');
    scannedTab = tab;
    // Rules first (instant), then the AI review, whose findings join the same list and counts.
    const withAi = aiReady();
    renderRules(result, withAi, locate);
    if (withAi) {
      const findings = await runAi(tab);
      if (scannedTab !== tab) return; // The user moved on; these results were cleared.
      if (findings) addAiFindings(result, findings, locate);
      else if (result.findings.length === 0 && result.uswdsElementCount > 0)
        // The AI review failed (its box says why): don't leave "the AI review is running now" on screen.
        showClean(result, 'rules');
    }
  } catch (error) {
    console.error(error);
    showStatus(
      'problem',
      isNotAllowed(error)
        ? NOT_ALLOWED
        : 'Something went wrong while checking this page. Reload the page and try again.',
    );
  } finally {
    setScanning(false);
  }
});

clearButton.addEventListener('click', async () => {
  // Clear the panel even if the page can't be reached any more (it navigated, or the tab closed).
  if (scannedTab !== null) await send(scannedTab, { type: 'clear' }).catch(console.error);
  resetResults();
});

void setUpAi();
