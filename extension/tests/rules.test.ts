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
  'usa-input-mask/src/test/input-mask-alphanumeric.template.html': ['unknown-usa-class'],
  'usa-input-mask/src/test/input-mask-phone.template.html': ['unknown-usa-class'],
  'usa-input-mask/src/test/input-mask-zip-code.template.html': ['unknown-usa-class'],
  // `usa-grid` is a USWDS 1.x class that was removed in 2.0.
  'usa-skipnav/src/test/template.html': ['unknown-usa-class'],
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
  it('lists errors before warnings', () => {
    const findings = scan('<a class="usa-button">Go</a><div class="usa-button">Submit</div>');
    expect(findings.map((f) => f.severity)).toEqual(['error', 'warning']);
  });
});
