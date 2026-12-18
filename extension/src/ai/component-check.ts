/** The AI review's prompts, findings and result types (D24), shared by Gemini Nano (nano.ts) and the reviewer
 * server (server.ts). The prompts come from the eval harness (`uv run rag-export`, copied by
 * `npm run generate:guidance`), so the extension asks exactly what the eval measured: each component's judgment
 * checks, with the USWDS guidance they rest on, looked up by component. */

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
  /** Worked examples (a clean one and one per check), given to the model as prior turns. */
  examples: { user: string; assistant: string }[];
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
  /** What the model saw for each problem it reported, by check id. */
  reasons: Record<string, string>;
}

/** Reads the per-check answer (`{"<check id>": {"evidence": "...", "applies": true}, ...}`); checks the component
 * doesn't have are ignored. */
export function parseAnswer(raw: string, component: Component): Answer {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('The model’s answer did not match the expected shape');
  }
  const checks = promptFor(component).checks;
  if (!checks.some((c) => c.id in value)) throw new Error('The model’s answer did not match the expected shape');
  const answer: Answer = { problems: [], reasons: {} };
  for (const check of checks) {
    const entry = (value as Record<string, unknown>)[check.id] as { evidence?: unknown; applies?: unknown } | undefined;
    if (entry?.applies === true) {
      answer.problems.push(check.id);
      answer.reasons[check.id] = typeof entry.evidence === 'string' ? entry.evidence : '';
    }
  }
  return answer;
}

export interface AiFinding {
  index: number;
  component: Component;
  check: Check;
  reason: string;
  /** The USWDS page for the component, where the cited guidance lives. */
  url: string;
}

export interface CheckProgress {
  onDownload?: (fraction: number) => void;
  onComponent?: (done: number, total: number) => void;
}

/** What either AI engine returns for one review of the page. */
export interface CheckResult {
  findings: AiFinding[];
  checked: number;
  /** Components that couldn't be reviewed (the model's answer failed or the request did). */
  failed: number;
  seconds: number;
}

export function componentUrl(component: Component): string {
  return `https://designsystem.digital.gov/components/${component}/`;
}

/** A finding for one of the component's checks, or null if the extension doesn't know that check id. */
export function aiFinding(context: ComponentContext, checkId: string, reason: string): AiFinding | null {
  const check = promptFor(context.component).checks.find((c) => c.id === checkId);
  return check
    ? { index: context.index, component: context.component, check, reason, url: componentUrl(context.component) }
    : null;
}

export function findingsFor(context: ComponentContext, answer: Answer): AiFinding[] {
  return answer.problems.flatMap((id) => aiFinding(context, id, answer.reasons[id] ?? '') ?? []);
}
