# Task List

Local task tracker, used in place of GitHub issues. The full plan is in [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).
Check items off as they're done, and add notes under each task.

**Due:** Dec 21, 2026

**Approach (decided Dec 9):** build in small vertical slices, each one working end to end before the next starts.
The extension comes first, without AI, and ran in Chrome and Firefox (Safari dropped Dec 9; Firefox dropped Dec 18, D32, so it's Chrome only now). Model work follows. The model,
its evaluation and the sampling experiment are worth 40+ of the 100 rubric points, so keep extension slices short.

Labels: `data` `model` `eval` `infra` `extension` `docs` `stretch` `blocker`

`[~]` = no longer needed or not done; the note says what replaced it or why.

Only **Finish line** is current. The tracks below it are the original plan, kept for the record; every item
there is now checked off or marked `[~]`.

---

## Open questions
- [x] Confirm the exact due date: Dec 21, 2026
- [ ] Instructor/TA answer on sharing the repo (public vs. private, README vs. separate report)
- [x] GPU access: available, no quota requests needed

---

## Slice 1 · Rules-only extension in Chrome and Firefox `extension` (Dec 9)
- [x] WXT + TypeScript scaffold in `extension/`, Manifest V3 for all browsers, `activeTab` + `scripting` only
- [x] Popup: Scan button, findings list, click a finding to scroll to it, Clear
- [x] Content script: run rules, outline flagged elements
- [x] Rules: unknown `usa-` class (list generated from the USWDS package), alert structure, accordion button/ARIA, button element
- [x] Unit tests, including zero false positives on the official USWDS test templates
- [x] End-to-end tests of the content script in Chromium and Firefox
- [x] Local test page with correct and broken components
- [x] README disclaimer (independent student project, not affiliated with GSA/USWDS)
- [x] Manual check in Chrome
- [x] Manual check in Firefox
- [x] Try it on a real .gov site: designsystem.digital.gov found 0 errors and 2 warnings in 243 USWDS elements
  - The warnings are `usa-nav__primary--mobile` / `--desktop`, site-specific modifiers the USWDS team added to
    its own nav. Technically not USWDS classes, but intentional, which is a gray area a class-list rule can't judge.
    Good example of a judgment-type case for the model track and the write-up.
- **Done when:** scanning the test page shows the expected findings in Chrome and Firefox

## Slice 2 · axe-core alongside the rules `extension` (dropped, D29)
- ~~Run axe-core in the content script; show its results in the same findings list, labeled by source~~
  Dropped Dec 18: axe has its own extension, so the demo shows it beside ours instead. The four mapped axe rules
  stay (D20).

---

## Finish line (Dec 18–21, current focus)
Checked against the rubric on Dec 18. Order matters: each item feeds the docs and the demo.

- [x] LoRA test results logged in D25 and committed `model`
  - Test: LoRA 30/46 found, 29/32 clean left alone, 2.4 s; untrained 31/46, 29/32, 8.6 s; untrained + worked
    examples 43/46, 30/32. Training made it faster, not more accurate.
- [x] Sampling comparison on the deployed model: greedy vs. temperature vs. 5-way voting, with and without the
  JSON schema; accuracy, valid-output rate, speed (Inference pipeline: "appropriate sampling method") `eval`
  - D27: greedy with the schema is best (test 45/46, 30/32, 2.0 s); temperature added mistakes, voting cost 5x.
- [x] Reviewer API: a local service, `POST /review` with markup, title and heading, returning per-check findings;
  same prompt and worked examples as the eval (Environment setup: "accessible via an API endpoint") `infra`
- [x] Extension: "use local server" option next to on-device Gemini Nano `extension` (D26)
- [x] `scripts/try-local-server.sh`: starts Ollama, the reviewer API and the test pages, builds the extension, and
  stops what it started on Ctrl-C `infra`
- [x] Extension in a side panel; one "Check this page" for rules and AI with combined results; clicking a finding
  outlines its element (D28) `extension`
- [~] Owner checks the side panel in Firefox *(dropped with Firefox, D32)*
- [ ] Owner checks the "click the icon on this tab" message after switching tabs (can be done during the rehearsal)
- [x] Owner spot-check of the judge, about 60 test examples (Model functionality: "thoughtful evaluation") `eval`
  - Dec 18: owner agreed with 44 of 53 scored labels (83%), under D24's 1-in-5 limit. Against the owner's
    answers, Qwen3.5 found 22/22 and left 21/28 alone. D31's condition (many bad labels) isn't met.
- [x] Commit `eval/generated/` (training data and eval sets) for reproducibility `data`
- [x] Docs: architecture overview, model card, API reference, deployment and run steps, sampling write-up,
  evaluation results; README entry point (Technical documentation) `docs`
  - Dec 18: `docs/ARCHITECTURE.md`, `MODEL.md`, `INFERENCE.md` (with sampling), `API.md`, `DEPLOYMENT.md`,
    `EVALUATION.md`; README rewritten as the entry point; extension README updated for the side panel.
  - Dec 18: spot-check results added to `EVALUATION.md`.
- [ ] Demo: script (axe next to the extension on a real page, Nano vs. API), rehearsal (recorded, as the fallback) `docs`
  - Dec 18: script in `docs/DEMO.md` and slides in `slides/` (axe on the demo test page, not a real site); the
    spot-check result is in the talk and slides. Still to do: a recorded rehearsal.
- [x] Decide: drop the axe-core slice (show axe separately in the demo) *(D29, Dec 18)*
- [~] Claude on Bedrock as the frontier baseline, same prompt and schema *(dropped, D31: the local model leaves
  little room above it, and the spot-check checks the labels; revisit if the spot-check finds many bad labels)*
- [ ] *If time allows:* split `button-label-unclear` into `button-label-no-verb` (noun-phrase plant) and
  `button-label-vague` (vague or 10+ word plants) `eval` `extension`
  - **Why:** Nano flagged "Renew your permit" as not leading with a verb (owner's screenshot, Dec 18). On test,
    Nano's false alarms on this check are 8/20; Qwen3.5's are 0/20. But Qwen3.5 also
    flagged "Renew your permit" in a live API request the same day, so the server model isn't immune.
  - **Steps:**
    1. Relabel the 19 valid planted examples from their recorded `plant`; clean examples stay clean.
    2. Rebuild the button and modal worked examples with the judge.
    3. Run Qwen3.5 and Nano on dev; only if the split helps, run test once.
    4. Regenerate the extension's prompts, titles and fixes.
  - **Cost:** about 2–3 h. Needs the judge loaded in LM Studio and Chrome on CDP port 9333.
  - **Record:** note in D24 that the change came after seeing this check's test numbers. D25 and D27 stay on the
    12-check version.
  - **Smaller alternative:** a panel note that Nano gives more false alarms than the reviewer server.
- **Done when:** every rubric area has its evidence in the docs and the demo is recorded

| Day | Work |
|---|---|
| Dec 18 | LoRA test results; sampling comparison; start the reviewer API |
| Dec 19 | Finish the API and the extension's server option; owner spot-check; start the docs |
| Dec 20 | Finish the docs; demo script, recorded rehearsal |
| Dec 21 | Buffer and submit |

## RAG reviewer track (D24, done Dec 18)
- [x] Gemini Nano alert check in the popup, prototype (O9 option 2)
- [x] Owner tries the AI check on `extension/test-pages/ai-components.html` *(Dec 18, with the local server; led
  to D28)*
- [x] Checks for six components from the taxonomy's judgment issues (`eval/guidance/checks.json`)
- [x] Generator: one planted problem or none, judge-confirmed (`uv run component-generate`)
- [x] Generate dev and test sets
  - Dec 16: all written (dev 31, test 88, none failed); judging paused at 2 of 119. Rerunning
    `uv run component-generate --split dev && uv run component-generate --split test` resumes the judging only.
- [x] Blind spot-check page (`uv run spot-check`)
- [~] Owner spot-checks about 10 test examples per component; judge agreement with the owner *(moved to Finish line)*
- [x] Eval harness drives real Chrome (Prompt API on a local page) and scores Gemini Nano per check (`uv run rag-eval`)
- [x] Score Gemini Nano and Qwen3.5 4B on dev, then test
  - Dec 17: per-check prompt adopted after dev trials. Test: Qwen 39/46 found, 23/32 clean left alone;
    Nano 42/46, 6/32 (flags nearly everything). Details in D24.
- [x] Owner decides how to handle Nano's false alarms: worked examples in the prompt (D24)
  - Dec 17, test: Nano 36/46 found, 20/32 clean left alone (was 6/32); Qwen 43/46, 25/32.
- [x] Fill the missing worked-example slots from a bigger train run, re-test on dev
  - Dec 17: full train split generated (123 of 138 valid); 18 of 19 slots filled (missing
    `alert-wrong-severity`). Dev: Nano 10/11 found, 9–11/13 clean left alone; Qwen 11/11, 13/13.
- [x] Re-run test with the 18 worked examples
  - Dec 17: Qwen 45/46 found, 30/32 clean left alone; Nano 43/46, 21/32 (clean accordions and modals 0/9).
- [x] Extension: six-component check in place of the alert-only prototype
- [x] Commit the RAG track work (generator, spot-check, rag-eval, extension check, D24)
- [x] LoRA comparison on the same eval (D25)
- **Done when:** Nano's scores per check on the test set, with judge agreement, are in the docs

## Model track (the original Week 1 plan)

D24 (Dec 16) moved the eval to generated, model-checked examples and made the RAG reviewer the main
system. Items marked *(replaced by D24)* are kept for the record; the rest still apply to the LoRA comparison.

### Feasibility test `eval` `model`
- [~] Write ~20 broken USWDS snippets by hand (cover both rule-catchable and judgment errors) *(replaced by D24)*
  - The generator plants one problem per example; rule-catchable problems are left to the extension's rules.
- [~] Run them through axe-core, the extension's rules, 1–2 candidate ~3B base models (from models WebLLM supports), and Claude on Bedrock *(replaced by D24)*
  - Feasibility runs with Ollama models informed the base model (D8); Qwen3.5 4B was then chosen on the D24 eval.
    Claude on Bedrock wasn't run (D31).
- **Done when:** a base model is picked and the go / switch-to-fallback decision is made

### Data pipeline `data`
- [~] Render the official USWDS component examples with Playwright (8–10 components) *(replaced by D24)*
- [~] Script to break them: deprecated/misspelled classes, missing ARIA, broken structure, hard-coded colors, judgment-type errors *(replaced by D24)*
- [x] JSON findings format: reuse the extension's `Finding` type (`rule, severity, selector, explanation, suggestedFix`)
  - AI findings become `Finding`s in `extension/src/ai/component-check.ts` (`aiFinding`).
- [~] Hand-label ~50 real .gov snippets *(replaced by D24)*
  - Replaced by the owner's blind spot-check of about 60 generated test examples, which measures the judge.
- **Done when:** training data and an eval set exist, with some error types held out entirely

### Scoring and baselines `eval`
- [x] Scoring script: precision and recall per error type, with rule-catchable and judgment errors reported separately
  - `uv run rag-eval` scores planted problems found and clean examples left alone, per check and component.
    The rules are scored separately ([Evaluation](EVALUATION.md#rule-checks)).
- [x] Baseline results: axe-core, the extension's rules, the base model, Claude on Bedrock
  - Done: untrained Qwen3 4B, Qwen3.5 4B with guidance only, Gemini Nano, the rules; axe is shown in the demo
    (D29). Not done: Claude on Bedrock (dropped, D31).
- [~] **Lock the eval set** *(replaced by D24)*
  - The test split is fixed by scenario in `component_generate.py` (seeded); judged test examples are the locked set.
- **Done when:** the baseline rows of the results table are filled in

### LoRA training `model`
- [x] First training run; review its mistakes; second run
  - One run (D25, `docs/MODEL.md`). The second run (planted-only labels, other settings) is listed as next
    work: worked examples beat the adapter by the margin set in advance.
- **Done when:** a trained adapter exists

### Evaluation and sampling `eval`
- [x] Evaluate the LoRA model on the locked eval set *(test: 30/46 found, 29/32 clean left alone)*
- [x] Sampling comparison: greedy, temperature/top-p, JSON-schema-constrained decoding, self-consistency (5 samples, keep findings in 3 or more)
  - D27, on the deployed model: greedy, temperature 0.7, 5-way voting, with and without the schema.
- [x] Record accuracy, valid-output rate and latency for each method *(D27, `docs/INFERENCE.md`)*
- **Done when:** the main results table is complete (this is the safety net)

---

## Integration track

### Endpoint and API `infra`
- D24: the deployed reviewer runs on the device (Gemini Nano), so a hosted endpoint is only needed if the LoRA
  model is demoed or served.
- D26: the endpoint is the local reviewer API (FastAPI on 127.0.0.1:8787), not a cloud service. Cloud options
  for later are compared in [NANO_GAP.md](NANO_GAP.md#beyond-nano-cloud-models-with-the-users-own-account-or-key).
- [~] SageMaker real-time endpoint (vLLM-based container + adapter) *(replaced by D24)*
- [~] API Gateway (API key, usage limits) + Lambda (batching, removing page text) *(replaced by D24)*
- [~] Small load test *(replaced by D24)*
- **Done when:** the endpoint works and there are latency and throughput numbers

### Extension calls the model `extension`
- [x] Split the page into chunks by `usa-` component *(D24: sent to Gemini Nano on the device, not an API)*
- [x] Merge model findings into the list, labeled by source *(popup "Component content" panel, AI tag)*
- [~] Update the Firefox `data_collection_permissions` to `websiteContent` and document what is sent *(replaced by D24 and D26: the AI review goes to Gemini Nano on the device or to the reviewer server on the
  user's own computer; nothing goes to the developer or a third party, so it stays `none`)*
- **Done when:** it works on a real .gov page

### Documentation `docs`
- [x] Architecture overview, model card, API reference, deployment steps, sampling write-up with data, evaluation results *(see Finish line)*
- **Done when:** all five documentation areas the rubric lists are covered

### Demo `docs`
- [~] Rehearse: axe and this extension side by side *(moved to Finish line; axe is shown separately, D29)*
- [~] Record the rehearsal (screen recording, one take; the fallback if the live demo fails) *(moved to Finish line)*
- [~] **Shut down the endpoints** *(nothing runs in the cloud, D26. A Bedrock baseline, if run, calls
  on-demand models and leaves nothing running)*

---

## Stretch (only if the schedule gets ahead) `stretch`
- [~] *(not done: Gemini Nano covers in-browser review, D24 and D30)* WebLLM in-browser model: merge the LoRA, quantize to 4-bit, convert with MLC-LLM, run it in the extension. One day maximum.
  WebGPU support differs between Chrome and Firefox; check before starting.

## Fallbacks
- **The LoRA barely beats the base model:** present the cost argument and analyze where small models fall short
  - This happened (D25): the adapter tied the base model, and worked examples won. `docs/MODEL.md` reports it.
- **The extension slips:** demo the API with a simple Gradio side-by-side page
- **The model track isn't feasible:** switch to music library metadata normalization
