import type { ComponentContext } from '../ai/components';
import type { Finding } from '../rules/types';

/** Messages the popup sends to the content script. */
export type PopupMessage =
  | { type: 'scan' }
  | { type: 'focus'; index: number }
  | { type: 'clear' }
  /** The page's components, for the on-device AI check. */
  | { type: 'components' }
  | { type: 'focus-component'; index: number };

export type { ComponentContext };

export interface ComponentsResult {
  components: ComponentContext[];
  /** Distinct components found, including any beyond the per-check limits. */
  total: number;
}

export interface ScanResult {
  findings: Finding[];
  /** Number of elements on the page with at least one `usa-` class. */
  uswdsElementCount: number;
}
