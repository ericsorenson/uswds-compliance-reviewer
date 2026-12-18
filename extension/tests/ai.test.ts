import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findingsFor, parseAnswer, promptFor, reviewPrompt } from '../src/ai/component-check';
import {
  COMPONENTS,
  type Component,
  type ComponentContext,
  collectComponents,
  MAX_PER_COMPONENT,
} from '../src/ai/components';
import { checkComponents, NANO_COMPONENTS, nanoTargets } from '../src/ai/nano';
import prompts from '../src/ai/rag-prompts.json';
import { checkWithServer, ServerError, serverInfo, toFindings } from '../src/ai/server';

function collect(html: string, title = 'Apply for benefits') {
  document.title = title;
  document.body.innerHTML = html;
  return collectComponents(document);
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('collectComponents', () => {
  it('finds each component with its page title and nearest heading above', () => {
    const { found } = collect(`
      <h2>Your account</h2>
      <p>Ready? <a class="usa-button" href="/apply">Start your application</a></p>
      <h3>Status</h3>
      <div class="usa-alert usa-alert--warning"><div class="usa-alert__body"><p class="usa-alert__text">Your session will expire.</p></div></div>`);
    expect(found.map(({ context }) => [context.component, context.precedingHeading])).toEqual([
      ['button', 'Your account'],
      ['alert', 'Status'],
    ]);
    expect(found[0]?.context.pageTitle).toBe('Apply for benefits');
  });

  it('includes the sentence around a button or link, and drops icons and scripts', () => {
    const { found } = collect(
      '<p>Questions? <a class="usa-link" href="/contact">Contact us</a><svg><title>icon</title></svg><script>x()</script></p>',
    );
    expect(found[0]?.context.html).toBe('<p>Questions? <a class="usa-link" href="/contact">Contact us</a></p>');
  });

  it('keeps attributes the checks depend on, such as href and onclick', () => {
    const { found } = collect('<a class="usa-link" href="#" onclick="del()">Delete this draft</a>');
    expect(found[0]?.context.html).toContain('onclick="del()"');
  });

  it('reviews buttons inside a modal with the modal, and a card group as one component', () => {
    const { found } = collect(`
      <div class="usa-modal"><button class="usa-button">Yes</button></div>
      <ul class="usa-card-group"><li class="usa-card">A</li><li class="usa-card">B</li></ul>
      <div class="usa-site-alert"><div class="usa-alert">Site-wide</div></div>`);
    expect(found.map(({ context }) => context.component)).toEqual(['card', 'modal']);
  });

  it('skips repeated identical markup and caps how many of each component are checked', () => {
    const buttons = Array.from(
      { length: MAX_PER_COMPONENT + 5 },
      (_, i) => `<button class="usa-button">Go ${i}</button>`,
    );
    const { found, total } = collect(`${buttons.join('')}<button class="usa-button">Go 0</button>`);
    expect(found).toHaveLength(MAX_PER_COMPONENT);
    expect(total).toBe(MAX_PER_COMPONENT + 5);
  });
});

describe('prompts', () => {
  it('has a prompt and schema for every component, listing exactly its checks', () => {
    for (const component of COMPONENTS) {
      const prompt = promptFor(component);
      const ids = prompt.checks.map((c) => c.id);
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) expect(prompt.system).toContain(id);
      const schema = prompt.schema as { properties: Record<string, unknown>; required: string[] };
      expect(Object.keys(schema.properties)).toEqual(ids);
      expect(schema.required).toEqual(ids);
    }
  });

  it('fills the review template the eval used, safely', () => {
    const context: ComponentContext = {
      index: 0,
      component: 'link',
      pageTitle: 'Renew $& now',
      precedingHeading: '',
      html: '<a class="usa-link" href="/x">here</a>',
    };
    const prompt = reviewPrompt(context);
    expect(prompt).toBe(
      prompts.review_template
        .replace('{page_title}', () => 'Renew $& now')
        .replace('{preceding_heading}', '(none)')
        .replace('{html}', () => context.html),
    );
    expect(prompt).not.toContain('{');
  });
});

describe('findings', () => {
  const context: ComponentContext = { index: 3, component: 'alert', pageTitle: '', precedingHeading: '', html: '' };

  const answerFor = (applies: Record<string, boolean>, evidence = 'Says it worked.') =>
    JSON.stringify(Object.fromEntries(Object.entries(applies).map(([id, a]) => [id, { evidence, applies: a }])));

  it('turns each reported problem into a finding with the component’s USWDS page', () => {
    const answer = parseAnswer(answerFor({ 'alert-wrong-severity': true, 'alert-type-not-in-text': false }), 'alert');
    const [finding] = findingsFor(context, answer);
    expect(finding).toMatchObject({ index: 3, component: 'alert', reason: 'Says it worked.' });
    expect(finding?.check.id).toBe('alert-wrong-severity');
    expect(finding?.check.guidance.map((g) => g.id)).toContain('alert/accessibility/2');
    expect(finding?.url).toBe('https://designsystem.digital.gov/components/alert/');
  });

  it('reports nothing for an empty answer', () => {
    const answer = parseAnswer(answerFor({ 'alert-wrong-severity': false, 'alert-type-not-in-text': false }), 'alert');
    expect(findingsFor(context, answer)).toEqual([]);
  });

  it('drops checks that belong to another component, non-true answers, and malformed answers', () => {
    const raw = JSON.stringify({
      'vague-link-text': { evidence: 'x', applies: true },
      'alert-for-static-content': { evidence: 'Always shown.', applies: true },
      'alert-wrong-severity': { evidence: 'x', applies: 'yes' },
    });
    const answer = parseAnswer(raw, 'alert');
    expect(answer.problems).toEqual(['alert-for-static-content']);
    expect(answer.reasons).toEqual({ 'alert-for-static-content': 'Always shown.' });
    expect(() => parseAnswer('{"problem": "x"}', 'alert')).toThrow();
    expect(() => parseAnswer('[]', 'alert')).toThrow();
  });
});

describe('local server', () => {
  const target = (index: number, component: ComponentContext['component']): ComponentContext => ({
    index,
    component,
    pageTitle: 'Renew',
    precedingHeading: 'Status',
    html: `<div class="usa-${component}">x</div>`,
  });

  it('maps the server’s findings onto the extension’s checks and drops unknown ones', () => {
    const batch = [target(7, 'alert'), target(9, 'link')];
    const findings = toFindings(batch, {
      findings: [
        { index: 0, component: 'alert', check: 'alert-wrong-severity', evidence: 'Says it worked.' },
        { index: 1, component: 'link', check: 'not-a-check', evidence: 'x' },
        { index: 5, component: 'link', check: 'vague-link-text', evidence: 'x' },
      ],
      components: [],
    });
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ index: 7, component: 'alert', reason: 'Says it worked.' });
    expect(findings[0]?.check.id).toBe('alert-wrong-severity');
  });

  it('sends components in batches, reports progress and counts failures', async () => {
    const targets = Array.from({ length: 6 }, (_, i) => target(i, 'button'));
    const bodies: { components: { component: string; page_title: string }[] }[] = [];
    const fetcher = (async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      bodies.push(body);
      return new Response(
        JSON.stringify({
          findings: [{ index: 0, component: 'button', check: 'button-label-unclear', evidence: 'No verb.' }],
          components: body.components.map((_: unknown, i: number) => ({ index: i, error: i === 1 ? 'x' : null })),
        }),
      );
    }) as typeof fetch;
    const seen: number[] = [];
    const result = await checkWithServer(targets, { onComponent: (done) => seen.push(done) }, fetcher);
    expect(bodies.map((b) => b.components.length)).toEqual([4, 2]);
    expect(bodies[0]?.components[0]).toMatchObject({ component: 'button', page_title: 'Renew' });
    expect(seen).toEqual([4, 6]);
    expect(result.findings.map((f) => f.index)).toEqual([0, 4]);
    expect(result).toMatchObject({ checked: 6, failed: 2 });
  });

  it('reports a server error and treats an unreachable server as absent', async () => {
    const failing = (async () => new Response('no', { status: 502 })) as typeof fetch;
    await expect(checkWithServer([target(0, 'card')], {}, failing)).rejects.toThrow(ServerError);
    await expect(checkWithServer([target(0, 'card')], {}, failing)).rejects.toThrow('502');
    const down = (async () => {
      throw new TypeError('connection refused');
    }) as typeof fetch;
    expect(await serverInfo(down)).toBeNull();
    await expect(checkWithServer([target(0, 'card')], {}, down)).rejects.toThrow('isn’t responding');
  });

  it('keeps going when one batch fails, counting its components as failed', async () => {
    let calls = 0;
    const flaky = (async (_url: string, init?: RequestInit) => {
      calls += 1;
      if (calls === 1) return new Response('no', { status: 500 });
      const body = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          findings: [{ index: 0, component: 'button', check: 'button-label-unclear', evidence: 'No verb.' }],
          components: body.components.map((_: unknown, i: number) => ({ index: i, error: null })),
        }),
      );
    }) as typeof fetch;
    const result = await checkWithServer(
      Array.from({ length: 6 }, (_, i) => target(i, 'button')),
      {},
      flaky,
    );
    expect(result).toMatchObject({ checked: 6, failed: 4 });
    expect(result.findings.map((f) => f.index)).toEqual([4]);
  });
});

describe('on-device check', () => {
  const target = (component: Component, index = 0): ComponentContext => ({
    index,
    component,
    pageTitle: 'Apply',
    precedingHeading: 'Status',
    html: '<button class="usa-button">Submit</button>',
  });

  it('reviews buttons, links, cards and alerts, and leaves modals and accordions to the server (D30)', () => {
    const all = COMPONENTS.map((c, i) => target(c, i));
    const { review, skipped } = nanoTargets(all);
    expect(review.map((t) => t.component)).toEqual(['button', 'link', 'alert', 'card']);
    expect(skipped).toBe(2);
    expect([...NANO_COMPONENTS].sort()).toEqual(['alert', 'button', 'card', 'link']);
  });

  /** A stand-in Prompt API that fires 0 and 1 download events on every create(), as Chrome does. */
  function stubModel(state: string) {
    const answer = (component: Component) =>
      JSON.stringify(
        Object.fromEntries(promptFor(component).checks.map((c) => [c.id, { evidence: 'Fine.', applies: false }])),
      );
    let component: Component = 'button';
    const session = {
      prompt: async () => answer(component),
      clone: async () => session,
      destroy: () => {},
    };
    vi.stubGlobal('LanguageModel', {
      availability: async () => state,
      create: async (options: { initialPrompts: { content: string }[]; monitor?: (m: unknown) => void }) => {
        component =
          (['button', 'link'] as const).find((c) => options.initialPrompts[0]?.content === promptFor(c).system) ??
          'button';
        options.monitor?.({
          addEventListener: (_type: string, listener: (e: { loaded: number }) => void) => {
            listener({ loaded: 0 });
            listener({ loaded: 1 });
          },
        });
        return session;
      },
    });
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports no download when the model is already on disk', async () => {
    stubModel('available');
    const onDownload = vi.fn();
    const result = await checkComponents([target('button'), target('link', 1)], { onDownload });
    expect(onDownload).not.toHaveBeenCalled();
    expect(result).toMatchObject({ checked: 2, failed: 0, findings: [] });
  });

  it('reports download progress when the model has to download', async () => {
    stubModel('downloadable');
    const onDownload = vi.fn();
    await checkComponents([target('button')], { onDownload });
    expect(onDownload.mock.calls).toEqual([[0], [1]]);
  });
});
