/** Plain-language titles for rule ids, for the side panel. Unknown ids fall back to the id itself. */
const TITLES: Record<string, string> = {
  'unknown-usa-class': 'Possible typo in a USWDS class',
  'custom-usa-class': 'Custom class using the USWDS prefix',
  'deprecated-uswds-class': 'Deprecated USWDS class',
  'alert-missing-body': 'Alert is missing its body',
  'alert-missing-variant': 'Alert has no type',
  'accordion-button-not-button': 'Accordion toggle isn’t a button',
  'accordion-missing-aria-expanded': 'Accordion toggle missing aria-expanded',
  'accordion-missing-aria-controls': 'Accordion toggle missing aria-controls',
  'accordion-aria-controls-missing-target': 'Accordion toggle controls a missing panel',
  'button-wrong-element': 'Button style on a non-button element',
  'button-link-missing-href': 'Button-styled link has no href',
  'card-missing-container': 'Card is missing its container',
  'hardcoded-color': 'Hard-coded color',
  'form-input-missing-label': 'Form control has no label',
  'image-missing-alt': 'Image has no alt text',
  'skipped-heading-level': 'Heading level skipped',
};

export function ruleTitle(rule: string): string {
  return TITLES[rule] ?? rule;
}

/** A short label for a reference link, based on where it points. */
export function linkLabel(url: string): string {
  if (url.includes('designsystem.digital.gov/documentation/migration')) return 'Migration guide';
  if (url.includes('designsystem.digital.gov')) return 'USWDS docs';
  if (url.includes('dequeuniversity.com')) return 'axe-core rule';
  if (url.includes('github.com/uswds/uswds')) return 'USWDS naming guidance';
  return 'Learn more';
}

/** Splits "Do this. See https://…" into the text and the URL, so the URL can render as a link. */
export function splitReference(text: string): { text: string; url?: string } {
  const match = /\s*(?:See\s+)?(https?:\/\/\S+?)\.?\s*$/.exec(text);
  if (!match?.[1]) return { text };
  return { text: text.slice(0, match.index).trim(), url: match[1] };
}
