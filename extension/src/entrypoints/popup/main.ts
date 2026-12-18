import { browser } from 'wxt/browser';
import type { AiFinding } from '../../ai/component-check';
import { availability, checkComponents } from '../../ai/nano';
import { checkWithServer, SERVER_URL, type ServerInfo, serverInfo } from '../../ai/server';
import type { ComponentsResult, PopupMessage, ScanResult } from '../../lib/messages';
import { linkLabel, ruleTitle, splitReference } from '../../lib/rule-info';
import type { Finding, Severity } from '../../rules/types';

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Popup markup is missing ${selector}`);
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
const aiButton = requireElement<HTMLButtonElement>('#ai-check');
const aiStatus = requireElement<HTMLSpanElement>('#ai-status');
const aiProgress = requireElement<HTMLProgressElement>('#ai-progress');
const aiBadge = requireElement<HTMLSpanElement>('#ai-badge');
const aiEngineRow = requireElement<HTMLDivElement>('#ai-engine-row');
const aiEngine = requireElement<HTMLSelectElement>('#ai-engine');
const aiResults = element('div', 'ai-results');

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

async function send<T>(message: PopupMessage): Promise<T> {
  return browser.tabs.sendMessage(await activeTabId(), message) as Promise<T>;
}

function showStatus(kind: 'success' | 'info' | 'problem', message: string) {
  status.className = `status ${kind}`;
  status.innerHTML = ICONS[kind];
  status.append(element('span', undefined, message));
  status.hidden = false;
}

function resetResults() {
  aiResults.remove();
  aiResults.replaceChildren();
  summary.hidden = true;
  status.hidden = true;
  groupsContainer.replaceChildren();
  clearButton.hidden = true;
}

function renderFinding(finding: Finding, index: number): HTMLLIElement {
  const item = element('li', 'finding');

  const main = element('button', 'finding-main');
  main.type = 'button';
  main.title = 'Show on page';
  main.addEventListener('click', () => void send({ type: 'focus', index }));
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
  const rank: Record<Severity, number> = { error: 0, warning: 1, notice: 2 };
  return [...groups.values()].sort(
    (a, b) =>
      rank[a.severity] - rank[b.severity] ||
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
  count.setAttribute('aria-label', `${group.items.length} ${group.severity}${group.items.length === 1 ? '' : 's'}`);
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

function render(result: ScanResult) {
  resetResults();
  if (result.uswdsElementCount === 0 && result.findings.length === 0) {
    showStatus('info', 'No USWDS components found on this page.');
    return;
  }
  const count = (severity: Severity) => result.findings.filter((f) => f.severity === severity).length;
  setCount('error-count', count('error'));
  setCount('warning-count', count('warning'));
  setCount('notice-count', count('notice'));
  setCount('element-count', result.uswdsElementCount);
  summary.hidden = false;

  if (result.findings.length === 0) {
    showStatus('success', `No problems found in ${result.uswdsElementCount.toLocaleString()} USWDS elements.`);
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
  scanLabel.textContent = scanning ? 'Scanning…' : 'Scan this page';
}

async function injectScanner() {
  await browser.scripting.executeScript({
    target: { tabId: await activeTabId() },
    files: ['/content-scripts/scanner.js'],
  });
}

scanButton.addEventListener('click', async () => {
  setScanning(true);
  resetResults();
  try {
    await injectScanner();
    const result = await send<ScanResult | null>({ type: 'scan' });
    if (!result) throw new Error('The scan failed in the page');
    render(result);
  } catch (error) {
    console.error(error);
    showStatus(
      'problem',
      'This page can’t be scanned. Browsers block extensions on internal pages (settings, new tab, extension stores).',
    );
  } finally {
    setScanning(false);
  }
});

clearButton.addEventListener('click', async () => {
  await send({ type: 'clear' });
  resetResults();
});

// AI check of component content (D24, D26): Gemini Nano through Chrome's Prompt API, or the local reviewer API
// (`uv run reviewer-api`), both with each component's USWDS guidance and worked examples in the prompt. Hidden
// when neither is available (for example Firefox without the local server).

// Short titles for the judgment issues the check reports (taxonomy.json, D17).
const AI_TITLES: Record<string, string> = {
  'button-for-navigation': 'Button used for navigation',
  'button-label-unclear': 'Unclear button label',
  'vague-link-text': 'Vague link text',
  'link-for-action': 'Link used for an action',
  'alert-wrong-severity': 'Alert type doesn’t fit the message',
  'alert-for-static-content': 'Alert used for static content',
  'alert-type-not-in-text': 'Alert text doesn’t name its type',
  'alert-message-unhelpful': 'Unhelpful alert message',
  'card-misused': 'Card used where another pattern fits',
  'accordion-hides-critical-content': 'Accordion hides content everyone needs',
  'accordion-too-little-content': 'Accordion with too little content',
  'modal-misused': 'Modal used where a less disruptive pattern fits',
};

function renderAiFinding(finding: AiFinding): HTMLLIElement {
  const item = element('li', 'finding');
  const main = element('button', 'finding-main');
  main.type = 'button';
  main.title = 'Show on page';
  main.addEventListener('click', () => void send({ type: 'focus-component', index: finding.index }));
  main.append(element('span', 'explanation', finding.reason || finding.check.problem));
  item.append(main);
  const fix = element('p', 'fix', `${finding.check.problem} `);
  const link = element('a', undefined, 'USWDS docs ↗');
  link.href = finding.url;
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.title = finding.check.guidance.map((g) => g.title).join(' · ');
  fix.append(link);
  item.append(fix);
  return item;
}

function renderAiResults(findings: AiFinding[]) {
  aiResults.replaceChildren();
  const groups = new Map<string, AiFinding[]>();
  for (const finding of findings) groups.set(finding.check.id, [...(groups.get(finding.check.id) ?? []), finding]);
  for (const [id, mine] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
    const details = element('details', 'group notice');
    details.open = groups.size <= 3;
    const head = element('summary');
    head.insertAdjacentHTML('beforeend', ICONS.notice);
    const title = element('span', 'group-title', AI_TITLES[id] ?? id);
    title.append(element('span', 'ai-tag', 'AI'));
    head.append(title, element('span', 'count', String(mine.length)));
    head.insertAdjacentHTML('beforeend', ICONS.chevron);
    const list = element('ol', 'findings');
    list.append(...mine.map(renderAiFinding));
    details.append(head, list);
    aiResults.append(details);
  }
  groupsContainer.prepend(aiResults);
}

const NANO_TEXT =
  'Gemini Nano, built into Chrome, reads each button, link, alert, card, accordion and modal and checks it against the USWDS guidance. Nothing leaves your computer.';
let server: ServerInfo | null = null;

function showEngine() {
  const useServer = aiEngine.value === 'server' && server;
  aiBadge.textContent = useServer ? 'Local AI · beta' : 'On-device AI · beta';
  aiText.textContent = useServer
    ? `The reviewer server on this computer (${server?.model}) reads each button, link, alert, card, accordion and modal and checks it against the USWDS guidance. Markup goes only to ${SERVER_URL}.`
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
      'Chrome’s built-in model isn’t available on this computer. It needs 22 GB of free disk and a GPU with more than 4 GB of memory, or 16 GB of RAM. Or start the local reviewer server (uv run reviewer-api).';
    aiButton.disabled = true;
    return;
  }
  aiPanel.hidden = false;
  aiEngine.value = server ? 'server' : 'nano';
  aiEngineRow.hidden = !(server && nanoUsable);
  aiEngine.addEventListener('change', showEngine);
  showEngine();
  if (nanoUsable && state !== 'available' && !server)
    aiStatus.textContent = 'The first check downloads the model (a few GB).';
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

aiButton.addEventListener('click', async () => {
  aiButton.disabled = true;
  aiResults.remove();
  aiProgress.hidden = false;
  aiProgress.removeAttribute('value');
  aiStatus.textContent = 'Starting…';
  try {
    await injectScanner();
    const { components, total } = await send<ComponentsResult>({ type: 'components' });
    if (!components.length) {
      aiStatus.textContent = 'No buttons, links, alerts, cards, accordions or modals on this page.';
      return;
    }
    const progress = {
      onDownload: (fraction: number) => {
        aiProgress.value = fraction;
        aiStatus.textContent = `Downloading the model… ${Math.round(fraction * 100)}%`;
      },
      onComponent: (done: number, count: number) => {
        aiProgress.value = done / count;
        aiStatus.textContent = `Checking ${Math.min(done + 1, count)} of ${count}…`;
      },
    };
    const result =
      aiEngine.value === 'server' && server
        ? await checkWithServer(components, progress)
        : await checkComponents(components, progress);
    const skipped = total > result.checked ? ` (the first ${result.checked} of ${total})` : '';
    const failed = result.failed ? `, ${result.failed} couldn’t be checked` : '';
    aiStatus.textContent = `Checked ${plural(result.checked, 'component')}${skipped} in ${result.seconds.toFixed(0)} s: ${plural(result.findings.length, 'possible problem')}${failed}.`;
    renderAiResults(result.findings);
  } catch (error) {
    console.error(error);
    aiStatus.textContent =
      error instanceof Error && /Cannot access|cannot be scripted/i.test(error.message)
        ? 'This page can’t be checked.'
        : error instanceof TypeError && aiEngine.value === 'server'
          ? 'The local server isn’t answering. Is `uv run reviewer-api` still running?'
          : `The check failed: ${error instanceof Error ? error.message : String(error)}`;
  } finally {
    aiProgress.hidden = true;
    aiButton.disabled = false;
  }
});

void setUpAi();
