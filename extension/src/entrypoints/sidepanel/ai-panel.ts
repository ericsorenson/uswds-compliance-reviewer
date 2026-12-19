/** The AI review section (D24, D26), run after the rules by the same button: Gemini Nano through Chrome's Prompt API,
 * or the local reviewer API (`uv run reviewer-api`), both with each component's USWDS guidance and worked examples in
 * the prompt. Hidden when Chrome has no Prompt API and the local server isn't running; when Chrome has the API but
 * can't run Nano, it says so and stays switched off. */
import type { AiFinding, CheckProgress } from '../../ai/component-check';
import { availability, checkComponents, nanoTargets } from '../../ai/nano';
import { checkWithServer, ServerError, type ServerInfo, serverInfo } from '../../ai/server';
import type { ComponentsResult } from '../../lib/messages';
import { plural, requireElement } from './dom';
import { send } from './tabs';

const aiPanel = requireElement<HTMLElement>('#ai');
const aiText = requireElement<HTMLParagraphElement>('#ai-text');
const aiToggle = requireElement<HTMLInputElement>('#ai-enabled');
const aiStatus = requireElement<HTMLSpanElement>('#ai-status');
const aiProgress = requireElement<HTMLProgressElement>('#ai-progress');
const aiBadge = requireElement<HTMLSpanElement>('#ai-badge');
const aiEngineRow = requireElement<HTMLDivElement>('#ai-engine-row');
const aiEngine = requireElement<HTMLSelectElement>('#ai-engine');

const NANO_TEXT =
  'Uses Gemini Nano, built into Chrome. The page’s code never leaves your computer. Reviews buttons, links, cards and alerts; modals and accordions need the reviewer server.';
const UNAVAILABLE_TEXT =
  'AI review isn’t available on this computer. Chrome’s built-in model needs 22 GB of free disk space and either a graphics card with more than 4 GB of memory or 16 GB of RAM. Developers can run the reviewer server instead (uv run reviewer-api).';

let server: ServerInfo | null = null;
const usingServer = () => aiEngine.value === 'server' && server !== null;

function showEngine() {
  aiBadge.textContent = usingServer() ? 'Local AI · beta' : 'On-device AI · beta';
  aiText.textContent = usingServer()
    ? `Uses ${server?.model.replace(/^(ollama|lmstudio):/, '')} on the reviewer server on this computer. The page’s code isn’t sent to the internet.`
    : NANO_TEXT;
}

/** Finds out which AI engines this computer has and shows the section to match. */
export async function setUpAi() {
  const [state, info] = await Promise.all([availability(), serverInfo()]);
  server = info;
  const nanoUsable = state !== 'unsupported' && state !== 'unavailable';
  if (!nanoUsable && !server) {
    if (state === 'unsupported') return;
    aiPanel.hidden = false;
    aiText.textContent = UNAVAILABLE_TEXT;
    aiToggle.checked = false;
    aiToggle.disabled = true;
    return;
  }
  aiPanel.hidden = false;
  aiEngine.value = server ? 'server' : 'nano';
  aiEngineRow.hidden = !(server && nanoUsable);
  aiEngine.addEventListener('change', showEngine);
  showEngine();
  if (nanoUsable && state !== 'available' && !server)
    aiStatus.textContent =
      'The first AI review downloads Chrome’s model. It needs a few GB and can take several minutes.';
}

/** Whether a check should run the AI review too: it's available and the user left it ticked. */
export const aiReady = () => !aiPanel.hidden && aiToggle.checked && !aiToggle.disabled;

export function clearAiStatus() {
  aiStatus.textContent = '';
}

/** Runs the AI review on the tab. Reports progress and errors in the AI section; null if it failed, so the rule
 * results stay as they are. */
export async function runAi(tab: number): Promise<AiFinding[] | null> {
  aiProgress.hidden = false;
  aiProgress.removeAttribute('value');
  aiStatus.textContent = 'Starting the AI review…';
  try {
    const { components, total } = await send<ComponentsResult>(tab, { type: 'components' });
    if (!components.length) {
      aiStatus.textContent = 'The AI review found no buttons, links, alerts, cards, accordions or modals on this page.';
      return [];
    }
    const progress: CheckProgress = {
      onDownload: (fraction) => {
        aiProgress.value = fraction;
        aiStatus.textContent = `Downloading the model… ${Math.round(fraction * 100)}%`;
      },
      onComponent: (done, count) => {
        aiProgress.value = done / count;
        aiStatus.textContent = `AI is reviewing component ${Math.min(done + 1, count)} of ${count}…`;
      },
    };
    // Gemini Nano leaves modals and accordions to the reviewer server (D30).
    const { review, skipped: leftToServer } = usingServer()
      ? { review: components, skipped: 0 }
      : nanoTargets(components);
    const notReviewed =
      leftToServer > 0
        ? ` ${leftToServer === 1 ? 'One modal or accordion wasn’t' : `${leftToServer} modals and accordions weren’t`} reviewed: Gemini Nano isn’t reliable on them, so only the reviewer server reviews them.`
        : '';
    if (!review.length) {
      aiStatus.textContent = `The AI review had nothing to review.${notReviewed}`;
      return [];
    }
    const result = usingServer() ? await checkWithServer(review, progress) : await checkComponents(review, progress);
    const capped =
      total > components.length ? ` To keep it quick, it looked at the first ${components.length} of ${total}.` : '';
    const failed = result.failed ? ` ${plural(result.failed, 'component')} couldn’t be reviewed.` : '';
    aiStatus.textContent = `AI review done: ${plural(result.findings.length, 'possible problem')} in ${plural(result.checked, 'component')} (${plural(Math.round(result.seconds), 'second')}).${capped}${notReviewed}${failed}`;
    return result.findings;
  } catch (error) {
    console.error(error);
    aiStatus.textContent =
      error instanceof ServerError
        ? error.message
        : `The AI review didn’t finish: ${error instanceof Error ? error.message : String(error)}`;
    return null;
  } finally {
    aiProgress.hidden = true;
  }
}
