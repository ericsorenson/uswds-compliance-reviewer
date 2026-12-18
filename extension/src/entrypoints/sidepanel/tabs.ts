/** Talking to the page: which tab is active, injecting the content script, and messaging it. */
import { browser } from 'wxt/browser';
import type { PanelMessage } from '../../lib/messages';

export async function activeTabId(): Promise<number> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id == null) throw new Error('No active tab');
  return tab.id;
}

export async function injectScanner(tabId: number): Promise<void> {
  await browser.scripting.executeScript({ target: { tabId }, files: ['/content-scripts/scanner.js'] });
}

/** Sends a message to the content script in a tab. Every step of a check goes to the tab it started on. */
export async function send<T>(tabId: number, message: PanelMessage): Promise<T> {
  return browser.tabs.sendMessage(tabId, message) as Promise<T>;
}

// The panel can only read a tab after the user clicks the toolbar icon on it (activeTab). The grant ends when the
// page navigates, and a tab the user switches to hasn't been granted yet.
export const NOT_ALLOWED =
  'The extension can read a page only after you click its icon on that page. Click the USWDS Compliance Reviewer icon in the toolbar, then check again. Browser pages such as Settings and New Tab can’t be checked.';
export const isNotAllowed = (error: unknown) =>
  error instanceof Error && /Cannot access|cannot be scripted|Missing host permission/i.test(error.message);
