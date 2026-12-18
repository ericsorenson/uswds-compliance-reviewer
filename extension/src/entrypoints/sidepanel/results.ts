/** The results area: the status line, the summary counts and the grouped findings, from the rules and from the AI
 * review. Both kinds of finding use the same markup (findingItem, groupDetails). */
import type { AiFinding } from '../../ai/component-check';
import { aiFix, aiTitle } from '../../lib/ai-info';
import type { FocusResult, PanelMessage, ScanResult } from '../../lib/messages';
import { linkLabel, ruleTitle, splitReference } from '../../lib/rule-info';
import { type Finding, SEVERITY_ORDER, type Severity } from '../../rules/types';
import { element, externalLink, ICONS, requireElement } from './dom';

/** Asks the page to highlight a finding's element; null if the page can't be reached. */
export type Locate = (message: PanelMessage) => Promise<FocusResult | null>;

const clearButton = requireElement<HTMLButtonElement>('#clear');
const summary = requireElement<HTMLElement>('#summary');
const status = requireElement<HTMLDivElement>('#status');
const groupsContainer = requireElement<HTMLElement>('#groups');

/** With this many groups or fewer, every group starts open; otherwise only error groups do. */
const OPEN_ALL_AT_MOST = 2;

// Severity names as people read them; "notice" shows as "to review".
const SEVERITY_WORDS: Record<Severity, (n: number) => string> = {
  error: (n) => (n === 1 ? 'error' : 'errors'),
  warning: (n) => (n === 1 ? 'warning' : 'warnings'),
  notice: () => 'to review',
};

export function showStatus(kind: 'success' | 'info' | 'problem', message: string) {
  status.className = `status ${kind}`;
  status.innerHTML = ICONS[kind];
  status.append(element('span', undefined, message));
  status.hidden = false;
}

export function resetResults() {
  summary.hidden = true;
  status.hidden = true;
  groupsContainer.replaceChildren();
  clearButton.hidden = true;
}

const elementsText = (result: ScanResult) => `${result.uswdsElementCount.toLocaleString()} USWDS elements`;

/** Says the page is clean, as far as the checks that ran can tell. */
export function showClean(result: ScanResult, scope: 'all' | 'rules') {
  showStatus(
    'success',
    scope === 'all'
      ? `No problems found in ${elementsText(result)}.`
      : `The rule checks found no problems in ${elementsText(result)}.`,
  );
}

function setCount(id: string, value: number) {
  const valueEl = requireElement<HTMLElement>(`#${id}`);
  valueEl.textContent = value.toLocaleString();
  valueEl.parentElement?.classList.toggle('has-items', value > 0);
}

/** Fills in the summary counts. AI findings count as notices: they are judgment calls, not rule failures. */
function showCounts(result: ScanResult, aiFindings = 0) {
  const ruleCount = (severity: Severity) => result.findings.filter((f) => f.severity === severity).length;
  setCount('error-count', ruleCount('error'));
  setCount('warning-count', ruleCount('warning'));
  setCount('notice-count', ruleCount('notice') + aiFindings);
  setCount('element-count', result.uswdsElementCount);
  summary.hidden = false;
}

/** Highlights a finding's element on the page and marks the finding as selected in the panel. */
async function showOnPage(item: HTMLLIElement, message: PanelMessage, locate: Locate) {
  for (const el of groupsContainer.querySelectorAll('.finding.selected')) el.classList.remove('selected');
  item.querySelector('.locate-note')?.remove();
  item.classList.add('selected');
  const result = await locate(message);
  const note = !result?.found
    ? 'This element isn’t on the page anymore. Check the page again to refresh the results.'
    : !result.visible
      ? 'This element is hidden right now (for example inside a closed modal, a collapsed accordion or a mobile menu), so it can’t be shown.'
      : null;
  if (note) item.querySelector('.finding-main')?.after(element('p', 'locate-note', note));
}

interface FindingParts {
  explanation: string;
  /** What the "show on page" line says: the element's selector, or which component it is. */
  where: HTMLElement;
  fix: string;
  link?: HTMLAnchorElement;
  /** The message that highlights this finding's element. */
  focus: PanelMessage;
}

/** One finding: a button that shows its element on the page, then what to do about it. */
function findingItem(parts: FindingParts, locate: Locate): HTMLLIElement {
  const item = element('li', 'finding');
  const main = element('button', 'finding-main');
  main.type = 'button';
  main.title = 'Show on page';
  main.addEventListener('click', () => void showOnPage(item, parts.focus, locate));
  const where = element('span', 'selector');
  where.innerHTML = ICONS.locate;
  where.append(parts.where);
  main.append(element('span', 'explanation', parts.explanation), where);
  item.append(main);
  if (parts.fix || parts.link) {
    const fix = element('p', 'fix', parts.fix);
    if (parts.link) fix.append(parts.fix ? ' ' : '', parts.link);
    item.append(fix);
  }
  return item;
}

interface GroupParts {
  className: string;
  icon: string;
  title: HTMLElement;
  countLabel: string;
  items: HTMLLIElement[];
  open: boolean;
}

/** A collapsible group of findings with a title and a count. */
function groupDetails(parts: GroupParts): HTMLDetailsElement {
  const details = element('details', `group ${parts.className}`);
  details.open = parts.open;
  const head = element('summary');
  head.insertAdjacentHTML('beforeend', parts.icon);
  const count = element('span', 'count', String(parts.items.length));
  count.setAttribute('aria-label', parts.countLabel);
  head.append(parts.title, count);
  head.insertAdjacentHTML('beforeend', ICONS.chevron);
  const list = element('ol', 'findings');
  list.append(...parts.items);
  details.append(head, list);
  return details;
}

function ruleFindingItem(finding: Finding, index: number, locate: Locate): HTMLLIElement {
  const code = element('code', undefined, finding.selector);
  code.title = finding.selector;
  const { text, url } = splitReference(finding.suggestedFix);
  return findingItem(
    {
      explanation: finding.explanation,
      where: code,
      fix: text,
      link: url ? externalLink(url, linkLabel(url)) : undefined,
      focus: { type: 'focus', index },
    },
    locate,
  );
}

/** Rule findings grouped by rule: errors first, then larger groups, then by title. */
function ruleGroups(result: ScanResult, locate: Locate): HTMLDetailsElement[] {
  const groups = new Map<string, { severity: Severity; items: HTMLLIElement[] }>();
  result.findings.forEach((finding, index) => {
    const group = groups.get(finding.rule) ?? { severity: finding.severity, items: [] };
    group.items.push(ruleFindingItem(finding, index, locate));
    groups.set(finding.rule, group);
  });
  const sorted = [...groups].sort(
    ([ruleA, a], [ruleB, b]) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      b.items.length - a.items.length ||
      ruleTitle(ruleA).localeCompare(ruleTitle(ruleB)),
  );
  return sorted.map(([rule, { severity, items }]) =>
    groupDetails({
      className: severity,
      icon: ICONS[severity],
      title: element('span', 'group-title', ruleTitle(rule)),
      countLabel: `${items.length} ${SEVERITY_WORDS[severity](items.length)}`,
      items,
      open: severity === 'error' || sorted.length <= OPEN_ALL_AT_MOST,
    }),
  );
}

function aiFindingItem(finding: AiFinding, locate: Locate): HTMLLIElement {
  return findingItem(
    {
      explanation: finding.reason || finding.check.problem,
      where: element('span', 'locate-label', `Show this ${finding.component} on the page`),
      fix: aiFix(finding.check),
      link: externalLink(finding.url, 'USWDS docs', finding.check.guidance.map((g) => g.title).join(' · ')),
      focus: { type: 'focus-component', index: finding.index },
    },
    locate,
  );
}

/** AI findings grouped by check, larger groups first. */
function aiGroups(findings: AiFinding[], locate: Locate): HTMLDetailsElement[] {
  const groups = new Map<string, AiFinding[]>();
  for (const finding of findings) groups.set(finding.check.id, [...(groups.get(finding.check.id) ?? []), finding]);
  return [...groups]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([id, mine]) => {
      const title = element('span', 'group-title', aiTitle(id));
      title.append(element('span', 'ai-tag', 'AI'));
      return groupDetails({
        className: 'notice ai-group',
        icon: ICONS.notice,
        title,
        countLabel: `${mine.length} possible problem${mine.length === 1 ? '' : 's'} found by AI`,
        items: mine.map((f) => aiFindingItem(f, locate)),
        open: groups.size <= OPEN_ALL_AT_MOST,
      });
    });
}

/** Shows the rule findings. With the AI review still to come, a clean result says so only for the rules. */
export function renderRules(result: ScanResult, aiPending: boolean, locate: Locate) {
  resetResults();
  if (result.uswdsElementCount === 0 && result.findings.length === 0) {
    showStatus('info', 'This page doesn’t seem to use USWDS: no elements have USWDS classes (usa-…).');
    return;
  }
  showCounts(result);
  if (result.findings.length === 0) {
    if (aiPending)
      showStatus('info', `The rule checks found no problems in ${elementsText(result)}. The AI review is running now.`);
    else showClean(result, 'all');
    return;
  }
  groupsContainer.replaceChildren(...ruleGroups(result, locate));
  clearButton.hidden = false;
}

/** Adds the AI findings to the rule results, listed after the rules' errors and warnings and ahead of the rules'
 * own notices. */
export function addAiFindings(result: ScanResult, findings: AiFinding[], locate: Locate) {
  if (!findings.length) {
    if (result.findings.length === 0 && result.uswdsElementCount > 0) showClean(result, 'all');
    return;
  }
  status.hidden = true;
  showCounts(result, findings.length);
  const firstRuleNotice = groupsContainer.querySelector('.group.notice:not(.ai-group)');
  for (const group of aiGroups(findings, locate)) groupsContainer.insertBefore(group, firstRuleNotice);
  clearButton.hidden = false;
}
