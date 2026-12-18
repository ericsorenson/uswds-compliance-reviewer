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
              'This link looks like a button but has no href, so keyboard users can’t reach it and screen readers don’t announce it as a link.',
            suggestedFix:
              'Add an href. If it does something on the page instead of going somewhere, use <button type="button">.',
          });
        }
        continue;
      }
      findings.push({
        rule: 'button-wrong-element',
        severity: 'error',
        element,
        explanation: `This <${tag}> has the usa-button class, so it looks like a button, but people using a keyboard can’t reach it or press it.`,
        suggestedFix: 'Use <button> for actions, or <a href> to go to another page.',
      });
    }
    return findings;
  },
};
