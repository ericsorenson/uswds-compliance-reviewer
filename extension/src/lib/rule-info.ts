/** Plain-language titles for rule ids, for the side panel. Unknown ids fall back to the id itself. */
const TITLES: Record<string, string> = {
  'unknown-usa-class': 'Possible typo in a USWDS class',
  'custom-usa-class': 'Site class that looks like a USWDS class',
  'deprecated-uswds-class': 'Outdated USWDS class',
  'alert-missing-body': 'Alert is missing its body',
  'alert-missing-variant': 'Alert has no type',
  'accordion-button-not-button': 'Accordion heading isn’t a button',
  'accordion-missing-aria-expanded': 'Accordion doesn’t say whether it’s open',
  'accordion-missing-aria-controls': 'Accordion button isn’t linked to its panel',
  'accordion-aria-controls-missing-target': 'Accordion button points to a missing panel',
  'button-wrong-element': 'Looks like a button but isn’t one',
  'button-link-missing-href': 'Button-style link doesn’t go anywhere',
  'card-missing-container': 'Card is missing its container',
  'hardcoded-color': 'Color set directly on the element',
  'form-input-missing-label': 'Form field has no label',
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
