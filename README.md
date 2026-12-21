# USWDS Compliance Reviewer

> Independent student project. Not affiliated with or endorsed by GSA or the U.S. Web Design System (USWDS) team.

A Chrome extension that checks whether a page uses [USWDS](https://designsystem.digital.gov/)
components the way the design system's guidance says to, combining deterministic rules with a small language
model that reads each component alongside its guidance.

**Why it matters.** Nobody visits a government website for fun. People come because they have to: disaster help
after a flood, a permit they need for work, benefits for their family, often stressed and short on time. USWDS
components carry meaning for them, the way a car's lights do: cars don't all look the same, but a flashing blue light
means something, and adding one for the look would cause panic. A success message styled as a red error alert tells
someone their application failed. And usage is slipping: of 122 reachable sites on USWDS's own showcase, 35 show
little sign of USWDS today, and 51 of the 85 that use `usa-` classes still use classes removed in USWDS 2.0 or 3.0
([survey](eval/realworld/survey.md), [class audit](eval/realworld/class-audit.md)). Many fixes are easy once someone
points them out, and the people publishing pages aren't all designers.

**The gap it fills.** Accessibility checkers such as axe, WAVE and Lighthouse don't know USWDS. They can't tell
that a success message is styled as an error alert, that a button is used to go to another page, or that an
accordion hides the deadline everyone needs. USWDS tests its components in isolation, and leaves teams to check
how they're used on their own pages. This reviewer does that check.

<img width="1366" height="1089" alt="Screenshot 2026-12-21 at 10 27 05 AM" src="https://github.com/user-attachments/assets/d97afc19-8341-4887-88da-b74f67c3bccb" />

## How it works

1. **Rule checks** (instant, deterministic): 14 USWDS rules and 4 axe-core rules find problems the markup proves, such as
   an alert with no type, an accordion button that isn't a `<button>`, a typo in a `usa-` class, or a class removed
   in an older USWDS version.
2. **AI review** (judgment): for buttons, links, alerts, cards, accordions and modals, a small model (Qwen3.5 4B, 4.5 billion
   parameters) is given the component, the USWDS guidance for it and worked examples. It answers each check with evidence and a
   yes or no. It runs on a reviewer API on the same computer (Qwen3.5 4B in Ollama) or in Chrome (Gemini Nano, which reviews only buttons, links, cards
   and alerts, D30).
3. **One list:** both kinds of findings appear in a side panel. Click one to outline its element on the page.

More detail: [Architecture](docs/ARCHITECTURE.md).

## What's new

- **It checks usage, not just markup.** Accessibility checkers test markup against WCAG rules. USWDS's own tests
  cover each component in isolation. Neither asks whether a component is the right one for its content on a real
  page, which is what most USWDS guidance is about. We didn't find an existing tool that checks this.
- **Judgment calls from a small, private model.** A 4B model, grounded in the guidance text for each component,
  runs on the same computer (or inside Chrome), so page markup never leaves the machine and checks cost nothing.
- **A test set for a task with no labeled data.** Real pages rarely contain these mistakes, and nobody has labeled
  them. A teacher model planted one known problem per component, a separate judge had to find it independently,
  and the owner spot-checked the labels blind ([Evaluation](docs/EVALUATION.md)).
- **Measured choices, not defaults.** Rules vs. AI, worked examples vs. a LoRA fine-tune vs. guidance only, a local
  model vs. Chrome's built-in Gemini Nano, and greedy decoding vs. temperature sampling vs. voting were each
  compared on the same locked test set; every decision is logged with its evidence ([Decisions](docs/DECISIONS.md)).

## Results

On a locked test set of 78 generated, judge-confirmed components (46 with a planted problem, 32 clean):

| Reviewer | Planted problems found | Clean components left alone | Per component |
|---|---|---|---|
| **Qwen3.5 4B + guidance + 18 worked examples (reviewer server: install required; the default when running)** | **45/46 (98%)** | **30/32 (94%)** | **2.0 s** |
| Gemini Nano + the same prompt (in Chrome: no install; used for buttons, links, cards and alerts) | 43/46 (93%) | 21/32 (66%) | 2.7 s |
| Qwen3.5 4B, guidance only (no examples) | 39/46 (85%) | 23/32 (72%) | 2.4 s |
| Qwen3 4B untrained, guidance only | 31/46 (67%) | 29/32 (91%) | 8.6 s |
| Qwen3 4B LoRA fine-tune | 30/46 (65%) | 29/32 (91%) | 2.4 s |
| Qwen3 4B untrained + 18 worked examples | 43/46 (93%) | 30/32 (94%) | 4.8 s |

Worked examples in the prompt did more than fine-tuning: the LoRA made the model faster, not more accurate. Greedy
decoding with a JSON schema beat temperature sampling and voting. The scores use a judge model's labels; in a blind
spot-check, the owner agreed with 44 of 53 of them, and in that sample the model found every problem the owner saw. Full results and limits: [Evaluation](docs/EVALUATION.md).

## Quick start

Needs Node, [uv](https://docs.astral.sh/uv/) and [Ollama](https://ollama.com/).

```sh
scripts/try-local-server.sh      # starts Ollama + the reviewer API, builds the extension, serves test pages
```

Then load `extension/.output/chrome-mv3` in `chrome://extensions` (Developer mode → **Load unpacked**), open
`http://127.0.0.1:8080/test-pages/ai-components.html`, click the toolbar icon and click **Check this page**. Step by
step: [Deployment](docs/DEPLOYMENT.md).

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

## License

[Apache License 2.0](LICENSE).
