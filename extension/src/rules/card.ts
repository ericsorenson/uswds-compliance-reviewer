import type { ElementFinding, Rule } from './types';

export const cardRule: Rule = {
  id: 'card-structure',
  check(root) {
    const findings: ElementFinding[] = [];
    for (const card of root.querySelectorAll('.usa-card')) {
      if (!card.querySelector(':scope > .usa-card__container')) {
        findings.push({
          rule: 'card-missing-container',
          severity: 'error',
          element: card,
          explanation:
            'This card has no direct child with class "usa-card__container", so it gets no card border, padding or layout.',
          suggestedFix:
            'Wrap the card content in <div class="usa-card__container">, containing usa-card__header, usa-card__media, usa-card__body and usa-card__footer as needed.',
        });
      }
    }
    return findings;
  },
};
