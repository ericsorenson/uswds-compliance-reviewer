import { accordionRule } from './accordion';
import { alertRule } from './alert';
import { buttonRule } from './button';
import type { ElementFinding, Rule } from './types';
import { unknownClassRule } from './unknown-class';

export const rules: Rule[] = [unknownClassRule, alertRule, accordionRule, buttonRule];

const SEVERITY_ORDER = { error: 0, warning: 1 } as const;

/** Runs every rule against `root` and returns findings, errors first, then in document order. */
export function runRules(root: ParentNode): ElementFinding[] {
  const findings = rules.flatMap((rule) => rule.check(root));
  return findings.sort((a, b) => {
    const bySeverity = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (bySeverity !== 0) return bySeverity;
    if (a.element === b.element) return 0;
    return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
}
