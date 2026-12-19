# Inference pipeline and sampling

How a USWDS component becomes a list of findings. The same pipeline runs in three places, from one exported set
of prompts:

| Where | Code | Model |
|---|---|---|
| Reviewer API (default for the extension when running) | `eval/src/uswds_eval/reviewer_api.py` | Qwen3.5 4B in Ollama (or any model in LM Studio) |
| Extension, on-device | `extension/src/ai/nano.ts` | Gemini Nano in Chrome (buttons, links, cards and alerts only, D30) |
| Evaluation harness | `eval/src/uswds_eval/rag_eval.py` | Any of the above, scored on the eval sets |

The Python side of every step (retrieval, prompts, worked examples, model client, parsing, voting) is in
`eval/src/uswds_eval/reviewer.py`, which the API, the eval and the prompt export share; the extension's TypeScript
equivalent is `extension/src/ai/component-check.ts`.

## Steps

```
component markup + page title + nearest heading
  │
  ├─ 1. Retrieve   the component's checks and the USWDS guidance each one cites   (guidance/checks.json)
  ├─ 2. Retrieve   worked examples for that component                            (guidance/rag-examples.json)
  ├─ 3. Prompt     system = checks + guidance + instructions; prior turns = examples; user = the component
  ├─ 4. Generate   greedy decoding (Nano: Chrome's defaults), output constrained to a per-check JSON schema
  ├─ 5. Parse      {check: {evidence, applies}} → the checks that apply
  └─ 6. Cite       attach each check's USWDS guidance titles and documentation link
```

### 1. Retrieve the checks and guidance

Each component type has its own checks: 12 checks in all, with 13 component–check pairs, since unclear button
text applies to buttons and modals. Each check cites the passages of USWDS guidance it rests on. Those passages
come from the USWDS website's source (`uswds/uswds-site` at a pinned commit, public domain): 561 guidance items
in `eval/guidance/guidance.json`, built by `uv run guidance extract`.

| Component | Checks |
|---|---|
| Button | `button-for-navigation`, `button-label-unclear` |
| Link | `vague-link-text`, `link-for-action` |
| Alert | `alert-wrong-severity`, `alert-for-static-content`, `alert-type-not-in-text`, `alert-message-unhelpful` |
| Card | `card-misused` |
| Accordion | `accordion-hides-critical-content`, `accordion-too-little-content` |
| Modal | `modal-misused`, `button-label-unclear` |

The retrieval is a lookup by component type, not a search. The component is known from its USWDS class
(`usa-alert` and so on), so the right guidance is always found and nothing irrelevant is added. This keeps the
prompt short, which matters for a 4-billion-parameter model.

### 2. Retrieve worked examples

For each component there is one clean example and one example per check, taken from the **training split** of
the generated data (never dev or test). The judge model wrote each example's answer, and an answer was kept only
when it exactly matched the example's known label. 18 of the 19 slots are filled; `alert-wrong-severity` has no
example, because no judge answer matched its label. Built by `uv run rag-examples`
(`eval/src/uswds_eval/rag_examples.py`) and loaded by `reviewer.load_examples`.

The examples go into the conversation as earlier user and assistant turns, so the model sees the exact answer
format and how cautious to be before it sees the real component.

### 3. Build the prompt

**System prompt** (button, abridged):

```
You review USWDS button components on U.S. government websites against the U.S. Web Design
System guidance. Judge only against the guidance below, and only report a problem the markup clearly shows.

Problems to check for:
- button-for-navigation: A button used to navigate to another page; navigation should be a link.
  USWDS guidance: Important actions: Use buttons for the most important actions ... Linking between a
  site's pages: Use regular links instead.
- button-label-unclear: ...

Go through the problems one at a time. For each, say what in this button's markup is relevant, then answer
applies: true only if the markup clearly shows that problem, otherwise false. Most components have no problem.
```

**User turn:**

````
Page title: {page_title}
Nearest heading above the component: {preceding_heading}

```html
{html}
```
````

The prompt asks about **each check in turn, evidence first, then a yes or no** (the "per-check" format). On dev,
this was the format that stopped both small models from flagging almost every clean example. Asking for a list of
problems first left 2 of 13 clean examples alone; asking per check left 11 of 13 alone for Qwen3.5 4B (D24).

### 4. Generate

| Setting | Value | Why |
|---|---|---|
| Decoding | Greedy (temperature 0), fixed seed (API and eval; Nano below) | Most accurate in the sampling comparison below; same answer every time |
| Output | Constrained to a JSON schema: an object with one required `{evidence: string, applies: boolean}` per check | Guarantees a parseable answer that covers every check |
| Thinking | Off (`think: false` for Ollama) | Keeps answers to about 2 s; the evidence field already makes the model explain before it answers. Thinking mode wasn't compared |
| Context and length | `num_ctx` 8192, at most 1500 new tokens | The prompt plus examples fits well inside; answers are short |
| Votes | 1 | Voting cost five times as long without helping (below) |

Ollama receives the schema as `format`; LM Studio as an OpenAI-style `response_format: json_schema`. Gemini Nano
receives it as `responseConstraint`.

**Gemini Nano** runs with Chrome's default sampling, not greedy decoding. Its `topK` and `temperature` can be set
only from an extension, and in the eval's web page they're silently ignored (D24); the extension doesn't set them
either, so it runs Nano the way it was scored. Nano's answers can vary from run to run.

### 5. Parse

`parse_answer` (Python, used by the API and the eval) reads the answer object, tolerates a Markdown code fence
around it, and rejects an answer that leaves out a check. `parseAnswer` (TypeScript, used for Gemini Nano) is
looser: it expects plain JSON (the schema constraint means Nano doesn't add a fence), needs at least one of the
component's checks, and treats a missing check as not applying. The problems are the checks with `applies: true`. With
votes, a problem is kept when more than half of the votes report it (`reviewer.majority`, shared by the
eval and the API; a failed vote counts as reporting nothing), and the first matching vote's evidence is shown.

### 6. Cite

Each finding carries the check's description, the model's evidence, the titles and ids of the USWDS guidance it
rests on, and the component's USWDS documentation page. Findings are shown with what to do, and a link to the
documentation.

## Sampling method

The rubric asks for an appropriate sampling method, so we compared the options instead of taking a default (D27).
The reviewer's model (Qwen3.5 4B with worked examples) ran on dev (24 examples) and test (78) under each setting:

| Sampling | Dev: found · clean left alone | Test: planted found | Test: clean left alone | Invalid answers | Median per component |
|---|---|---|---|---|---|
| **Greedy (temperature 0), JSON schema** | 11/11 · 13/13 | **45/46** | **30/32** | 0 | **2.0 s** |
| Temperature 0.7, JSON schema | 11/11 · 13/13 | 43/46 | 28/32 | 0 | 2.3 s |
| Greedy, no schema | 11/11 · 12/13 | 45/46 | 30/32 | 0 | 2.0 s |
| Temperature 0.7, 5 votes (majority) | 11/11 · 13/13 | 43/46 | 30/32 | 0 | 10.5 s |

**Chosen: greedy decoding with the schema, one answer per component.**

- **Temperature only added mistakes.** At 0.7 the model missed two more problems and raised two more false
  alarms. The task has one right answer per check; there is nothing to gain from variety.
- **Voting recovered the false alarms but not the misses,** and took five times as long. On Gemini Nano (without
  worked examples), voting made false alarms worse (6/32 to 1/32 clean examples left alone), because Nano's mistakes are a steady bias, not
  random noise (D24).
- **The schema didn't change accuracy here,** and with worked examples the model never produced invalid JSON even
  without it. It stays on as a guarantee: it costs nothing, and the earliest feasibility run and Nano both produced
  unusable output without one.

To compare the settings yourself, add `--temperature`, `--votes` or `--no-schema` to `uv run rag-eval`, or start the
API with the same options ([Deployment](DEPLOYMENT.md)).

## Performance

- **Speed:** about 2 seconds per component for Qwen3.5 4B in Ollama on an Apple M5 Pro laptop (test median), so
  a page with 12 components takes about 25 seconds. Rules finish first, so people see results right away.
- **Batching:** the extension sends 4 components per request, so progress moves while the rest are reviewed.
- **Limits:** at most 10 components of each type and 40 per page, and component markup cut at 4,000 characters
  (the API accepts up to 6,000), so long pages stay quick.
- **Caching:** for Gemini Nano, one base session per component type holds the system prompt and examples, and is
  cloned for each component, so the examples are processed once per type.
