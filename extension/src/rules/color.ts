import type { ElementFinding, Rule } from './types';

// Inline style properties that always set a color.
const COLOR_PROPERTY =
  /^(color|background-color|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?-color|outline-color|fill|stroke|text-decoration-color|caret-color|accent-color)$/i;
// Shorthands that may or may not include a color; flagged only when their value contains one.
const SHORTHAND =
  /^(background|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?|outline|text-decoration)$/i;
const COLOR_VALUE =
  /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|\b(white|black|red|blue|green|gray|grey|yellow|orange|purple|navy|maroon)\b/i;
// Values that don't hard-code a color.
const NEUTRAL_VALUE = /^(inherit|initial|unset|revert|revert-layer|currentcolor|transparent|none)$/i;

/** Inline color declarations in a style attribute, as "property: value" strings. */
function inlineColors(style: string): string[] {
  return style
    .split(';')
    .map((declaration) => declaration.split(/:(.*)/s))
    .filter(([property, value]) => property && value !== undefined)
    .map(([property = '', value = '']) => [property.trim(), value.replace(/!important/i, '').trim()])
    .filter(
      ([property = '', value = '']) =>
        !value.startsWith('var(') &&
        !NEUTRAL_VALUE.test(value) &&
        (COLOR_PROPERTY.test(property) || (SHORTHAND.test(property) && COLOR_VALUE.test(value))),
    )
    .map(([property, value]) => `${property}: ${value}`);
}

export const colorRule: Rule = {
  id: 'hardcoded-color',
  check(root) {
    const findings: ElementFinding[] = [];
    for (const element of root.querySelectorAll('[class*="usa-"][style]')) {
      if (![...element.classList].some((c) => c.startsWith('usa-'))) continue;
      const colors = inlineColors(element.getAttribute('style') ?? '');
      if (colors.length === 0) continue;
      findings.push({
        rule: 'hardcoded-color',
        severity: 'warning',
        element,
        explanation: `This USWDS component sets its color inline (${colors.join('; ')}), bypassing the USWDS color tokens and theme.`,
        suggestedFix:
          'Use a USWDS color utility class (such as text-primary or bg-base-lightest) or a theme setting instead of an inline color.',
      });
    }
    return findings;
  },
};
