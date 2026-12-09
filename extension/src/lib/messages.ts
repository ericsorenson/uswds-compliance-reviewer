import type { Finding } from '../rules/types';

/** Messages the popup sends to the content script. */
export type PopupMessage =
  | { type: 'scan' }
  | { type: 'focus'; index: number }
  | { type: 'clear' };

export interface ScanResult {
  findings: Finding[];
  /** Number of elements on the page with at least one `usa-` class. */
  uswdsElementCount: number;
}
