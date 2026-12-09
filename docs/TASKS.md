# Task List

Local task tracker, used in place of GitHub issues. The full plan is in [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).
Check items off as they're done, and add notes under each task.

**Due:** ~Dec 21, 2026 (confirm the exact date)

**Approach (decided Dec 9):** build in small vertical slices, each one working end to end before the next starts.
The extension comes first, without AI, and runs in Chrome and Firefox (Safari dropped Dec 9). Model work follows. The model,
its evaluation and the sampling experiment are worth 40+ of the 100 rubric points, so keep extension slices short.

Labels: `data` `model` `eval` `infra` `extension` `docs` `stretch` `blocker`

---

## Open questions
- [ ] Confirm the exact due date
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

## Slice 2 · axe-core alongside the rules `extension`
- [ ] Run axe-core in the content script; show its results in the same findings list, labeled by source
- **Done when:** the side-by-side story works: axe finds nothing on a page where USWDS rules do

---

## Model track (the original Week 1 plan, still in this order)

### Feasibility test `eval` `model`
- [ ] Write ~20 broken USWDS snippets by hand (cover both rule-catchable and judgment errors)
- [ ] Run them through axe-core, the extension's rules, 1–2 candidate ~3B base models (from models WebLLM supports), and Claude on Bedrock
- **Done when:** a base model is picked and the go / switch-to-fallback decision is made

### Data pipeline `data`
- [ ] Render the official USWDS component examples with Playwright (8–10 components)
- [ ] Script to break them: deprecated/misspelled classes, missing ARIA, broken structure, hard-coded colors, judgment-type errors
- [ ] JSON findings format: reuse the extension's `Finding` type (`rule, severity, selector, explanation, suggestedFix`)
- [ ] Hand-label ~50 real .gov snippets
- **Done when:** training data and an eval set exist, with some error types held out entirely

### Scoring and baselines `eval`
- [ ] Scoring script: precision and recall per error type, with rule-catchable and judgment errors reported separately
- [ ] Baseline results: axe-core, the extension's rules, the base model, Claude on Bedrock
- [ ] **Lock the eval set**
- **Done when:** the baseline rows of the results table are filled in

### LoRA training `model`
- [ ] First training run; review its mistakes; second run
- **Done when:** a trained adapter exists

### Evaluation and sampling `eval`
- [ ] Evaluate the LoRA model on the locked eval set
- [ ] Sampling comparison: greedy, temperature/top-p, JSON-schema-constrained decoding, self-consistency (5 samples, keep findings in 3 or more)
- [ ] Record accuracy, valid-output rate and latency for each method
- **Done when:** the main results table is complete (this is the safety net)

---

## Integration track

### Endpoint and API `infra`
- [ ] SageMaker real-time endpoint (vLLM-based container + adapter)
- [ ] API Gateway (API key, usage limits) + Lambda (batching, removing page text)
- [ ] Small load test
- **Done when:** the endpoint works and there are latency and throughput numbers

### Extension calls the model `extension`
- [ ] Split the page into chunks by `usa-` component; send the ambiguous ones to the API
- [ ] Merge model findings into the list, labeled by source
- [ ] Update the Firefox `data_collection_permissions` to `websiteContent` and document what is sent
- **Done when:** it works on a real .gov page

### Documentation `docs`
- [ ] Architecture overview, model card, API reference, deployment steps, sampling write-up with data, evaluation results
- **Done when:** all five documentation areas the rubric lists are covered

### Demo `docs`
- [ ] Rehearse: axe and this extension side by side
- [ ] Record a backup video
- [ ] **Shut down the endpoints**

---

## Stretch (only if the schedule gets ahead) `stretch`
- [ ] WebLLM in-browser model: merge the LoRA, quantize to 4-bit, convert with MLC-LLM, run it in the extension. One day maximum.
  WebGPU support differs between Chrome and Firefox; check before starting.

## Fallbacks
- **The LoRA barely beats the base model:** present the cost argument and analyze where small models fall short
- **The extension slips:** demo the API with a simple Gradio side-by-side page
- **The model track isn't feasible:** switch to music library metadata normalization
