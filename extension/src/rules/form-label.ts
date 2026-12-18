import type { ElementFinding, Rule } from './types';

const CONTROLS = '.usa-input, .usa-select, .usa-textarea, .usa-checkbox__input, .usa-radio__input, .usa-range';
const UNLABELED_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image']);

function hasLabelElement(control: Element, root: ParentNode): boolean {
  if (control.closest('label')) return true;
  const id = control.getAttribute('id');
  if (!id) return false;
  return [...root.querySelectorAll('label[for]')].some((label) => label.getAttribute('for') === id);
}

/** Why each stand-in for a label isn't enough. */
const SUBSTITUTES: Record<string, string> = {
  placeholder: 'placeholder text, which disappears as soon as people start typing',
  'aria-label': 'an aria-label, which screen readers announce but nobody else can see',
  title: 'a title, which appears only on mouse hover, so phone and keyboard users never see it',
};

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
          ? `This form field has no <label>, only ${SUBSTITUTES[substitute]}. USWDS requires a visible label.`
          : 'This form field has no <label>, so people, including screen reader users, aren’t told what to enter.',
        suggestedFix: 'Add <label class="usa-label" for="…"> with a matching id on the field.',
      });
    }
    return findings;
  },
};
