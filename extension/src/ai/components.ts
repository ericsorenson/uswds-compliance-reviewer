/** Finds the USWDS components the AI review checks (D24) and builds what the model sees for each: the
 * component's markup (with a sentence of surrounding text for buttons and links), the page title and the nearest
 * heading above, the same shape as the eval's generated examples. */

export const COMPONENTS = ['button', 'link', 'alert', 'card', 'accordion', 'modal'] as const;
export type Component = (typeof COMPONENTS)[number];

export interface ComponentContext {
  index: number;
  component: Component;
  pageTitle: string;
  precedingHeading: string;
  html: string;
}

/** Elements reviewed per component, and on the whole page, so a check stays quick on long pages. */
export const MAX_PER_COMPONENT = 10;
export const MAX_TOTAL = 40;
const MAX_HTML = 4000;
/** A button's or link's surrounding paragraph or list item is included only up to this size. */
const MAX_SCOPE_HTML = 1500;

// What to review per component, and ancestors that put an element out of scope: buttons inside a modal are
// reviewed with the modal (its checks include unclear button labels), cards inside a group with the group.
const SELECTORS: Record<Component, { select: string; skipInside?: string }> = {
  button: { select: '.usa-button', skipInside: '.usa-modal' },
  link: { select: 'a.usa-link' },
  alert: { select: '.usa-alert', skipInside: '.usa-site-alert' },
  card: { select: '.usa-card-group, .usa-card', skipInside: '.usa-card-group' },
  accordion: { select: '.usa-accordion', skipInside: '.usa-accordion' },
  modal: { select: '.usa-modal' },
};
const DROP = 'script, style, noscript, svg, img, picture, video, iframe';

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Buttons and links are judged with the sentence around them (as in the generated examples), if it's short. */
function scope(element: Element, component: Component): Element {
  if (component !== 'button' && component !== 'link') return element;
  const block = element.closest('p, li');
  return block && block.outerHTML.length <= MAX_SCOPE_HTML ? block : element;
}

function snippet(element: Element): string {
  const copy = element.cloneNode(true) as Element;
  for (const el of copy.querySelectorAll(DROP)) el.remove();
  const html = copy.outerHTML.replace(/\s+/g, ' ').trim();
  return html.length > MAX_HTML ? `${html.slice(0, MAX_HTML)} …` : html;
}

function precedingHeading(element: Element, headings: Element[]): string {
  const before = headings.filter(
    (h) => !element.contains(h) && h.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  return clean(before.at(-1)?.textContent);
}

/** The components to review, with their elements (for highlighting) and a count of what was left out. */
export function collectComponents(doc: Document): {
  found: { element: Element; context: ComponentContext }[];
  total: number;
} {
  const headings = [...doc.querySelectorAll('h1, h2, h3, h4, h5, h6')];
  const found: { element: Element; context: ComponentContext }[] = [];
  let total = 0;
  for (const component of COMPONENTS) {
    const seen = new Set<string>();
    let taken = 0;
    const { select, skipInside } = SELECTORS[component];
    for (const element of doc.querySelectorAll(select)) {
      if (skipInside && element.parentElement?.closest(skipInside)) continue;
      const html = snippet(scope(element, component));
      if (seen.has(html)) continue; // the same markup repeated (a footer button on every card, say)
      seen.add(html);
      total += 1;
      if (taken >= MAX_PER_COMPONENT || found.length >= MAX_TOTAL) continue;
      taken += 1;
      found.push({
        element,
        context: {
          index: found.length,
          component,
          pageTitle: clean(doc.title),
          precedingHeading: precedingHeading(element, headings),
          html,
        },
      });
    }
  }
  return { found, total };
}
