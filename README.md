# USWDS Compliance Reviewer

> Independent student project. Not affiliated with or endorsed by GSA or the U.S. Web Design System (USWDS) team.

A Chrome and Firefox extension that checks whether a page uses [USWDS](https://designsystem.digital.gov/)
components the way the design system's guidance says to, combining deterministic rules with a small language
model that reads each component alongside its guidance.

**The gap it fills.** Accessibility checkers such as axe, WAVE and Lighthouse don't know USWDS. They can't tell
that a success message is styled as an error alert, that a button is used to go to another page, or that an
accordion hides the deadline everyone needs. USWDS tests its components in isolation, and leaves teams to check
how they're used on their own pages. This reviewer does that check.

## How it works

1. **Rule checks** (instant, certain): 14 USWDS rules and 4 axe-core rules find problems the markup proves, such as
   an alert with no type, an accordion button that isn't a `<button>`, a typo in a `usa-` class, or a class removed
   in an older USWDS version.
2. **AI review** (judgment): for buttons, links, alerts, cards, accordions and modals, a 4-billion-parameter model is
   given the component, the USWDS guidance for it and worked examples. It answers each check with evidence and a
   yes or no. It runs on a reviewer API on the same computer (Qwen3.5 4B in Ollama) or in Chrome (Gemini Nano).
3. **One list:** both kinds of findings appear in a side panel. Click one to outline its element on the page.

More detail: [Architecture](docs/ARCHITECTURE.md).

## Results

On a locked test set of 78 generated, judge-confirmed components (46 with a planted problem, 32 clean):

| Reviewer | Planted problems found | Clean components left alone | Per component |
|---|---|---|---|
| **Qwen3.5 4B + guidance + 18 worked examples (shipped)** | **45/46 (98%)** | **30/32 (94%)** | **2.0 s** |
| Gemini Nano + the same prompt | 43/46 (93%) | 21/32 (66%) | 2.7 s |
| Qwen3.5 4B, guidance only (no examples) | 39/46 (85%) | 23/32 (72%) | 2.4 s |
| Qwen3 4B LoRA fine-tune | 30/46 (65%) | 29/32 (91%) | 2.4 s |
| Qwen3 4B untrained + 18 worked examples | 43/46 (93%) | 30/32 (94%) | 4.8 s |

Worked examples in the prompt did more than fine-tuning: the LoRA made the model faster, not more accurate. Greedy
decoding with a JSON schema beat temperature sampling and voting. The scores use a judge model's labels; in a blind
spot-check, the owner agreed with 44 of 53 of them, and the model found every problem the owner saw. Full results and limits: [Evaluation](docs/EVALUATION.md).

## Quick start

Needs Node, [uv](https://docs.astral.sh/uv/) and [Ollama](https://ollama.com/).

```sh
scripts/try-local-server.sh      # starts Ollama + the reviewer API, builds the extension, serves test pages
```

Then load `extension/.output/chrome-mv3` in `chrome://extensions` (Developer mode → **Load unpacked**), open
`http://127.0.0.1:8080/test-pages/ai-components.html`, click the toolbar icon and click **Check this page**. Step by
step, including Firefox: [Deployment](docs/DEPLOYMENT.md).

## Documentation

| Document | Covers |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | The parts, how a check flows through them, privacy |
| [Model card](docs/MODEL.md) | The models, why a prompted small model, the LoRA fine-tune, limitations |
| [Inference pipeline](docs/INFERENCE.md) | Retrieval, prompt, decoding and parsing; the **sampling method** comparison |
| [Reviewer API](docs/API.md) | Endpoints, request and response, errors, security, server options |
| [Deployment](docs/DEPLOYMENT.md) | Running it locally; reproducing the evaluation and the LoRA |
| [Evaluation](docs/EVALUATION.md) | How the test set was made, metrics, all results, limitations |
| [Extension README](extension/README.md) | The rules, development and tests |
| [Nano vs. Qwen](docs/NANO_GAP.md) | Where Gemini Nano falls behind, the patterns, ways to close the gap, and cloud model options |
| [Demo script](docs/DEMO.md) | The 15-minute presentation: talk, demo steps, likely questions |
| [Decisions](docs/DECISIONS.md) | Every design decision with its options, evidence and who decided |
| [Tasks](docs/TASKS.md) | The project's task list |

## Repository

| Folder | Contents |
|---|---|
| [`extension/`](extension/) | The browser extension (WXT, TypeScript): side panel, rules, on-device AI, server client |
| [`eval/`](eval/) | Python: example generation, scoring, worked examples, LoRA training, the reviewer API |
| [`eval/generated/`](eval/generated/) | The generated train, dev and test sets, and the LoRA training data |
| [`eval/baselines/`](eval/baselines/) | Every scored result as JSON |
| [`eval/guidance/`](eval/guidance/) | USWDS guidance passages, the checks, worked examples, the exported prompts |
| [`scripts/`](scripts/) | `try-local-server.sh` |
| [`slides/`](slides/) | The presentation (reveal.js): `npm install && npm start` |
| [`docs/`](docs/) | The documents above |

USWDS guidance text comes from the public-domain [uswds-site](https://github.com/uswds/uswds-site) repository.
