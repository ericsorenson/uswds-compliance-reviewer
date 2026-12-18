import { browser } from 'wxt/browser';
import type { AiFinding } from '../../ai/component-check';
import { availability, checkComponents } from '../../ai/nano';
import { checkWithServer, ServerError, type ServerInfo, serverInfo } from '../../ai/server';
import type { ComponentsResult, FocusResult, PanelMessage, ScanResult } from '../../lib/messages';
import { linkLabel, ruleTitle, splitReference } from '../../lib/rule-info';
import { type Finding, SEVERITY_ORDER, type Severity } from '../../rules/types';

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Panel markup is missing ${selector}`);
  return element;
}

const scanButton = requireElement<HTMLButtonElement>('#scan');
const scanLabel = requireElement<HTMLSpanElement>('#scan-label');
const clearButton = requireElement<HTMLButtonElement>('#clear');
const summary = requireElement<HTMLElement>('#summary');
const status = requireElement<HTMLDivElement>('#status');
const groupsContainer = requireElement<HTMLElement>('#groups');
const aiPanel = requireElement<HTMLElement>('#ai');
const aiText = requireElement<HTMLParagraphElement>('#ai-text');
const aiToggle = requireElement<HTMLInputElement>('#ai-enabled');
const aiStatus = requireElement<HTMLSpanElement>('#ai-status');
const aiProgress = requireElement<HTMLProgressElement>('#ai-progress');
const aiBadge = requireElement<HTMLSpanElement>('#ai-badge');
const aiEngineRow = requireElement<HTMLDivElement>('#ai-engine-row');
const aiEngine = requireElement<HTMLSelectElement>('#ai-engine');

// Static, trusted SVG markup (never page content).
const ICONS = {
  error:
    '<svg class="severity" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="M10 5.5v5.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.3" r="1.3" fill="#fff"/></svg>',
  warning:
    '<svg class="severity" viewBox="0 0 20 20" aria-hidden="true"><path d="M8.3 2.6a2 2 0 0 1 3.4 0l7.1 12.4A2 2 0 0 1 17.1 18H2.9a2 2 0 0 1-1.7-3L8.3 2.6Z" fill="currentColor"/><path d="M10 7v4.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.6" r="1.25" fill="#fff"/></svg>',
  notice:
    '<svg class="severity" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="M10 9v5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="6.2" r="1.3" fill="#fff"/></svg>',
  chevron: '<svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>',
  locate:
    '<svg class="locate" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5"/><path d="M8 1v2.5M8 12.5V15M1 8h2.5M12.5 8H15"/></svg>',
  success:
    '<svg class="status-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="m6 10.2 2.7 2.7L14 7.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  info: '<svg class="status-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 9v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="6.2" r="1.2" fill="currentColor"/></svg>',
  problem:
    '<svg class="status-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="M10 5.5v5.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.3" r="1.3" fill="#fff"/></svg>',
} as const;

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

async function activeTabId(): Promise<number> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id == null) throw new Error('No active tab');
  return tab.id;
}

/** Sends a message to the content script in a tab. Every step of a check goes to the tab it started on. */
async function send<T>(tabId: number, message: PanelMessage): Promise<T> {
  return browser.tabs.sendMessage(tabId, message) as Promise<T>;
}

function showStatus(kind: 'success' | 'info' | 'problem', message: string) {
  status.className = `status ${kind}`;
  status.innerHTML = ICONS[kind];
  status.append(element('span', undefined, message));
  status.hidden = false;
}

function resetResults() {
  summary.hidden = true;
  status.hidden = true;
  groupsContainer.replaceChildren();
  clearButton.hidden = true;
}

/** Highlights a finding's element on the page and marks the finding as selected in the panel. */
async function showOnPage(item: HTMLLIElement, message: PanelMessage) {
  for (const el of groupsContainer.querySelectorAll('.finding.selected')) el.classList.remove('selected');
  item.querySelector('.locate-note')?.remove();
  item.classList.add('selected');
  const result = scannedTab === null ? null : await send<FocusResult>(scannedTab, message).catch(() => null);
  const note = !result?.found
    ? 'This element isn’t on the page anymore. Check the page again to refresh the results.'
    : !result.visible
      ? 'This element is hidden right now (for example inside a closed modal, a collapsed accordion or a mobile menu), so it can’t be shown.'
      : null;
  if (note) item.querySelector('.finding-main')?.after(element('p', 'locate-note', note));
}

function renderFinding(finding: Finding, index: number): HTMLLIElement {
  const item = element('li', 'finding');

  const main = element('button', 'finding-main');
  main.type = 'button';
  main.title = 'Show on page';
  main.addEventListener('click', () => void showOnPage(item, { type: 'focus', index }));
  main.append(element('span', 'explanation', finding.explanation));
  const selector = element('span', 'selector');
  selector.innerHTML = ICONS.locate;
  const code = element('code', undefined, finding.selector);
  code.title = finding.selector;
  selector.append(code);
  main.append(selector);
  item.append(main);

  const { text, url } = splitReference(finding.suggestedFix);
  if (text || url) {
    const fix = element('p', 'fix', text);
    if (url) {
      const link = element('a', undefined, `${linkLabel(url)} ↗`);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noreferrer';
      fix.append(text ? ' ' : '', link);
    }
    item.append(fix);
  }
  return item;
}

// Severity names as people read them; "notice" shows as "to review".
const SEVERITY_WORDS: Record<Severity, (n: number) => string> = {
  error: (n) => (n === 1 ? 'error' : 'errors'),
  warning: (n) => (n === 1 ? 'warning' : 'warnings'),
  notice: () => 'to review',
};

interface Group {
  rule: string;
  severity: Severity;
  items: { finding: Finding; index: number }[];
}

function groupFindings(findings: Finding[]): Group[] {
  const groups = new Map<string, Group>();
  findings.forEach((finding, index) => {
    const group = groups.get(finding.rule) ?? { rule: finding.rule, severity: finding.severity, items: [] };
    group.items.push({ finding, index });
    groups.set(finding.rule, group);
  });
  return [...groups.values()].sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      b.items.length - a.items.length ||
      ruleTitle(a.rule).localeCompare(ruleTitle(b.rule)),
  );
}

function renderGroup(group: Group, open: boolean): HTMLDetailsElement {
  const details = element('details', `group ${group.severity}`);
  details.open = open;
  const head = element('summary');
  head.insertAdjacentHTML('beforeend', ICONS[group.severity]);
  head.append(element('span', 'group-title', ruleTitle(group.rule)));
  const count = element('span', 'count', String(group.items.length));
  count.setAttribute('aria-label', `${group.items.length} ${SEVERITY_WORDS[group.severity](group.items.length)}`);
  head.append(count);
  head.insertAdjacentHTML('beforeend', ICONS.chevron);
  const list = element('ol', 'findings');
  list.append(...group.items.map(({ finding, index }) => renderFinding(finding, index)));
  details.append(head, list);
  return details;
}

function setCount(id: string, value: number) {
  const valueEl = requireElement<HTMLElement>(`#${id}`);
  valueEl.textContent = value.toLocaleString();
  valueEl.parentElement?.classList.toggle('has-items', value > 0);
}

const ruleCount = (result: ScanResult, severity: Severity) =>
  result.findings.filter((f) => f.severity === severity).length;
const elementsText = (result: ScanResult) => `${result.uswdsElementCount.toLocaleString()} USWDS elements`;

/** Shows the rule findings. With the AI review still to come, a clean result says so only for the rules. */
function render(result: ScanResult, aiPending: boolean) {
  resetResults();
  if (result.uswdsElementCount === 0 && result.findings.length === 0) {
    showStatus('info', 'This page doesn’t seem to use USWDS: no elements have USWDS classes (usa-…).');
    return;
  }
  setCount('error-count', ruleCount(result, 'error'));
  setCount('warning-count', ruleCount(result, 'warning'));
  setCount('notice-count', ruleCount(result, 'notice'));
  setCount('element-count', result.uswdsElementCount);
  summary.hidden = false;

  if (result.findings.length === 0) {
    showStatus(
      aiPending ? 'info' : 'success',
      aiPending
        ? `The rule checks found no problems in ${elementsText(result)}. The AI review is running now.`
        : `No problems found in ${elementsText(result)}.`,
    );
    return;
  }
  const groups = groupFindings(result.findings);
  // Errors start open; with only a couple of groups, everything does.
  groupsContainer.replaceChildren(
    ...groups.map((group) => renderGroup(group, group.severity === 'error' || groups.length <= 2)),
  );
  clearButton.hidden = false;
}

function setScanning(scanning: boolean) {
  scanButton.disabled = scanning;
  scanButton.classList.toggle('scanning', scanning);
  scanLabel.textContent = scanning ? 'Checking…' : 'Check this page';
}

async function injectScanner(tabId: number) {
  await browser.scripting.executeScript({
    target: { tabId },
    files: ['/content-scripts/scanner.js'],
  });
}

// The panel can only read a tab after the user clicks the toolbar icon on it (activeTab). The grant ends when the
// page navigates, and a tab the user switches to hasn't been granted yet.
const NOT_ALLOWED =
  'The extension can read a page only after you click its icon on that page. Click the USWDS Compliance Reviewer icon in the toolbar, then check again. Browser pages such as Settings and New Tab can’t be checked.';
const isNotAllowed = (error: unknown) =>
  error instanceof Error && /Cannot access|cannot be scripted|Missing host permission/i.test(error.message);

// The panel stays open across tabs and page loads; results always belong to the tab that was scanned.
let scannedTab: number | null = null;

function forgetResults() {
  scannedTab = null;
  resetResults();
  aiStatus.textContent = '';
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
    render(result, withAi);
    if (withAi) {
      const findings = await runAi(tab);
      if (scannedTab !== tab) return; // The user moved on; these results were cleared.
      if (findings) addAiFindings(result, findings);
      else if (result.findings.length === 0 && result.uswdsElementCount > 0)
        // The AI review failed (its box says why): don't leave "the AI review is running now" on screen.
        showStatus('success', `The rule checks found no problems in ${elementsText(result)}.`);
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

// AI review of component content (D24, D26), run after the rules by the same button: Gemini Nano through Chrome's
// Prompt API, or the local reviewer API (`uv run reviewer-api`), both with each component's USWDS guidance and
// worked examples in the prompt. Hidden when neither is available (for example Firefox without the local server).

// Short titles for the judgment issues the check reports (taxonomy.json, D17).
const AI_TITLES: Record<string, string> = {
  'button-for-navigation': 'Button that goes to another page',
  'button-label-unclear': 'Unclear button text',
  'vague-link-text': 'Link text doesn’t say where it goes',
  'link-for-action': 'Link that does an action',
  'alert-wrong-severity': 'Alert type doesn’t fit the message',
  'alert-for-static-content': 'Alert used for content that isn’t urgent',
  'alert-type-not-in-text': 'Alert type shown only by color and icon',
  'alert-message-unhelpful': 'Unhelpful alert message',
  'card-misused': 'Card used where something else fits better',
  'accordion-hides-critical-content': 'Accordion hides content everyone needs',
  'accordion-too-little-content': 'Accordion with too little content',
  'modal-misused': 'Modal that interrupts when it doesn’t need to',
};

// What to do about each AI finding. Display only: the check descriptions the model sees (rag-prompts.json) stay as
// they were evaluated (D24).
const AI_FIXES: Record<string, string> = {
  'button-for-navigation': 'Use a link (<a href>) to go to another page. Buttons are for actions.',
  'button-label-unclear':
    'Start the button text with a verb that says what happens, such as “File a complaint” instead of “Submit”.',
  'vague-link-text':
    'Write link text that makes sense on its own, such as “Read the eligibility rules” instead of “Click here”.',
  'link-for-action':
    'Use a <button> for actions such as submitting, deleting or opening something. Links are for going to another page.',
  'alert-wrong-severity': 'Choose the alert type that matches the message: success, info, warning, error or emergency.',
  'alert-for-static-content':
    'Alerts are for timely, important messages. For background information that’s always there, use a summary box or plain text.',
  'alert-type-not-in-text':
    'Start the alert text with a word that names its type, such as “Error” or “Warning”, so people who can’t see the color or icon still know.',
  'alert-message-unhelpful':
    'Say what happened and what to do next, in plain words, without blaming the reader or showing error codes.',
  'card-misused':
    'Use cards for a group of related items people choose between. For rows of data use a table, for one call to action use a button, and for text read in order use plain text.',
  'accordion-hides-critical-content':
    'Show information most people need, such as requirements or deadlines, on the page instead of inside a closed accordion.',
  'accordion-too-little-content':
    'Show this content on the page instead. An accordion adds clicks here without saving space.',
  'modal-misused':
    'Use a modal only when people must respond before going on. Show success and error messages in an alert, put steps on their own pages, and link to other sites without a warning pop-up.',
};

function renderAiFinding(finding: AiFinding): HTMLLIElement {
  const item = element('li', 'finding');
  const main = element('button', 'finding-main');
  main.type = 'button';
  main.title = 'Show on page';
  main.addEventListener('click', () => void showOnPage(item, { type: 'focus-component', index: finding.index }));
  main.append(element('span', 'explanation', finding.reason || finding.check.problem));
  const locate = element('span', 'selector');
  locate.innerHTML = ICONS.locate;
  locate.append(element('span', 'locate-label', `Show this ${finding.component} on the page`));
  main.append(locate);
  item.append(main);
  const fix = element('p', 'fix', `${AI_FIXES[finding.check.id] ?? finding.check.problem} `);
  const link = element('a', undefined, 'USWDS docs ↗');
  link.href = finding.url;
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.title = finding.check.guidance.map((g) => g.title).join(' · ');
  fix.append(link);
  item.append(fix);
  return item;
}

function renderAiGroups(findings: AiFinding[]): HTMLDetailsElement[] {
  const groups = new Map<string, AiFinding[]>();
  for (const finding of findings) groups.set(finding.check.id, [...(groups.get(finding.check.id) ?? []), finding]);
  return [...groups]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([id, mine]) => {
      const details = element('details', 'group notice ai-group');
      details.open = groups.size <= 3;
      const head = element('summary');
      head.insertAdjacentHTML('beforeend', ICONS.notice);
      const title = element('span', 'group-title', AI_TITLES[id] ?? id);
      title.append(element('span', 'ai-tag', 'AI'));
      const count = element('span', 'count', String(mine.length));
      count.setAttribute('aria-label', `${mine.length} possible problem${mine.length === 1 ? '' : 's'} found by AI`);
      head.append(title, count);
      head.insertAdjacentHTML('beforeend', ICONS.chevron);
      const list = element('ol', 'findings');
      list.append(...mine.map(renderAiFinding));
      details.append(head, list);
      return details;
    });
}

/** Adds the AI findings to the rule results: counted as notices (they are judgment calls, not rule failures) and
 * listed after the rules' errors and warnings, ahead of the rules' own notices. */
function addAiFindings(result: ScanResult, findings: AiFinding[]) {
  if (!findings.length) {
    if (result.findings.length === 0 && result.uswdsElementCount > 0)
      showStatus('success', `No problems found in ${elementsText(result)}.`);
    return;
  }
  status.hidden = true;
  setCount('error-count', ruleCount(result, 'error'));
  setCount('warning-count', ruleCount(result, 'warning'));
  setCount('notice-count', ruleCount(result, 'notice') + findings.length);
  setCount('element-count', result.uswdsElementCount);
  summary.hidden = false;
  const firstRuleNotice = groupsContainer.querySelector('.group.notice:not(.ai-group)');
  for (const group of renderAiGroups(findings)) groupsContainer.insertBefore(group, firstRuleNotice);
  clearButton.hidden = false;
}

const NANO_TEXT = 'Uses Gemini Nano, built into Chrome. The page’s code never leaves your computer.';
let server: ServerInfo | null = null;
const usingServer = () => aiEngine.value === 'server' && server !== null;

function showEngine() {
  aiBadge.textContent = usingServer() ? 'Local AI · beta' : 'On-device AI · beta';
  aiText.textContent = usingServer()
    ? `Uses ${server?.model.replace(/^(ollama|lmstudio):/, '')} on the reviewer server on this computer. The page’s code isn’t sent to the internet.`
    : NANO_TEXT;
}

async function setUpAi() {
  const [state, info] = await Promise.all([availability(), serverInfo()]);
  server = info;
  const nanoUsable = state !== 'unsupported' && state !== 'unavailable';
  if (!nanoUsable && !server) {
    if (state === 'unsupported') return;
    aiPanel.hidden = false;
    aiText.textContent =
      'AI review isn’t available on this computer. Chrome’s built-in model needs 22 GB of free disk space and either a graphics card with more than 4 GB of memory or 16 GB of RAM. Developers can run the reviewer server instead (uv run reviewer-api).';
    aiToggle.checked = false;
    aiToggle.disabled = true;
    return;
  }
  aiPanel.hidden = false;
  aiEngine.value = server ? 'server' : 'nano';
  aiEngineRow.hidden = !(server && nanoUsable);
  aiEngine.addEventListener('change', showEngine);
  showEngine();
  if (nanoUsable && state !== 'available' && !server)
    aiStatus.textContent =
      'The first AI review downloads Chrome’s model. It needs a few GB and can take several minutes.';
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const aiReady = () => !aiPanel.hidden && aiToggle.checked && !aiToggle.disabled;

/** Runs the AI review on the scanned tab. Reports progress and errors in the AI section; null if it failed, so the
 * rule results stay as they are. */
async function runAi(tab: number): Promise<AiFinding[] | null> {
  aiProgress.hidden = false;
  aiProgress.removeAttribute('value');
  aiStatus.textContent = 'Starting the AI review…';
  try {
    const { components, total } = await send<ComponentsResult>(tab, { type: 'components' });
    if (!components.length) {
      aiStatus.textContent = 'The AI review found no buttons, links, alerts, cards, accordions or modals on this page.';
      return [];
    }
    const progress = {
      onDownload: (fraction: number) => {
        aiProgress.value = fraction;
        aiStatus.textContent = `Downloading the model… ${Math.round(fraction * 100)}%`;
      },
      onComponent: (done: number, count: number) => {
        aiProgress.value = done / count;
        aiStatus.textContent = `AI is reviewing component ${Math.min(done + 1, count)} of ${count}…`;
      },
    };
    const result = usingServer()
      ? await checkWithServer(components, progress)
      : await checkComponents(components, progress);
    const skipped =
      total > result.checked ? ` To keep it quick, it reviewed the first ${result.checked} of ${total}.` : '';
    const failed = result.failed ? ` ${plural(result.failed, 'component')} couldn’t be reviewed.` : '';
    aiStatus.textContent = `AI review done: ${plural(result.findings.length, 'possible problem')} in ${plural(result.checked, 'component')} (${plural(Math.round(result.seconds), 'second')}).${skipped}${failed}`;
    return result.findings;
  } catch (error) {
    console.error(error);
    aiStatus.textContent =
      error instanceof ServerError
        ? error.message
        : `The AI review didn’t finish: ${error instanceof Error ? error.message : String(error)}`;
    return null;
  } finally {
    aiProgress.hidden = true;
  }
}

void setUpAi();
