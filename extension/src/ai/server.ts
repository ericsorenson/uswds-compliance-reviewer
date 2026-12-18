/** The local reviewer API (D26): the same checks, prompt and worked examples as the on-device check, served by
 * `uv run reviewer-api` on this computer with a stronger local model. Works in Chrome and Firefox; page markup
 * goes to 127.0.0.1 only. No manifest permission: the server allows extension origins through CORS. */

import { type AiFinding, componentUrl, promptFor } from './component-check';
import type { ComponentContext } from './components';
import type { CheckProgress, CheckResult } from './nano';

export const SERVER_URL = 'http://127.0.0.1:8787';
const BATCH = 4; // components per request, so progress moves

export interface ServerInfo {
  model: string;
  examples: boolean;
  temperature: number;
  votes: number;
}

interface ServerFinding {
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
    const response = await fetcher(`${SERVER_URL}/health`, { signal: AbortSignal.timeout(1500) });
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
    const check = target && promptFor(target.component).checks.find((c) => c.id === f.check);
    return target && check
      ? [
          {
            index: target.index,
            component: target.component,
            check,
            reason: f.evidence,
            url: componentUrl(target.component),
          },
        ]
      : [];
  });
}

export async function checkWithServer(
  targets: ComponentContext[],
  progress: CheckProgress = {},
  fetcher: typeof fetch = fetch,
): Promise<CheckResult> {
  const start = performance.now();
  const findings: AiFinding[] = [];
  let failed = 0;
  for (let i = 0; i < targets.length; i += BATCH) {
    const batch = targets.slice(i, i + BATCH);
    const response = await fetcher(`${SERVER_URL}/review`, {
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
    });
    if (!response.ok) throw new Error(`The local server answered ${response.status}`);
    const body = (await response.json()) as ServerResponse;
    findings.push(...toFindings(batch, body));
    failed += body.components.filter((c) => c.error).length;
    progress.onComponent?.(Math.min(i + BATCH, targets.length), targets.length);
  }
  return { findings, checked: targets.length, failed, seconds: (performance.now() - start) / 1000 };
}
