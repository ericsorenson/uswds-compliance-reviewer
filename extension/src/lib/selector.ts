/**
 * Builds a CSS selector that uniquely identifies `element` in its document,
 * preferring ids and falling back to tag + :nth-of-type steps.
 */
export function cssSelector(element: Element): string {
  const steps: string[] = [];
  let current: Element | null = element;

  while (current && current.nodeType === Node.ELEMENT_NODE) {
    if (current.id) {
      steps.unshift(`#${CSS.escape(current.id)}`);
      break;
    }
    const tag = current.localName;
    const parent: Element | null = current.parentElement;
    if (!parent) {
      steps.unshift(tag);
      break;
    }
    const sameTag = Array.from(parent.children).filter((sibling) => sibling.localName === tag);
    steps.unshift(sameTag.length > 1 ? `${tag}:nth-of-type(${sameTag.indexOf(current) + 1})` : tag);
    current = parent;
  }

  return steps.join(' > ');
}
