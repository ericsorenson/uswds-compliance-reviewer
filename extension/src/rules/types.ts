export type Severity = 'error' | 'warning';

/** One problem found on the page. This is the same shape the model will produce later. */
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
  id: string;
  check(root: ParentNode): ElementFinding[];
}
