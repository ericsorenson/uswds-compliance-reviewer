import deprecatedClasses from './deprecated-classes.json';
import knownClasses from './known-classes.json';
import type { ElementFinding, Rule } from './types';

const KNOWN = new Set(knownClasses.classes);

interface DeprecatedClass {
  removedIn: string;
  /** The documented replacement as a selector (".grid-container"), null if USWDS lists none. */
  replacement?: string | null;
  /** Classes in the replacement that are themselves gone in USWDS 3. */
  replacementNotInV3?: string[];
}
const DEPRECATED = new Map<string, DeprecatedClass>(Object.entries(deprecatedClasses.classes));
const MIGRATION_GUIDE = 'https://designsystem.digital.gov/documentation/migration/';

function deprecatedFix(entry: DeprecatedClass): string {
  if (!entry.replacement) return `USWDS doesn't document a direct replacement. See ${MIGRATION_GUIDE}`;
  const classes = entry.replacement.split('.').filter(Boolean).join(' ');
  const caveat = entry.replacementNotInV3?.length
    ? ` (${entry.replacementNotInV3.join(', ')} was later removed too; check the USWDS 3 docs)`
    : '';
  return `Replace it with "${classes}"${caveat}. See ${MIGRATION_GUIDE}`;
}

/** Levenshtein distance, capped: returns `max + 1` as soon as the distance exceeds `max`. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  // Every index read below is in bounds; the fallback only satisfies noUncheckedIndexedAccess.
  const at = (row: number[], j: number) => row[j] ?? Number.POSITIVE_INFINITY;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(at(previous, j) + 1, at(current, j - 1) + 1, at(previous, j - 1) + cost);
      current[j] = value;
      rowMin = Math.min(rowMin, value);
    }
    if (rowMin > max) return max + 1;
    previous = current;
  }
  return at(previous, b.length);
}

export function closestKnownClass(name: string, maxDistance = 3): string | undefined {
  let best: string | undefined;
  let bestDistance = maxDistance + 1;
  for (const candidate of KNOWN) {
    const distance = editDistance(name, candidate, bestDistance - 1);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** Flags `usa-` classes that aren't USWDS 3 classes: removed in an older version, or never defined. */
export const unknownClassRule: Rule = {
  id: 'usa-classes',
  check(root) {
    const findings: ElementFinding[] = [];
    for (const element of root.querySelectorAll('[class*="usa-"]')) {
      for (const name of element.classList) {
        if (!name.startsWith('usa-') || KNOWN.has(name)) continue;
        const deprecated = DEPRECATED.get(name);
        if (deprecated) {
          findings.push({
            rule: 'deprecated-uswds-class',
            severity: 'warning',
            element,
            explanation: `"${name}" was removed in USWDS ${deprecated.removedIn}. It only works while the site still loads older USWDS styles.`,
            suggestedFix: deprecatedFix(deprecated),
          });
          continue;
        }
        const suggestion = closestKnownClass(name);
        findings.push({
          rule: 'unknown-usa-class',
          severity: 'warning',
          element,
          explanation: `"${name}" is not a USWDS ${knownClasses.uswdsVersion} class, so no USWDS styles or behavior apply to it.`,
          suggestedFix: suggestion
            ? `Did you mean "${suggestion}"?`
            : 'Use a real USWDS class, or rename this custom class so it does not use the reserved "usa-" prefix.',
        });
      }
    }
    return findings;
  },
};
