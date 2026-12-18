import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { runRules } from '../src/rules';
import { closestKnownClass } from '../src/rules/unknown-class';

function scan(html: string) {
  document.body.innerHTML = html;
  return runRules(document);
}

function ruleIds(html: string) {
  return scan(html).map((f) => f.rule);
}

beforeEach(() => {
  document.body.innerHTML = '';
});

// Findings in the official USWDS test templates that are correct: the templates themselves
// are stale or are pre-JavaScript markup. Keyed by template path, then rule id.
const EXPECTED_IN_TEMPLATES: Record<string, string[]> = {
  // USWDS JavaScript adds aria-expanded on page load; this fixture is the markup before that.
  'usa-accordion/src/test/template.html': ['accordion-missing-aria-expanded'],
  // `usa-input-masking` only appears in these old fixtures; the real class is `usa-input-mask`.
  'usa-input-mask/src/test/input-mask.template.html': ['unknown-usa-class'],
  // Also: its label says for="zip" but the input's id is "alphanumeric", so the input has no label.
  'usa-input-mask/src/test/input-mask-alphanumeric.template.html': ['unknown-usa-class', 'form-input-missing-label'],
  'usa-input-mask/src/test/input-mask-phone.template.html': ['unknown-usa-class'],
  'usa-input-mask/src/test/input-mask-zip-code.template.html': ['unknown-usa-class'],
  // Minimal JavaScript test fixtures with no <label>. The documented examples (usa-range.twig,
  // usa-validation.twig) do have one.
  'usa-range/src/test/template.html': ['form-input-missing-label'],
  'usa-range/src/test/sr-callout.spec.html': ['form-input-missing-label'],
  'usa-range/src/test/sr-callout-with-preposition.spec.html': ['form-input-missing-label'],
  'usa-validation/src/test/template.html': ['form-input-missing-label'],
  // `usa-grid` is a USWDS 1.x class that was removed in 2.0.
  'usa-skipnav/src/test/template.html': ['deprecated-uswds-class'],
};

describe('official USWDS markup (false-positive check)', () => {
  const packagesDir = join(__dirname, '../node_modules/@uswds/uswds/packages');
  const templates = readdirSync(packagesDir).flatMap((pkg) => {
    const testDir = join(packagesDir, pkg, 'src/test');
    try {
      return readdirSync(testDir)
        .filter((file) => file.endsWith('.html') && !file.startsWith('invalid-'))
        .map((file) => join(testDir, file));
    } catch {
      return [];
    }
  });

  it('finds the USWDS test templates', () => {
    expect(templates.length).toBeGreaterThan(20);
  });

  it.each(templates.map((path) => [relative(packagesDir, path), path]))(
    '%s has only expected findings',
    (name, path) => {
      const expected = EXPECTED_IN_TEMPLATES[name] ?? [];
      const unexpected = scan(readFileSync(path, 'utf8')).filter((f) => !expected.includes(f.rule));
      expect(unexpected.map((f) => `${f.rule}: ${f.explanation}`)).toEqual([]);
    },
  );
});

describe('unknown-usa-class', () => {
  it('flags a misspelled class and suggests the real one', () => {
    const finding = scan('<div class="usa-alert usa-alert--info"><div class="usa-alrt__body"></div></div>').find(
      (f) => f.rule === 'unknown-usa-class',
    );
    expect(finding).toBeDefined();
    expect(finding?.suggestedFix).toContain('usa-alert__body');
  });

  it('does not suggest anything for unrelated custom classes', () => {
    expect(closestKnownClass('usa-my-totally-custom-widget')).toBeUndefined();
  });
});

describe('deprecated-uswds-class', () => {
  it('flags a USWDS 1.x class and gives the documented replacement', () => {
    const [finding] = scan('<div class="usa-grid"><p>Old layout</p></div>');
    expect(finding?.rule).toBe('deprecated-uswds-class');
    expect(finding?.explanation).toContain('removed in USWDS 2.0');
    expect(finding?.suggestedFix).toContain('"grid-container"');
  });

  it('handles replacements made of several classes', () => {
    const [finding] = scan('<button class="usa-button usa-button-secondary-inverse">Go</button>');
    expect(finding?.suggestedFix).toContain('"usa-button--outline usa-button--inverse"');
  });

  it('flags a USWDS 2.x class removed in 3.0', () => {
    const [finding] = scan('<nav class="usa-breadcrumb usa-breadcrumb--wrap"></nav>');
    expect(finding?.rule).toBe('deprecated-uswds-class');
    expect(finding?.explanation).toContain('removed in USWDS 3.0');
  });

  it('still reports typos as unknown classes', () => {
    expect(ruleIds('<div class="usa-alrt"></div>')).toEqual(['unknown-usa-class']);
  });
});

describe('custom-usa-class', () => {
  it('reports a usa- class with no close match as a notice, not a typo', () => {
    const [finding] = scan('<ul class="usa-nav__primary usa-nav__primary--mobile"></ul>');
    expect(finding?.rule).toBe('custom-usa-class');
    expect(finding?.severity).toBe('notice');
    expect(finding?.suggestedFix).toContain('github.com/uswds/uswds#css-architecture');
  });
});

describe('card', () => {
  it('flags a card without a container', () => {
    expect(
      ruleIds('<ul class="usa-card-group"><li class="usa-card"><div class="usa-card__body">Hi</div></li></ul>'),
    ).toEqual(['card-missing-container']);
  });

  it('accepts a correct card', () => {
    expect(
      ruleIds(
        '<ul class="usa-card-group"><li class="usa-card"><div class="usa-card__container"><div class="usa-card__body">Hi</div></div></li></ul>',
      ),
    ).toEqual([]);
  });
});

describe('hardcoded-color', () => {
  it('flags inline colors on a USWDS component', () => {
    expect(ruleIds('<button class="usa-button" style="background-color: #ff0000">Go</button>')).toEqual([
      'hardcoded-color',
    ]);
    expect(
      ruleIds(
        '<div class="usa-alert usa-alert--info" style="border-left: 8px solid rgb(0, 0, 255)"><div class="usa-alert__body"></div></div>',
      ),
    ).toEqual(['hardcoded-color']);
  });

  it('ignores non-color styles, CSS variables, neutral values and non-USWDS elements', () => {
    expect(
      ruleIds(
        [
          '<button class="usa-button" style="margin-top: 1rem; border: 0">A</button>',
          '<button class="usa-button" style="color: var(--brand)">B</button>',
          '<button class="usa-button" style="background-color: transparent">C</button>',
          '<div class="my-widget" style="color: red">D</div>',
        ].join(''),
      ),
    ).toEqual([]);
  });
});

describe('form-input-missing-label', () => {
  it('flags a USWDS input labeled only by a placeholder', () => {
    const [finding] = scan('<input class="usa-input" id="email" placeholder="Email address">');
    expect(finding?.rule).toBe('form-input-missing-label');
    expect(finding?.explanation).toContain('only placeholder text');
  });

  it('accepts a label by for/id or by wrapping, and skips buttons and hidden inputs', () => {
    expect(
      ruleIds(
        [
          '<label class="usa-label" for="a">A</label><input class="usa-input" id="a">',
          '<label>B <select class="usa-select"><option>x</option></select></label>',
          '<input class="usa-input" type="hidden">',
          '<input class="usa-input" type="submit" value="Go">',
        ].join(''),
      ),
    ).toEqual([]);
  });
});

describe('alert', () => {
  it('flags a missing body and missing variant', () => {
    expect(ruleIds('<div class="usa-alert"><p class="usa-alert__text">Hi</p></div>')).toEqual([
      'alert-missing-body',
      'alert-missing-variant',
    ]);
  });

  it('accepts a correct alert', () => {
    expect(
      ruleIds(
        '<div class="usa-alert usa-alert--warning"><div class="usa-alert__body"><p class="usa-alert__text">Hi</p></div></div>',
      ),
    ).toEqual([]);
  });
});

describe('accordion', () => {
  it('flags a div toggle with no ARIA', () => {
    expect(ruleIds('<div class="usa-accordion__button">Open</div>')).toEqual([
      'accordion-button-not-button',
      'accordion-missing-aria-expanded',
      'accordion-missing-aria-controls',
    ]);
  });

  it('flags aria-controls pointing nowhere', () => {
    expect(
      ruleIds('<button class="usa-accordion__button" aria-expanded="false" aria-controls="nope">Open</button>'),
    ).toEqual(['accordion-aria-controls-missing-target']);
  });
});

describe('button', () => {
  it('flags usa-button on a div', () => {
    expect(ruleIds('<div class="usa-button">Submit</div>')).toEqual(['button-wrong-element']);
  });

  it('flags a button-styled link with no href', () => {
    expect(ruleIds('<a class="usa-button">Go</a>')).toEqual(['button-link-missing-href']);
  });

  it('accepts buttons, links and input buttons', () => {
    expect(
      ruleIds(
        '<button class="usa-button">A</button><a class="usa-button" href="/x">B</a><input type="submit" class="usa-button">',
      ),
    ).toEqual([]);
  });
});

describe('ordering', () => {
  it('lists errors, then warnings, then notices', () => {
    const findings = scan(
      '<div class="usa-my-widget"></div><a class="usa-button">Go</a><div class="usa-button">Submit</div>',
    );
    expect(findings.map((f) => f.severity)).toEqual(['error', 'warning', 'notice']);
  });
});

describe('side panel text helpers', () => {
  it('splits a trailing reference URL off the fix text', async () => {
    const { splitReference, linkLabel } = await import('../src/lib/rule-info');
    expect(splitReference('Replace it. See https://designsystem.digital.gov/documentation/migration/')).toEqual({
      text: 'Replace it.',
      url: 'https://designsystem.digital.gov/documentation/migration/',
    });
    expect(splitReference('See https://dequeuniversity.com/rules/axe/4.14/label?application=axeAPI')).toEqual({
      text: '',
      url: 'https://dequeuniversity.com/rules/axe/4.14/label?application=axeAPI',
    });
    expect(splitReference('No link here.')).toEqual({ text: 'No link here.' });
    expect(linkLabel('https://designsystem.digital.gov/documentation/migration/')).toBe('Migration guide');
  });
});
