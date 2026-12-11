import { accordionRule } from './accordion';
import { alertRule } from './alert';
import { runAxe } from './axe';
import { buttonRule } from './button';
import { cardRule } from './card';
import { colorRule } from './color';
import { formLabelRule } from './form-label';
import type { ElementFinding, Rule } from './types';
import { unknownClassRule } from './unknown-class';

export const rules: Rule[] = [
  unknownClassRule,
  alertRule,
  accordionRule,
  buttonRule,
  cardRule,
  colorRule,
  formLabelRule,
];

const SEVERITY_ORDER = { error: 0, warning: 1, notice: 2 } as const;

function byPriority(a: ElementFinding, b: ElementFinding): number {
  const bySeverity = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
  if (bySeverity !== 0) return bySeverity;
  if (a.element === b.element) return 0;
  return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/** Runs the USWDS rules against `root` and returns findings, errors first, then in document order. */
export function runRules(root: ParentNode): ElementFinding[] {
  return rules.flatMap((rule) => rule.check(root)).sort(byPriority);
}

/** Runs the USWDS rules plus the mapped axe-core rules on a whole page. */
export async function scanPage(document: Document): Promise<ElementFinding[]> {
  const own = rules.flatMap((rule) => rule.check(document));
  // axe and the USWDS rules can report the same issue on the same element (a control with no label).
  const axe = (await runAxe(document)).filter(
    (finding) => !own.some((o) => o.rule === finding.rule && o.element === finding.element),
  );
  return [...own, ...axe].sort(byPriority);
}
