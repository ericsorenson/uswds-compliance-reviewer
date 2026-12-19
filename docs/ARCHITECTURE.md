# Architecture

The USWDS Compliance Reviewer checks whether a web page uses [U.S. Web Design System](https://designsystem.digital.gov/)
(USWDS) components the way the design system's guidance says to. It has two layers:

- **Rule checks** catch problems that markup alone proves, such as an alert with no type or an accordion button
  that isn't a `<button>`. They are deterministic and instant.
- **An AI review** catches problems that need judgment, such as a success message shown in an error alert, a
  button used to go to another page, or link text like "click here". A small language model reads each
  component with the USWDS guidance for it and says whether each check applies.

General accessibility checkers (axe, WAVE, Lighthouse) don't know USWDS. USWDS itself notes that its components
are tested in isolation, and that teams need to check how they're used on their own pages. This project fills
that gap.

## System overview

```
┌─────────────────────────────────── Chrome ───────────────────────────────────┐
│                                                                              │
│  Side panel  ── "Check this page" ──▶  Content script (injected on click)    │
│    │   ▲                                 ├─ Rule checks + 4 axe-core rules   │
│    │   └──── findings, highlights ◀──────┤   → outlines flagged elements     │
│    │                                     └─ Collects components for the AI   │
│    │                                        (markup, page title, heading)    │
│    │                                                                         │
│    ├─▶ Gemini Nano (on-device; buttons, links, cards, alerts)  ── option A   │
│    │                                                                         │
└────┼─────────────────────────────────────────────────────────────────────────┘
     │  HTTP, 127.0.0.1 only                                    ── option B
     ▼
┌───────────── Reviewer API (FastAPI, eval/src/uswds_eval/reviewer_api.py) ────┐
│  per component: look up its checks + USWDS guidance + worked examples,       │
│  build the prompt, ask the model with a JSON schema, parse, add citations    │
└────┬─────────────────────────────────────────────────────────────────────────┘
     ▼
  Ollama (qwen3.5:4b, default)  or  LM Studio (any model, e.g. the LoRA)
```

Both AI options use the **same prompt, worked examples and answer schema**, exported once from the evaluation
harness (`uv run rag-export` writes `eval/guidance/rag-prompts.json`; the extension copies it with
`npm run generate:guidance`). The configuration the evaluation scores is the configuration that ships (in Nano mode, for a subset of components, D30).

## Components

| Part | Where | What it does |
|---|---|---|
| Side panel | `extension/src/entrypoints/sidepanel/` | The UI: one "Check this page" button, results grouped by problem, "show on page", model choice |
| Background script | `extension/src/entrypoints/background.ts` | Opens the side panel when the toolbar icon is clicked |
| Content script | `extension/src/entrypoints/scanner.content.ts` | Runs the rules, outlines elements, collects components for the AI, highlights a chosen element |
| Rules | `extension/src/rules/` | 14 USWDS rules and 4 mapped axe-core rules ([extension README](../extension/README.md#rules)) |
| On-device AI | `extension/src/ai/nano.ts` | Gemini Nano through Chrome's Prompt API |
| Server client | `extension/src/ai/server.ts` | Calls the reviewer API in batches of 4 components |
| Reviewer API | `eval/src/uswds_eval/reviewer_api.py` | The AI reviewer as an HTTP service ([API reference](API.md)) |
| Reviewer core | `eval/src/uswds_eval/reviewer.py` | Checks, prompts, worked examples, model client and voting, shared by the API, the eval and the prompt export |
| Evaluation harness | `eval/` | Generates and scores the eval sets, trains the LoRA, exports the prompts ([evaluation](EVALUATION.md)) |

## What happens on "Check this page"

1. **Permission.** The extension can read a page only after the user clicks its toolbar icon on that page
   (`activeTab`). That click opens the side panel. There are no host permissions, and nothing reads pages in the
   background (the background script only opens the panel).
2. **Rules.** The side panel injects the content script into the tab, which runs the rules against the live
   page, outlines flagged elements (solid red error, dashed amber warning, dotted teal to review) and returns
   the findings. This takes well under a second, and results appear right away.
3. **Components.** If the AI review is on, the content script collects up to 10 of each component type and 40
   in all: buttons, links, alerts, cards, accordions and modals (with Gemini Nano, only buttons, links, cards and
   alerts; the panel says how many it skipped, D30). For each it sends the component's markup
   (with the sentence around a button or link), the page title and the nearest heading above it.
4. **AI review.** The side panel sends the components to the chosen model (details in
   [Inference pipeline](INFERENCE.md)) and adds the AI findings to the same list. They're tagged "AI" and
   counted under "To review", because they are judgment calls rather than rule failures.
5. **Show on page.** Clicking a finding scrolls to its element and keeps a blue outline on it. If the element
   is hidden, such as inside a closed modal, the panel says so.

## Privacy and security

- **On-device (Gemini Nano):** the page's markup never leaves the computer.
- **Reviewer API:** listens on `127.0.0.1` only, and its CORS policy admits only Chrome extension origins
  (`chrome-extension://`). Markup goes from the browser to a process on the same computer.
- **No credentials** are stored in the extension, and no cloud service is called. D26 explains why the model
  isn't hosted in the cloud.
- Chrome only for now; Firefox support was removed to keep the project simple (D32).

## Design decisions

The reasoning behind each choice is logged with its evidence in [DECISIONS.md](DECISIONS.md). The ones that shape
the architecture:

| Decision | Summary |
|---|---|
| D5 | Rules first, AI second |
| D24 | Retrieval-augmented reviewer, scored on generated, judge-checked examples |
| D25 | LoRA trained and compared; worked examples in the prompt beat it |
| D26 | The reviewer as a local API, and a server option in the extension |
| D27 | Greedy decoding with a JSON schema |
| D28 | Side panel; one button for rules and AI together |
| D30 | Gemini Nano reviews only buttons, links, cards and alerts |
| D32 | Chrome only for now; Firefox support removed |
