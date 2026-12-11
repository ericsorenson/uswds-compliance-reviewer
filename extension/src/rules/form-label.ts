import type { ElementFinding, Rule } from './types';

const CONTROLS = '.usa-input, .usa-select, .usa-textarea, .usa-checkbox__input, .usa-radio__input, .usa-range';
const UNLABELED_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image']);

function hasLabelElement(control: Element, root: ParentNode): boolean {
  if (control.closest('label')) return true;
  const id = control.getAttribute('id');
  if (!id) return false;
  return [...root.querySelectorAll('label[for]')].some((label) => label.getAttribute('for') === id);
}

/**
 * USWDS form controls need a real <label>. axe-core also accepts a placeholder, title or aria-label
 * as the accessible name; USWDS doesn't ("Always use a label"; "Avoid placeholder text").
 */
export const formLabelRule: Rule = {
  id: 'form-label',
  check(root) {
    const findings: ElementFinding[] = [];
    for (const control of root.querySelectorAll(CONTROLS)) {
      if (UNLABELED_TYPES.has((control.getAttribute('type') ?? '').toLowerCase())) continue;
      if (hasLabelElement(control, root)) continue;
      const substitute = ['placeholder', 'aria-label', 'title'].find((attr) => control.getAttribute(attr));
      findings.push({
        rule: 'form-input-missing-label',
        severity: 'error',
        element: control,
        explanation: substitute
          ? `This form control has no <label>, only a ${substitute}. USWDS requires a visible label; a ${substitute} disappears or isn't shown to everyone.`
          : 'This form control has no <label>, so users (and screen readers) are not told what to enter.',
        suggestedFix: 'Add <label class="usa-label" for="…"> with a matching id on the control.',
      });
    }
    return findings;
  },
};
