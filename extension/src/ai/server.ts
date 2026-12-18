/** The local reviewer API (D26): the same checks, prompt and worked examples as Gemini Nano gets, served by
 * `uv run reviewer-api` on this computer with a stronger local model. Works in Chrome and Firefox; page markup
 * goes to 127.0.0.1 only. No manifest permission: the server allows extension origins through CORS. */

import { type AiFinding, aiFinding, type CheckProgress, type CheckResult } from './component-check';
import type { ComponentContext } from './components';
import { SERVER_URL } from './server-url';

const BATCH = 4; // components per request, so progress moves
const HEALTH_TIMEOUT_MS = 1500; // the panel asks when it opens; a server that's running answers at once
const REVIEW_TIMEOUT_MS = 120_000; // one batch: several components, each possibly asked several times (votes)

/** The reviewer server couldn't be reached or failed every request. Its message is written for the panel. */
export class ServerError extends Error {}

export interface ServerInfo {
  model: string;
  examples: boolean;
  temperature: number;
  votes: number;
}

interface ServerFinding {
  /** Position in the request's batch (not on the page). */
  index: number;
  component: ComponentContext['component'];
  check: string;
  evidence: string;
}

interface ServerResponse {
  findings: ServerFinding[];
  components: { index: number; error: string | null }[];
}

/** The server's settings, or null if it isn't running. */
export async function serverInfo(fetcher: typeof fetch = fetch): Promise<ServerInfo | null> {
  try {
    const response = await fetcher(`${SERVER_URL}/health`, { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
    return response.ok ? ((await response.json()) as ServerInfo) : null;
  } catch {
    return null;
  }
}

/** Turns the server's findings into the side panel's, using the extension's own copy of the checks. Findings for a
 * check the extension doesn't know are dropped. */
export function toFindings(batch: ComponentContext[], response: ServerResponse): AiFinding[] {
  return response.findings.flatMap((f) => {
    const target = batch[f.index];
    return (target && aiFinding(target, f.check, f.evidence)) ?? [];
  });
}

async function reviewBatch(batch: ComponentContext[], fetcher: typeof fetch): Promise<ServerResponse> {
  let response: Response;
  try {
    response = await fetcher(`${SERVER_URL}/review`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        components: batch.map((t) => ({
          component: t.component,
          html: t.html,
          page_title: t.pageTitle,
          preceding_heading: t.precedingHeading,
        })),
      }),
      signal: AbortSignal.timeout(REVIEW_TIMEOUT_MS),
    });
  } catch {
    throw new ServerError(
      'The AI review stopped because the reviewer server isn’t responding. Check that `uv run reviewer-api` is still running.',
    );
  }
  if (!response.ok) throw new ServerError(`The AI review stopped: the reviewer server answered ${response.status}.`);
  return (await response.json()) as ServerResponse;
}

/** Reviews the components in batches. A failed batch counts its components as failed and the review goes on; if
 * every batch fails, throws the first batch's ServerError. */
export async function checkWithServer(
  targets: ComponentContext[],
  progress: CheckProgress = {},
  fetcher: typeof fetch = fetch,
): Promise<CheckResult> {
  const start = performance.now();
  const findings: AiFinding[] = [];
  let failed = 0;
  let firstError: unknown = null;
  for (let i = 0; i < targets.length; i += BATCH) {
    const batch = targets.slice(i, i + BATCH);
    try {
      const body = await reviewBatch(batch, fetcher);
      findings.push(...toFindings(batch, body));
      failed += body.components.filter((c) => c.error).length;
    } catch (error) {
      console.error('The reviewer server couldn’t review a batch', error);
      firstError ??= error;
      failed += batch.length;
    }
    progress.onComponent?.(Math.min(i + BATCH, targets.length), targets.length);
  }
  if (firstError && failed === targets.length) throw firstError;
  return { findings, checked: targets.length, failed, seconds: (performance.now() - start) / 1000 };
}
