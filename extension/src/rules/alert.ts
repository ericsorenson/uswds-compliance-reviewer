import type { ElementFinding, Rule } from './types';

const VARIANTS = ['info', 'warning', 'error', 'success', 'emergency'].map((v) => `usa-alert--${v}`);

export const alertRule: Rule = {
  id: 'alert-structure',
  check(root) {
    const findings: ElementFinding[] = [];
    for (const alert of root.querySelectorAll('.usa-alert')) {
      if (!alert.querySelector(':scope > .usa-alert__body')) {
        findings.push({
          rule: 'alert-missing-body',
          severity: 'error',
          element: alert,
          explanation:
            'This alert has no direct child with class "usa-alert__body", so its content is not laid out or styled as an alert.',
          suggestedFix:
            'Wrap the alert content in <div class="usa-alert__body">, with the message in <p class="usa-alert__text">.',
        });
      }
      if (!VARIANTS.some((variant) => alert.classList.contains(variant))) {
        findings.push({
          rule: 'alert-missing-variant',
          severity: 'warning',
          element: alert,
          explanation: 'This alert has no type modifier, so it gets no color or icon to tell users how urgent it is.',
          suggestedFix: `Add one of: ${VARIANTS.join(', ')}.`,
        });
      }
    }
    return findings;
  },
};
