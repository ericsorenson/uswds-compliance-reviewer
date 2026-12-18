/** Small DOM helpers and the panel's icons. */

export function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Panel markup is missing ${selector}`);
  return element;
}

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** A link that opens in a new tab, marked with ↗. */
export function externalLink(url: string, text: string, title?: string): HTMLAnchorElement {
  const link = element('a', undefined, `${text} ↗`);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noreferrer';
  if (title) link.title = title;
  return link;
}

const ALERT_CIRCLE =
  '<circle cx="10" cy="10" r="9" fill="currentColor"/><path d="M10 5.5v5.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.3" r="1.3" fill="#fff"/>';

// Static, trusted SVG markup (never page content), inserted with innerHTML.
export const ICONS = {
  error: `<svg class="severity" viewBox="0 0 20 20" aria-hidden="true">${ALERT_CIRCLE}</svg>`,
  warning:
    '<svg class="severity" viewBox="0 0 20 20" aria-hidden="true"><path d="M8.3 2.6a2 2 0 0 1 3.4 0l7.1 12.4A2 2 0 0 1 17.1 18H2.9a2 2 0 0 1-1.7-3L8.3 2.6Z" fill="currentColor"/><path d="M10 7v4.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.6" r="1.25" fill="#fff"/></svg>',
  notice:
    '<svg class="severity" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="M10 9v5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="6.2" r="1.3" fill="#fff"/></svg>',
  chevron: '<svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>',
  locate:
    '<svg class="locate" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5"/><path d="M8 1v2.5M8 12.5V15M1 8h2.5M12.5 8H15"/></svg>',
  success:
    '<svg class="status-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="m6 10.2 2.7 2.7L14 7.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  info: '<svg class="status-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 9v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="6.2" r="1.2" fill="currentColor"/></svg>',
  problem: `<svg class="status-icon" viewBox="0 0 20 20" aria-hidden="true">${ALERT_CIRCLE}</svg>`,
} as const;

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
