import type { ElementFinding, Rule } from './types';

export const accordionRule: Rule = {
  id: 'accordion-button',
  check(root) {
    const findings: ElementFinding[] = [];
    for (const button of root.querySelectorAll('.usa-accordion__button')) {
      if (button.localName !== 'button') {
        findings.push({
          rule: 'accordion-button-not-button',
          severity: 'error',
          element: button,
          explanation: `The part people click to open this accordion is a <${button.localName}>, not a button, so people using a keyboard or screen reader can’t open it.`,
          suggestedFix: 'Use <button type="button" class="usa-accordion__button">.',
        });
      }
      if (!button.hasAttribute('aria-expanded')) {
        findings.push({
          rule: 'accordion-missing-aria-expanded',
          severity: 'error',
          element: button,
          explanation:
            'The accordion button has no aria-expanded attribute, so screen readers can’t tell people whether its panel is open. The USWDS script normally adds it when the page loads, so the script may not be running.',
          suggestedFix:
            'Add aria-expanded="false" (or "true" if the panel starts open) to the markup, and make sure uswds.js is loaded.',
        });
      }
      const controls = button.getAttribute('aria-controls');
      if (!controls) {
        findings.push({
          rule: 'accordion-missing-aria-controls',
          severity: 'error',
          element: button,
          explanation:
            'The accordion button has no aria-controls attribute, so the USWDS script can’t find the panel it should open.',
          suggestedFix: 'Set aria-controls to the id of the matching .usa-accordion__content element.',
        });
      } else if (!button.ownerDocument.getElementById(controls)) {
        findings.push({
          rule: 'accordion-aria-controls-missing-target',
          severity: 'error',
          element: button,
          explanation: `The accordion button’s aria-controls points to "${controls}", but nothing on the page has that id, so the button can’t open its panel.`,
          suggestedFix: 'Give the matching .usa-accordion__content element that id, or fix the aria-controls value.',
        });
      }
    }
    return findings;
  },
};
