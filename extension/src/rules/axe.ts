import axe from 'axe-core';
import type { ElementFinding, Severity } from './types';

/**
 * The axe-core rules the reviewer runs, and the issue each one reports as. Only rules that map to
 * an issue in the eval's issue list (eval/taxonomy.json) run; general accessibility auditing is
 * axe's own extension's job.
 */
const AXE_RULES: Record<string, { rule: string; severity: Severity }> = {
  label: { rule: 'form-input-missing-label', severity: 'error' },
  'select-name': { rule: 'form-input-missing-label', severity: 'error' },
  'image-alt': { rule: 'image-missing-alt', severity: 'error' },
  'heading-order': { rule: 'skipped-heading-level', severity: 'warning' },
};

/** Condenses axe's "Fix any of the following:\n  ..." summary to one line. */
function summarize(failureSummary: string | undefined): string {
  return (failureSummary ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^Fix (any|all) of the following:$/.test(line))
    .join(' Or: ');
}

export async function runAxe(document: Document): Promise<ElementFinding[]> {
  const results = await axe.run(document, {
    runOnly: { type: 'rule', values: Object.keys(AXE_RULES) },
    resultTypes: ['violations'],
    elementRef: true,
  });
  return results.violations.flatMap((violation) => {
    const mapping = AXE_RULES[violation.id];
    if (!mapping) return [];
    return violation.nodes.flatMap((node) =>
      node.element
        ? [
            {
              rule: mapping.rule,
              severity: mapping.severity,
              element: node.element,
              explanation: `${violation.help} (axe-core: ${violation.id}). ${summarize(node.failureSummary)}`.trim(),
              suggestedFix: `See ${violation.helpUrl}`,
            },
          ]
        : [],
    );
  });
}
