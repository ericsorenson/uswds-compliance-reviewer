/** A thin wrapper around Chrome's built-in Prompt API (Gemini Nano), used from the side panel (D24, O9 option 2).
 * Chrome 138+ for extensions; no manifest permission. Not available in Firefox, where the check is hidden. */

import {
  type AiFinding,
  type CheckProgress,
  type CheckResult,
  findingsFor,
  parseAnswer,
  promptFor,
  reviewPrompt,
} from './component-check';
import type { Component, ComponentContext } from './components';

// The Prompt API isn't in TypeScript's DOM types yet; only what this file uses is declared.
interface LanguageModelSession {
  prompt(input: string, options?: { responseConstraint?: object; signal?: AbortSignal }): Promise<string>;
  clone(options?: { signal?: AbortSignal }): Promise<LanguageModelSession>;
  destroy(): void;
}
interface DownloadMonitor {
  addEventListener(type: 'downloadprogress', listener: (event: { loaded: number }) => void): void;
}
interface LanguageModelStatic {
  availability(options?: object): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  create(options?: object): Promise<LanguageModelSession>;
}
declare const LanguageModel: LanguageModelStatic | undefined;

/** The components Gemini Nano reviews (D30): the ones where it matched the server model on the test set. On modals
 * and accordions it flagged every clean example (docs/NANO_GAP.md), so only the reviewer server reviews those. */
export const NANO_COMPONENTS: readonly Component[] = ['button', 'link', 'card', 'alert'];

/** Splits the page's components into those Nano reviews and those it leaves to the reviewer server. */
export function nanoTargets(targets: ComponentContext[]): { review: ComponentContext[]; skipped: number } {
  const review = targets.filter((t) => NANO_COMPONENTS.includes(t.component));
  return { review, skipped: targets.length - review.length };
}

const LANGUAGES = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

export type Availability = 'unsupported' | 'unavailable' | 'downloadable' | 'downloading' | 'available';

export async function availability(): Promise<Availability> {
  if (typeof LanguageModel === 'undefined') return 'unsupported';
  try {
    return await LanguageModel.availability(LANGUAGES);
  } catch {
    return 'unavailable';
  }
}

/** Asks the model about each component. One base session per component type (its checks as the system prompt),
 * cloned per element so elements don't share context, the same as the eval harness. Must start from a user
 * action (the first call downloads the model). */
export async function checkComponents(targets: ComponentContext[], progress: CheckProgress = {}): Promise<CheckResult> {
  if (typeof LanguageModel === 'undefined') throw new Error('This browser has no built-in language model');
  const model = LanguageModel;
  const start = performance.now();
  // Chrome fires downloadprogress (0, then 1) on every create(), even when the model is already on disk, so
  // progress is only reported when it really has to download.
  const downloading = (await model.availability(LANGUAGES).catch(() => 'available')) !== 'available';
  const bases = new Map<Component, LanguageModelSession>();
  const base = async (component: Component) => {
    let session = bases.get(component);
    if (!session) {
      session = await model.create({
        ...LANGUAGES,
        initialPrompts: [
          { role: 'system', content: promptFor(component).system },
          // Worked examples for this component (D24), the same turns the eval used.
          ...promptFor(component).examples.flatMap((e) => [
            { role: 'user' as const, content: e.user },
            { role: 'assistant' as const, content: e.assistant },
          ]),
        ],
        ...(downloading && {
          monitor(m: DownloadMonitor) {
            m.addEventListener('downloadprogress', (event) => progress.onDownload?.(event.loaded));
          },
        }),
      });
      bases.set(component, session);
    }
    return session;
  };
  const findings: AiFinding[] = [];
  let failed = 0;
  try {
    for (const [i, target] of targets.entries()) {
      try {
        const session = await (await base(target.component)).clone();
        try {
          const raw = await session.prompt(reviewPrompt(target), {
            responseConstraint: promptFor(target.component).schema,
          });
          findings.push(...findingsFor(target, parseAnswer(raw, target.component)));
        } finally {
          session.destroy();
        }
      } catch (error) {
        console.error('Gemini Nano couldn’t review', target.component, target.index, error);
        failed += 1;
      }
      progress.onComponent?.(i + 1, targets.length);
    }
  } finally {
    for (const session of bases.values()) session.destroy();
  }
  return { findings, checked: targets.length, failed, seconds: (performance.now() - start) / 1000 };
}
