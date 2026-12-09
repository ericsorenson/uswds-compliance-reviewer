import type { ElementFinding, Rule } from './types';

const INPUT_BUTTON_TYPES = new Set(['button', 'submit', 'reset']);

export const buttonRule: Rule = {
  id: 'button-element',
  check(root) {
    const findings: ElementFinding[] = [];
    for (const element of root.querySelectorAll('.usa-button')) {
      const tag = element.localName;
      if (tag === 'button') continue;
      if (tag === 'input' && INPUT_BUTTON_TYPES.has((element as HTMLInputElement).type)) continue;
      if (tag === 'a') {
        if (!element.hasAttribute('href')) {
          findings.push({
            rule: 'button-link-missing-href',
            severity: 'warning',
            element,
            explanation:
              'This link is styled as a button but has no href, so it is not focusable or announced as a link.',
            suggestedFix:
              'Add an href. If it triggers an action rather than navigating, use <button type="button"> instead.',
          });
        }
        continue;
      }
      findings.push({
        rule: 'button-wrong-element',
        severity: 'error',
        element,
        explanation: `"usa-button" is on a <${tag}>, which looks like a button but cannot be reached or activated with a keyboard.`,
        suggestedFix: 'Use <button> for actions or <a href> for navigation.',
      });
    }
    return findings;
  },
};
