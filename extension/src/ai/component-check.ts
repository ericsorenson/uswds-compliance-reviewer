/** The on-device AI check's prompts and findings (D24). The prompts come from the eval harness (`uv run rag-export`,
 * copied by `npm run generate:guidance`), so the extension asks exactly what the eval measured: each component's
 * judgment checks, with the USWDS guidance they rest on, looked up by component. */

import type { Component, ComponentContext } from './components';
import prompts from './rag-prompts.json';

export interface Check {
  id: string;
  problem: string;
  guidance: { id: string; title: string }[];
}

interface ComponentPrompt {
  system: string;
  schema: object;
  checks: Check[];
}

const COMPONENT_PROMPTS = prompts.components as Record<Component, ComponentPrompt>;

export function promptFor(component: Component): ComponentPrompt {
  return COMPONENT_PROMPTS[component];
}

export function reviewPrompt(context: ComponentContext): string {
  // split/join rather than replace: the page's markup may itself contain "$&" or similar patterns.
  return prompts.review_template
    .split('{page_title}')
    .join(context.pageTitle || '(none)')
    .split('{preceding_heading}')
    .join(context.precedingHeading || '(none)')
    .split('{html}')
    .join(context.html);
}

export interface Answer {
  problems: string[];
  reason: string;
}

export function parseAnswer(raw: string, component: Component): Answer {
  const value = JSON.parse(raw) as Partial<Answer>;
  if (!Array.isArray(value.problems)) throw new Error('The model’s answer did not match the expected shape');
  const allowed = new Set(promptFor(component).checks.map((c) => c.id));
  return {
    problems: [...new Set(value.problems.filter((p): p is string => typeof p === 'string' && allowed.has(p)))],
    reason: typeof value.reason === 'string' ? value.reason : '',
  };
}

export interface AiFinding {
  index: number;
  component: Component;
  check: Check;
  reason: string;
  /** The USWDS page for the component, where the cited guidance lives. */
  url: string;
}

export function componentUrl(component: Component): string {
  return `https://designsystem.digital.gov/components/${component}/`;
}

export function findingsFor(context: ComponentContext, answer: Answer): AiFinding[] {
  const checks = promptFor(context.component).checks;
  return answer.problems.flatMap((id) => {
    const check = checks.find((c) => c.id === id);
    return check
      ? [
          {
            index: context.index,
            component: context.component,
            check,
            reason: answer.reason,
            url: componentUrl(context.component),
          },
        ]
      : [];
  });
}
