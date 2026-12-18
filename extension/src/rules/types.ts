/**
 * error: breaks the component or its accessibility. warning: likely a mistake, or outdated.
 * notice: works, but goes against a USWDS convention (e.g. a custom class using the `usa-` prefix).
 */
export type Severity = 'error' | 'warning' | 'notice';

/** Most severe first: for sorting findings and choosing an element's outline. */
export const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, notice: 2 };

/** One problem found on the page by a rule. (AI findings have their own shape: `AiFinding`.) */
export interface Finding {
  /** Stable rule identifier, e.g. "alert-missing-body". */
  rule: string;
  severity: Severity;
  /** CSS selector that locates the element in the page. */
  selector: string;
  explanation: string;
  suggestedFix: string;
}

/** A finding still attached to its live element, used inside the content script for highlighting. */
export interface ElementFinding extends Omit<Finding, 'selector'> {
  element: Element;
}

export interface Rule {
  /** A label for the rule module, for debugging. Findings carry their own `rule` ids. */
  id: string;
  check(root: ParentNode): ElementFinding[];
}
