import { browser } from 'wxt/browser';
import type { PopupMessage, ScanResult } from '../../lib/messages';
import type { Finding } from '../../rules/types';

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Popup markup is missing ${selector}`);
  return element;
}

const scanButton = requireElement<HTMLButtonElement>('#scan');
const clearButton = requireElement<HTMLButtonElement>('#clear');
const status = requireElement<HTMLParagraphElement>('#status');
const list = requireElement<HTMLOListElement>('#findings');

async function activeTabId(): Promise<number> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id == null) throw new Error('No active tab');
  return tab.id;
}

async function send<T>(message: PopupMessage): Promise<T> {
  return browser.tabs.sendMessage(await activeTabId(), message) as Promise<T>;
}

function renderFinding(finding: Finding, index: number): HTMLLIElement {
  const item = document.createElement('li');
  item.className = `finding ${finding.severity}`;

  const button = document.createElement('button');
  button.type = 'button';
  button.title = 'Show on page';
  button.addEventListener('click', () => void send({ type: 'focus', index }));

  const heading = document.createElement('span');
  heading.className = 'rule';
  heading.textContent = `${finding.severity === 'error' ? 'Error' : 'Warning'}: ${finding.rule}`;

  const explanation = document.createElement('span');
  explanation.className = 'explanation';
  explanation.textContent = finding.explanation;

  const fix = document.createElement('span');
  fix.className = 'fix';
  fix.textContent = finding.suggestedFix;

  const selector = document.createElement('code');
  selector.textContent = finding.selector;

  button.append(heading, explanation, fix, selector);
  item.append(button);
  return item;
}

function render(result: ScanResult) {
  const errors = result.findings.filter((f) => f.severity === 'error').length;
  const warnings = result.findings.length - errors;
  if (result.uswdsElementCount === 0) {
    status.textContent = 'No USWDS components found on this page.';
  } else if (result.findings.length === 0) {
    status.textContent = `No problems found in ${result.uswdsElementCount} USWDS elements.`;
  } else {
    status.textContent = `${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'} in ${result.uswdsElementCount} USWDS elements.`;
  }
  list.replaceChildren(...result.findings.map(renderFinding));
  clearButton.hidden = result.findings.length === 0;
}

scanButton.addEventListener('click', async () => {
  scanButton.disabled = true;
  status.textContent = 'Scanning…';
  list.replaceChildren();
  try {
    const tabId = await activeTabId();
    await browser.scripting.executeScript({
      target: { tabId },
      files: ['/content-scripts/scanner.js'],
    });
    const result = await send<ScanResult | null>({ type: 'scan' });
    if (!result) throw new Error('The scan failed in the page');
    render(result);
  } catch (error) {
    console.error(error);
    status.textContent =
      'This page can’t be scanned. Browsers block extensions on internal pages (settings, new tab, extension stores).';
    clearButton.hidden = true;
  } finally {
    scanButton.disabled = false;
  }
});

clearButton.addEventListener('click', async () => {
  await send({ type: 'clear' });
  list.replaceChildren();
  status.textContent = '';
  clearButton.hidden = true;
});
