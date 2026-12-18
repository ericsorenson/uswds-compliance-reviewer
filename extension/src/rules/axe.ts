import axe from 'axe-core';
import type { ElementFinding, Severity } from './types';

/**
 * The axe-core rules the reviewer runs, and the issue each one reports as. Only rules that map to
 * an issue in the eval's issue list (eval/taxonomy.json) run; general accessibility auditing is
 * axe's own extension's job.
 */
const AXE_RULES: Record<string, { rule: string; severity: Severity; explanation: string; fix: string }> = {
  label: {
    rule: 'form-input-missing-label',
    severity: 'error',
    explanation:
      'This form field has no label that screen readers can announce, so people using them aren’t told what to enter.',
    fix: 'Add <label class="usa-label" for="…"> with a matching id on the field.',
  },
  'select-name': {
    rule: 'form-input-missing-label',
    severity: 'error',
    explanation:
      'This dropdown has no label that screen readers can announce, so people using them aren’t told what to choose.',
    fix: 'Add <label class="usa-label" for="…"> with a matching id on the dropdown.',
  },
  'image-alt': {
    rule: 'image-missing-alt',
    severity: 'error',
    explanation: 'This image has no alt text, so screen reader users don’t know what it shows.',
    fix: 'Add alt text that says what the image shows, or alt="" if it’s only decoration.',
  },
  'heading-order': {
    rule: 'skipped-heading-level',
    severity: 'warning',
    explanation:
      'This heading skips a level (for example, an h4 right after an h2), which makes the page’s outline confusing for screen reader users.',
    fix: 'Use the next heading level down. If it needs to look different, change its style, not its level.',
  },
};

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
              // Our own wording: axe's messages are written for accessibility specialists.
              explanation: mapping.explanation,
              suggestedFix: `${mapping.fix} See ${violation.helpUrl}`,
            },
          ]
        : [],
    );
  });
}
