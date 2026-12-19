# Decision log

Why the project looks the way it does. One entry per decision: the question, the options we considered,
the evidence, what we chose and who chose it, and what would change our mind. New decisions are added as
they are made, and reversed decisions stay in the log (marked as reversed) rather than being deleted.

**Who decided:**
- **Owner:** the student's call.
- **Recommended → accepted:** proposed by Claude Code and approved by the student.
- **Joint:** worked out together.

**Kinds of evidence:**
- **Measured:** an experiment or survey with results in the repo.
- **Prototype:** we built it, tried it, and kept or reversed it.
- **Constraint:** the deadline, the rubric, cost, or tooling limits.
- **Reasoning:** argued from the design. Weakest, so we use it only when nothing better is available.

## Summary

| # | Decision | Status | Evidence | Rubric criterion it supports |
|---|---|---|---|---|
| D1 | Build a USWDS compliance reviewer | Decided | Reasoning, constraint | Innovation |
| D2 | Deliver it as a browser extension | Decided | Reasoning | Demo, innovation |
| D3 | Chrome and Firefox only | Replaced by D32 (Chrome only) | Prototype | Environment |
| D4 | WXT as the extension framework | Decided | Prototype | Environment |
| D5 | Rules first, AI second | Decided | Reasoning, measured | Model functionality, innovation |
| D6 | Biome for lint and formatting | Decided | Reasoning | Documentation (code quality) |
| D7 | A fixed list of issue types (20, now 31) | Decided | Reasoning | Model functionality (evaluation) |
| D8 | Base model: chosen from eval data, not yet | Decided (process) | Measured (preliminary) | Model functionality |
| D9 | Eval design: dev set + locked test sets | Decided (draft) | Reasoning | Model functionality (evaluation) |
| D10 | The student labels; no Claude pre-labels | Decided | Reasoning | Model functionality (evaluation) |
| D11 | Real-world cases from the USWDS showcase | Decided | Measured | Model functionality (evaluation) |
| D12 | Survey crawl: homepage + 2 linked pages | Decided | Constraint | Model functionality (evaluation) |
| D13 | Judge every site against USWDS 3; outdated classes are their own issue | Decided | Measured | Evaluation, product |
| D14 | Code checks what code can; the LLM makes judgment calls only | Decided | Measured, reasoning | Innovation, model functionality |
| D15 | Claude on Bedrock is a baseline, run through the eval harness | Replaced by D31 | Reasoning | Innovation |
| D16 | Issues are grounded in the official USWDS guidance, pinned to one commit | Decided | Measured | Evaluation, documentation |
| D17 | 17 judgment issues: the 8 existing plus 9 new; 10 low-priority dropped | Decided | Measured (guidance citations) | Model functionality, evaluation |
| D18 | Finish all 13 rule-catchable issues before the first judgment slice | Decided, done | Measured | Model functionality, environment |
| D19 | First judgment slice: `alert-wrong-severity`, end to end | Decided | Reasoning | Model functionality, innovation |
| D20 | Custom `usa-` classes are a notice, not a defect; typos stay warnings | Decided | Official docs, measured | Model functionality, documentation |
| D21 | LoRA fine-tuning with Claude as teacher, tested against three cheaper approaches | Decided; teacher and training replaced by D24 and D25 | Reasoning, rubric | Model functionality, innovation |
| D22 | Alert labels are blind to the styled type; the outcome is derived | Decided | Reasoning (anchoring), measured | Evaluation design |
| D23 | Alerts judged only against the USWDS guidance; real alerts don't check teachers | Decided | Measured (train sample) | Evaluation design, model functionality |
| D24 | RAG reviewer first, scored on generated, model-checked examples; LoRA compared after | Decided | Reasoning, rubric, trial | Evaluation design, model functionality |
| D25 | LoRA on Qwen3 4B with MLX (Qwen3.5 4B couldn't be trained locally), on per-check answers from the train split | Decided | Rubric, comparison with D24 | Model functionality |
| D26 | The reviewer as a local API, and a "local server" option in the extension | Decided | Rubric (API endpoint), D24 and D25 results | Environment setup, inference pipeline |
| D27 | Greedy decoding with a JSON schema, one answer per component | Decided | Sampling comparison on dev and test | Inference pipeline, sampling |
| D28 | Side panel instead of a popup; one "Check this page" runs the rules and the AI review together | Decided | Owner trial of the extension | Demo, innovation |
| D29 | Drop slice 2 (the full axe-core run in the extension); keep the four mapped axe rules | Decided | Reasoning, deadline | Innovation, demo |
| D30 | Gemini Nano reviews only buttons, links, cards and alerts; modals and accordions need the reviewer server | Decided | Nano vs. Qwen analysis (NANO_GAP.md) | Model functionality, demo |
| D31 | No Claude-on-Bedrock baseline; the owner's spot-check checks the labels instead | Decided | Test results, deadline | Innovation, model functionality |
| D32 | Chrome only for now; Firefox support removed | Decided | Simplicity, deadline | Environment, demo |
| O3 | What the model sees: markup only vs. with text | Resolved: markup with text, kept on the device (D24, D26) | — | Innovation, environment |
| O4 | Training data source | Decided in D21 (alert slice) | — | Model functionality |
| O5 | Where training runs | Resolved: local GPU with MLX (D25) | — | Model functionality |
| O6 | Serving architecture | Resolved: local FastAPI service over Ollama (D26) | — | Environment, inference pipeline |
| O7 | Sampling methods to compare | Resolved: compared, greedy chosen (D27) | — | Inference pipeline, documentation |
| O8 | Eval size vs. labeling time | Resolved: generated sets with an owner spot-check (D24) | — | Evaluation |
| O9 | In-browser model (stretch) | Resolved: option 2, Gemini Nano (D24, D30) | — | Innovation |
| O10 | Guidance in the prompt vs. learned by fine-tuning | Resolved: prompt with worked examples beat the LoRA (D25) | — | Innovation, inference pipeline |

---

## Decided

### D1. Build a USWDS compliance reviewer
*Dec 7 (planning session) · Owner*

- **Question:** What should the final project be?
- **Options:**
  - USWDS compliance reviewer
  - Music library metadata normalization
  - Ambient music / audio upsampling
  - Coffee roasting or goal management tools
  - A PR-review bot
- **Evidence:** Existing tools (axe-core, WAVE, Lighthouse) check general accessibility, but not whether USWDS
  components are used correctly. USWDS tests its components in isolation and tells teams to test them in
  the context of their own site. The task can be evaluated: issues are either present or not, and they can
  be labeled. Audio upsampling would be hard to evaluate. Coffee roasting and goal management would have
  vague success criteria.
- **Decision:** USWDS compliance reviewer. Music metadata normalization is the fallback.
- **Would change our mind:** if the feasibility test had shown that small models can't do the task at all.
  It didn't (see D8).

### D2. Deliver it as a browser extension
*Dec 7 · Joint*

- **Question:** Where does the reviewer run?
- **Options:**
  - A browser extension
  - A PR-review bot
  - A standalone web app
- **Evidence:** The extension inspects the **rendered** page: what JavaScript produced, inside the site's real
  context. That is exactly where USWDS says testing is needed. It also makes a clear side-by-side demo with
  axe. A PR bot would see source templates instead of rendered markup, and building both would split two
  weeks of effort.
- **Decision:** Browser extension. No PR bot.

### D3. Chrome and Firefox only
*Dec 9 · Owner · Reversed an earlier decision*

- **Question:** Which browsers do we support?
- **Options:**
  - Chrome only
  - Chrome and Firefox
  - Chrome, Firefox and Safari
- **Evidence (prototype):** We first targeted all three. Chrome and Firefox worked from the same WXT build.
  Safari needed:
  - an Xcode wrapper app generated by `safari-web-extension-converter`;
  - a bundle-identifier fix ("Embedded binary's bundle identifier is not prefixed…");
  - and even then, no automatic development launch.

  That is a lot of ongoing cost for a browser few federal developers test in first.
- **Decision:** Chrome and Firefox. Safari support was removed (commit `871ebe1`).
- **Would change our mind:** a grader or user requirement for Safari.
- **Update (Dec 18):** replaced by D32; the extension is Chrome only for now.

### D4. WXT as the extension framework
*Dec 9 · Recommended → accepted*

- **Question:** How do we build the extension?
- **Options:**
  - WXT
  - Plasmo
  - Hand-written Manifest V3
- **Evidence:** WXT builds Chrome and Firefox from one codebase, handles the manifest differences between
  them, and opens both browsers for development (with `web-ext`). It proved out in slice 1: the same code
  passed manual checks in both browsers and end-to-end tests in both engines.
- **Decision:** WXT 0.21, TypeScript, Manifest V3, with only the `activeTab` and `scripting` permissions.

### D5. Rules first, AI second
*Dec 9 · Owner*

- **Question:** Start with the model, or with deterministic rules?
- **Options:**
  - Model first
  - Rules first, in small vertical slices
- **Evidence:**
  - Rules give us a working product right away, which is also the fallback if the model slips.
  - They give a baseline to beat.
  - They split the issues into two kinds: rule-catchable, and judgment issues that only a model can catch.

  The feasibility run confirmed this. The extension rules found 7/12 rule-catchable issues at 100%
  precision and 0/8 judgment issues (see D8).
- **Decision:** Slice 1 is rules only (commit `be6ad1a`). A model is added on top later and doesn't replace
  the rules.

### D6. Biome for lint and formatting
*Dec 9 · Recommended → accepted*

- **Options:**
  - Biome
  - ESLint + Prettier
- **Evidence:** One tool, fast, and little configuration for a small TypeScript project. The ESLint plugin
  ecosystem isn't needed here.
- **Decision:** Biome 2 (commit `6ad5fba`). Python uses Ruff, for the same reasons.

### D7. A fixed list of issue types
*Dec 9 · Recommended → accepted*

- **Question:** What does the reviewer report?
- **Options:**
  - Free-form findings
  - A fixed list of issue types
- **Evidence:** A fixed list makes scoring possible: precision and recall per issue type. It also lets us
  report rule-catchable and judgment issues separately, which shows where an LLM adds value beyond a linter.
  Models can still report `other`.
- **Decision:** 20 issue types: 12 rule-catchable and 8 judgment, each mapped to the axe and extension rules
  that detect it ([`eval/taxonomy.json`](../eval/taxonomy.json)).
- **Updated Dec 11:** now 31 issue types: 14 rule-catchable (adding `deprecated-uswds-class`, D13, and
  `custom-usa-class`, D20) and 17 judgment (D17). Each issue also lists the official guidance items it comes from (D16).

### D8. The base model is chosen from eval data, not picked up front
*Dec 9 feasibility run · Dec 11 decision · Owner*

- **Question:** Which small model do we fine-tune, and how do we choose?
- **Options:** Local ~3B models run through Ollama:
  - qwen3.5:4b
  - llama3.2:3b
  - qwen2.5-coder:3b
  - ministral-3:3b
- **Evidence (measured):** Feasibility test on 23 hand-written cases, results in
  [`eval/feasibility/results/2026-12-09T123700/`](../eval/feasibility/results/2026-12-09T123700/):

  | System | Rule-catchable | Judgment | Precision | Clean cases flagged |
  |---|---|---|---|---|
  | axe-core | 2/12 | 0/8 | 67% | 0/3 |
  | Extension rules | 7/12 | 0/8 | 100% | 0/3 |
  | qwen3.5:4b | 9/12 | 4/8 | 57% | 2/3 |
  | llama3.2:3b | 8/12 | 4/8 | 28% | 3/3 |
  | qwen2.5-coder:3b | 1/12 | 1/8 | — | — |
  | ministral-3:3b | failed to load in Ollama 0.40 | | | |

  In this run, Qwen found the most issues with the fewest false positives. Llama found about as many but
  flagged every clean case. The coder model barely found anything. Across the models, the weak spots are
  **precision** and **judgment recall**, not finding rule-catchable issues.
- **Why this isn't enough to pick a model:**
  - 23 hand-written cases, one run each, is a small sample.
  - None of the cases come from real sites.
  - Fine-tuning can change the ranking: the best base model isn't necessarily the best after LoRA training.
- **Decision:** no model is picked yet. Candidates are compared on the full dev set, and the
  choice is made from that data. What this run did settle: the coder model is out (it barely found
  anything), and ministral-3:3b needs a newer Ollama before it can be tested.
- **Selection criteria** (to be confirmed before the comparison is run): judgment recall, precision
  and clean-case false positives, valid-output rate, latency, and practical fit (license, training and
  serving support, WebLLM support if O9 is pursued).
- **First data from real alerts (Dec 16, dev split, 16 alerts, `uv run alert-prompted`):**

  | Model | Type matches student | Wrong-type caught | Correct alerts flagged | Median latency |
  |---|---|---|---|---|
  | Qwen3.5 4B | 14/16 | 2/2 | 2/14 | 0.8 s |
  | Llama 3.2 3B | 11/16 | 2/2 | 3/14 | 0.5 s |
  | Ministral 3 3B | 1/16 | 0/2 | 1/14 | 0.6 s |
  | Qwen2.5-Coder 3B | 3/16 | 2/2 | 12/14 | 0.5 s |

  Qwen3.5 4B leads again. Ministral hedges (it lists the site's type as "also reasonable" on 14 of 16), and
  the coder model over-flags. All four fit the in-browser size range (O9). Still one issue on a small
  sample, so not yet a decision.

### D9. Eval design: dev set + locked test sets
*Dec 9 · Recommended → accepted (draft)*

- **Question:** How do we evaluate without fooling ourselves?
- **Options:**
  - One mixed set
  - A dev set plus locked test sets
- **Evidence:** Tuning prompts and data against the same cases you report would overstate the results. The
  design:
  - Separate locked sets for synthetic cases, held-out issue types (to test generalization) and real-world
    snippets.
  - Real-world cases split **by site**, so near-duplicate markup can't leak from training into test.
  - Labels distinguish `expected` findings from `acceptable` gray areas, so a reasonable judgment call isn't
    scored as a false positive.
- **Decision:** See [`eval/EXPECTATIONS.md`](../eval/EXPECTATIONS.md). It includes exact expectations for
  the rule baselines, written before scoring.

### D10. The student labels; no Claude pre-labels
*Dec 9 · Recommended → accepted*

- **Options:**
  - Claude pre-labels and the student reviews
  - The student labels, with only axe and extension-rule pre-fill
- **Evidence:** Claude is one of the baselines. If Claude's output were the starting point for the labels,
  the scores would be biased toward agreeing with Claude. Pre-fill from deterministic rules doesn't have
  that problem, because those rules are scored against exact expectations (D9).
- **Decision:** The student labels, pre-filled only from rules.
- **Revisited Dec 13: "Can't an LLM make these judgments?"** It can, and that's the product. It still
  doesn't label the dev or test data:
  - Those labels are what every system is scored against, Claude included. If Claude wrote them, the eval
    would measure agreement with Claude, not correctness.
  - The fine-tuned model learns from Claude's labels (D21). Claude-written test labels would also reward
    it for copying Claude, mistakes and all.
  - Having Claude pre-label for the student to check brings back the anchoring D22 avoids.
  - The cost of doing it by hand is small: 52 dev and test alerts, about 25–30 minutes.
  - Claude does label where the volume is: the training data, with the student reviewing a sample. After
    the student's dev labels are saved, Claude is run on the same alerts, and its agreement with the
    student is the check on whether it's a good enough teacher. A second human labeling dev, if time
    allows, would give a human-to-human agreement figure to compare Claude against.

### D11. Real-world cases from the USWDS showcase
*Dec 9 · Owner*

- **Options:**
  - A random sample of .gov sites
  - The official USWDS showcase list
- **Evidence (measured):** Survey of the showcase sites ([`eval/realworld/survey.md`](../eval/realworld/survey.md)):
  - 146 sites surveyed, 122 reachable;
  - **87 use USWDS** (5 or more `usa-` elements on a page);
  - common components are well represented (accordion 79 sites, button 73, alert 33, card 28, forms 28);
  - step indicators, modals and summary boxes are rare, so synthetic cases have to cover them.

  A random .gov sample would have a much lower USWDS hit rate.
- **Decision:** The showcase list (151 entries, 5 skipped: GitHub repositories and a duplicate).

### D12. Survey crawl: homepage + 2 linked pages, politely
*Dec 9 · Owner (scope), recommended → accepted (method)*

- **Options:**
  - Homepages only
  - Homepage + 2 linked pages
  - A deeper crawl
- **Evidence:** Homepages over-represent hero sections and boilerplate. Two linked pages (from the main nav
  first) add content pages with forms, alerts and cards. A deeper crawl adds load on government sites and
  near-duplicate pages. The crawl:
  - respects robots.txt;
  - identifies itself honestly in the user agent;
  - loads one page at a time with a pause between pages;
  - skips images, media and fonts.
- **Decision:** Homepage + 2 linked pages. 84 USWDS sites have all 3 pages captured. The snapshots are
  gitignored.

### D13. Judge every site against USWDS 3; outdated classes are their own issue
*Dec 11 · Joint (the student proposed the v3 standard; the separate issue type was recommended → accepted)*

- **Question:** 24 of the 87 USWDS showcase sites use 1.x markup (for example `usa-grid`, removed in 2.0).
  How do we treat them?
- **Options:**
  1. Exclude the v1 sites, and report them separately as a "legacy" slice.
  2. Include them, and label outdated classes as `unknown-usa-class`.
  3. Include them, and mark outdated classes as `acceptable`.
  4. Judge every site against USWDS 3, and give outdated classes their own issue type.
- **Evidence:**
  - Option 4 is what the product should do: a team on v1 gets a concrete list of what to change to reach v3.
  - It also removes a dependency on version detection, which worked for only 19 of 87 sites (v3: 11, v1: 6,
    v2: 2).
  - Option 2 would lump an outdated class together with a typo. Those have different fixes (a migration
    mapping vs. the closest real class name).
  - Options 1 and 3 hide a real problem.
- **Decision:** Option 4.
  - Every site is judged against USWDS 3.
  - A new issue type, `deprecated-uswds-class`, covers classes removed in v2 or v3, with a v1/v2 → v3
    mapping as the suggested fix.
  - `unknown-usa-class` keeps covering typos and invented classes.
  - Results are reported for "current markup" and "legacy markup" sites separately as well as overall.
  - Each distinct deprecated class is counted once per snippet, so one page with 40 `usa-grid` divs doesn't
    dominate.
- **Measured (Dec 11, `uv run class-audit`, [`eval/realworld/class-audit.md`](../eval/realworld/class-audit.md)):**
  of the 85 sites with `usa-` classes, **51 use at least one deprecated class** (2,680 elements; 612 distinct
  class-per-site pairs, 564 of them removed in 2.0). That is far more than the 24 sites that looked like v1
  sites: many "modern" sites still carry leftover 1.x classes, mostly in the banner. 67 sites use at least
  one class USWDS never defined (e.g. `usa-footer--medium`, `usa-button--primary`).

### D14. Code checks what code can; the LLM makes judgment calls only
*Dec 11 · Owner*

- **Question:** What is the LLM for?
- **Options:**
  1. The LLM reports every kind of issue, including those rules can catch.
  2. Deterministic code (the extension rules and axe-core) handles everything checkable; the LLM handles
     only whether USWDS patterns are used **as the USWDS documentation intends**.
- **Evidence:**
  - On rule-catchable issues the extension rules were 100% precise. Every model added false positives
    (feasibility run, D8). Code is also free, instant, explainable and runs offline.
  - No rule found any of the 8 judgment issues; the better models found about half.
  - The USWDS documentation for each component gives usage guidance (when to use it, when to use something
    else, and usability and accessibility guidance). Rules can't check that guidance. A model can.
- **Decision:** Option 2.
- **Consequences:**
  - The issue list's split into rule-catchable and judgment issues becomes the split of work: rules own the
    first, the model owns the second.
  - The model is trained and scored on judgment issues. The full system (rules + model) is also scored end
    to end.
  - The judgment issues need to grow from 8. Each one should cite the USWDS guidance it comes from, so
    every label can be traced to documentation.
  - This affects O4: breaking markup programmatically creates rule-catchable errors. Judgment errors are
    about content and context, so they need a different data source.
  - It also affects O3: judgment calls usually depend on the text.

### D15. Claude on Bedrock is a baseline, run through the eval harness
*Dec 11 · Owner (keep it), recommended → accepted (how it runs)*

- **Question:** Do we measure a frontier model, and how?
- **Options:**
  1. Drop it, and compare only the rules, base models and fine-tuned model.
  2. Keep it, and use the Claude Code session that helps build the project to judge the cases.
  3. Keep it, and run Claude Opus 5.5 on Bedrock through the same harness, prompt and output schema as the
     other models.
- **Evidence:**
  - A frontier result is the most direct evidence for "where the field currently sits" (the innovation
    criterion).
  - It also tells us whether Claude can be trusted to help generate training data (O4).
  - The development session is not a fair baseline. It wrote the dev cases and their expected answers and
    helped design the labels, so it has already seen the answers. It also doesn't use the fixed prompt and
    schema the other models get, can't be re-run identically, and doesn't produce latency or cost numbers.
- **Decision:** Option 3. The development session can still be used to prototype prompts and draft the
  judgment issue list (with the student reviewing), but its output is never scored as the baseline.
- **Update (Dec 18):** never run; replaced by D31.

### D16. Issues are grounded in the official USWDS guidance, pinned to one commit
*Dec 11 · Joint (the student proposed using a USWDS source; using the website repository rather than an MCP server was recommended → accepted)*

- **Question:** Where do the judgment issues and their labels get their authority?
- **Options:**
  1. Our own judgment about USWDS best practice.
  2. A community USWDS MCP server (unofficial; content may be paraphrased or out of date).
  3. The official USWDS website source ([uswds/uswds-site](https://github.com/uswds/uswds-site)), pinned to
     one commit.
- **Evidence:**
  - The website source keeps each component's guidance in separate files (when to use, when to consider
    something else, usability, accessibility, implementation), one bold-headed item per guideline.
  - It is public domain (CC0), so it can be quoted in labels, training data and the presentation.
  - Commit `af13d80` (Oct 19, 2026) is built against `@uswds/uswds` 3.14.0, the same version as the
    extension's class list, so rules, guidance and labels all target one USWDS version.
- **Decision:** Option 3.
  - `uv run guidance extract` writes every item to [`eval/guidance/guidance.json`](../eval/guidance/guidance.json)
    with a stable id (e.g. `alert/accessibility/2`) and a link to the exact source line: 561 items from 39
    components.
  - Each item is classified as judgment (the model's job), code (the rules' job), page-level (out of scope for
    snippet review) or not checkable from markup.
  - Every judgment issue, and every label, cites the item(s) it comes from.
- **Status:** the 16 most common components (245 items) are classified in
  [`eval/guidance/classification.md`](../eval/guidance/classification.md). The issue list was reviewed (D17);
  the per-item groups and the proposed rules are still Claude Code's draft and get reviewed as they are used.
- **Known gap:** the form component's guidance files are empty in this commit. Form guidance lives in the
  USWDS *patterns* section, which isn't extracted yet.

### D17. 17 judgment issues: the 8 existing plus 9 new
*Dec 11 · Owner (from a draft recommended by Claude Code)*

- **Question:** Which judgment issues does the model cover?
- **Options:** the guidance classification (D16) supported 27 judgment issues: the 8 we already had, 9 new
  proposals, and 10 low-priority proposals (each backed by only one or two guidance items, or rare on real sites).
- **Evidence:** every issue cites the guidance items it comes from. The most-cited new issues are
  `wrong-form-control` (12 items), `modal-misused` (7) and `card-misused` (6). With a two-week schedule and a
  small locked test set (O8), 27 issues would leave too few examples per issue to measure anything.
- **Decision:** keep 17.
  - Existing (8): `alert-wrong-severity`, `alert-for-static-content`, `button-for-navigation`,
    `link-for-action`, `accordion-hides-critical-content`, `step-indicator-mismatch`, `tag-used-as-control`,
    `vague-link-text`.
  - New (9): `alert-type-not-in-text`, `alert-message-unhelpful`, `button-label-unclear`, `card-misused`,
    `summary-box-misused`, `modal-misused`, `wrong-form-control`, `site-alert-misused`,
    `accordion-too-little-content`.
  - Dropped (10, kept in the classification as a record): `alert-for-destructive-confirmation`,
    `button-variant-mismatch`, `disabled-without-explanation`, `card-group-repetitive`,
    `step-indicator-misused`, `jump-link-unlabeled`, `breadcrumb-misused`, `split-number-input`,
    `checkbox-label-unclear`, `options-not-ordered`.
- **Known gray areas (found through the citations):**
  - `button-for-navigation`: USWDS says to use links for navigation but also allows button styling on links,
    so a button-styled link is not automatically wrong.
  - `alert-for-static-content`: USWDS lists only status and validation messages as uses, but informational
    alerts with ordinary page content are common on real sites.
  Both will need `acceptable` labels for unclear cases.
- **Done:** the 9 new issues and `deprecated-uswds-class` (D13) are in `eval/taxonomy.json`. Each issue's
  `guidance` list is filled from the classification by `uv run guidance cite`, which also fails if a kept
  issue is missing from the taxonomy or a judgment issue has no citation.
- **Gap:** six rule-catchable issues cite no guidance item (`unknown-usa-class`, `alert-missing-body`,
  `alert-missing-variant`, `image-missing-alt`, `card-missing-container`, `hardcoded-color`). They come from
  USWDS's reference markup and design tokens rather than from the guidance text.

### D18. Finish all 13 rule-catchable issues before the first judgment slice
*Dec 11 · Owner*

- **Question:** Start the model work now, or first finish the rule-catchable issues?
- **Options:**
  1. Start the judgment slice immediately.
  2. First cover every rule-catchable issue in the extension, capped at one day.
- **Evidence:**
  - Most of the work already existed: 7 of the 13 issues had rules.
  - Rule pre-fill is the only pre-labeling we allow (D10), so better rules mean less manual labeling.
  - `deprecated-uswds-class` is needed to measure legacy markup (D13).
  - The rules-only extension is the fallback product if the model work slips.
  - Risk: the model work is worth most of the grade and is the least certain part, so the cap mattered.
- **Decision:** Option 2, capped at one day.
- **Outcome (same day):**
  - The extension runs four axe-core rules (`label`, `select-name`, `image-alt`, `heading-order`) and reports
    them under our issue ids (slice 2).
  - New rules: `deprecated-uswds-class` (178 classes from the last 1.x and 2.x releases, 142 with the
    replacement from the official migration table), `card-missing-container`, `hardcoded-color` (inline
    color styles only), and a USWDS label rule that, unlike axe, doesn't accept a placeholder as a label.
  - Building the legacy list exposed bugs in the USWDS 3 class list: classes built in JavaScript and
    templates in subfolders were missing (false "unknown" findings on real sites), and truncated fragments
    like `usa-butto` were wrongly listed as valid. Both are fixed.
  - Feasibility cases: the extension now finds **12/12** rule-catchable issues at 100% precision, with no
    clean case flagged (was 7/12), in
    [`eval/feasibility/results/2026-12-11T140724/`](../eval/feasibility/results/2026-12-11T140724/).
  - 69 unit tests (including no unexpected findings on the official USWDS test templates) and end-to-end tests
    in Chromium and Firefox pass.

### D19. First judgment slice: `alert-wrong-severity`, end to end
*Dec 11 · Owner (the slice approach and the issue), recommended → accepted (the issue choice)*

- **Question:** How do we start the model work?
- **Options:**
  1. Build the eval set, training data and model for all 17 judgment issues at once.
  2. Take one issue all the way through first (eval cases, baselines, training data, LoRA, re-evaluation,
     optionally the extension), then widen.
- **Evidence:** this is the same thin-slice approach that worked for the extension. One issue end to end
  turns several open decisions (O3 markup vs. text, O4 data source, O5 training setup, O8 labeling time,
  O10 guidance in the prompt) into measurements.
- **Issue choice:** `alert-wrong-severity`. It is clearly defined by `alert/accessibility/2` (the five types
  are spelled out), alerts appear on 33 surveyed sites (real cases exist), only the text reveals it (pure
  judgment, D14), and correctly labeled training examples are easy to make. Runner-up: `wrong-form-control`
  (most citations, fuzzier labels). `modal-misused` is too rare on real sites.
- **Main risk:** a single-issue model learning to flag every alert. Clean and near-miss alerts must be well
  represented, and clean-case false positives are the number to watch.

### D20. Custom `usa-` classes are a notice, not a defect; typos stay warnings
*Dec 11 · Owner (from options and sources researched by Claude Code)*

- **Question:** Many sites add their own classes with the `usa-` prefix (`usa-footer--medium`,
  `usa-nav__primary--mobile`). Is that a problem the reviewer should report, and how strongly?
- **What the official sources say** (USWDS website source at `af13d80`, USWDS repository at `029d6d7`):
  - Nothing explicitly forbids custom `usa-` classes. Our earlier message calling the prefix "reserved"
    overstated it.
  - The prefix exists to separate USWDS from other styles. Repository README, "CSS architecture":
    *"CSS selectors are prefixed with `usa` … this identifier helps prevent conflicts with non-USWDS styles."*
  - Extending USWDS is encouraged. The README describes `_uswds-theme-custom-styles.scss` as *"additional
    project CSS for customizing or adding to what USWDS provides"*. The maturity model says *"Government
    websites include components that aren't included in USWDS yet. Use USWDS design tokens to build new
    components"* and *"Consistency is not necessarily conformity."*
  - The component prefix can't be configured (`$theme-namespace` covers only grid and utility classes), and
    USWDS treats its class names as its public interface: its migration guide finds USWDS usage by searching
    for `usa-` class names, and changing class names counts as a breaking change.
- **Evidence (measured):** 67 of the 85 USWDS showcase sites use at least one `usa-` class USWDS never defined
  (`eval/realworld/class-audit.md`). Reporting all of them as warnings would bury real problems.
- **Options:**
  1. Keep every unknown `usa-` class as a warning.
  2. Stop reporting custom classes.
  3. Separate the two cases: a likely typo stays a warning; a custom class is a lower-severity notice with
     the reasons and a suggested site-specific prefix.
- **Decision:** Option 3.
  - New severity, **notice**: "works, but goes against a USWDS convention". It is shown in teal, after
    errors and warnings, with its own count.
  - `unknown-usa-class` (warning) now means a class within a small edit distance of a real USWDS class, with
    the suggested fix. `custom-usa-class` (notice) covers the rest, citing the README.
  - Eval labels: typos are `expected`; `custom-usa-class` is a standing `acceptable` gray area, never
    expected (`eval/EXPECTATIONS.md`). The issue list now has 31 issues (14 rule-catchable).
- **Risks:** the edit-distance cutoff is a heuristic. A real typo far from any USWDS class will show as a
  notice, and a custom class that happens to be close to a real one will show as a typo. Labeling real
  snippets will show how often that happens.

### D21. LoRA fine-tuning with Claude as teacher, tested against three cheaper approaches
*Dec 11 · Owner (from options laid out by Claude Code)*

- **Question:** Is fine-tuning the best way to make the judgment calls, or does another approach fit better?
- **Options:**
  1. Prompt a small base model, with the relevant USWDS guidance in the prompt.
  2. Call a frontier model (Claude) through an API.
  3. LoRA fine-tune a small model.
  4. Fine-tune with a frontier model as teacher: Claude generates or labels the training data.
  5. A small non-LLM classifier for narrow judgments (for `alert-wrong-severity`: predict the alert type from
     its text, and compare it with the alert's class).
- **Evidence:**
  - The rubric's top band for model functionality expects a trained model ("Includes a LoRA if trained"),
    and innovation is judged on comparisons.
  - Option 2 sends page content off the browser, costs money per scan and needs a backend for credentials.
  - Option 3 is cheap at runtime, can run on our own infrastructure (or in the browser, O9), covers all 17
    issues with one model and explains its findings. Its hard part is training data: judgment errors are
    about content, which breaking markup can't produce. Option 4 solves that.
  - Option 5 may match an LLM on `alert-wrong-severity`, the most classifier-friendly issue, but it can't
    handle open-ended issues like `modal-misused`. That makes it the most informative baseline, not the plan.
- **Decision:** options 3 and 4 together, measured against options 1, 2 and 5.
  - Train a LoRA adapter on data made with Claude as teacher: generated alert text for each type
    (including borderline cases), mixed with real alerts from training-split sites, some given the wrong
    type programmatically.
  - Compare against the prompted base model (which also answers O10), Claude, and a small alert-type
    classifier.
- **Guardrails:**
  1. Run Claude on the dev set before trusting it as a teacher.
  2. Claude never writes or pre-labels test cases (D10).
  3. The student reviews generated examples, and the errors found become a reported teacher error rate.
     *Revised Dec 16:* a focused review instead of about 50 examples. Each example's intended type is given
     to the teacher ("write an error alert about X"), a second, independent model judges each example's
     type, and the student reviews every case where the two disagree plus a random sample of about 15–20
     where they agree. Models checking each other is allowed on training data (D10 covers only dev and
     test); the human review of disagreements and of the random sample is what makes the error rate
     credible.
  4. Most training examples are correct alerts, so the model doesn't learn that every alert is wrong.
- **Would change our mind:** if the prompted base model or the classifier matches the fine-tuned model on
  alerts *and* on the next, more open-ended issue, training isn't earning its place.
- **First result (Dec 16): the classifier baseline (option 5), trained on real alerts only.**
  - TF-IDF and logistic regression (`uv run alert-classifier`), trained on the 102 distinct train-split
    alerts, with each site's own type class as the label.
  - On train, holding out each site in turn, it matched the site's type 47% of the time; always guessing
    "info" gets 44%. On the 16 dev alerts it gave the styled type a probability of 0.29–0.36 every time,
    so no threshold separated the 2 wrong-type alerts from the 14 correct ones.
  - Why: not the quality of the sites (14 of 16 dev alerts have the right type), but too little and too
    narrow data for a word-matching model that starts from nothing. 102 alerts, 80% info or warning, 21
    error or success, no emergency. Sites word the same idea differently, and the classifier can't tell that
    "Your form has been received" and "Submission complete" mean the same thing.
  - Caveats: dev has only 2 wrong-type alerts. The classifier should be re-run once the Claude-generated
    training data exists, which is the fair comparison.
  - So far this supports the decision: the cheapest approach doesn't work on real data alone.
  - **Note (Dec 18): re-running it today gives different counts, for a known reason.** The committed
    `eval/baselines/alert-classifier-dev.json` scored dev against the labels as they were at 09:37 on Dec 16.
    At 10:54 the owner's static-content answers (D23) relabeled 12 of the 14 "correct" dev alerts as static
    content, and those count as neither correct nor wrong. So a re-run reports 2 correct alerts instead of 14,
    and at most 2 false positives instead of 14.
    - **The model's output is identical:** the same 102 training alerts, the same 47% agreement on train, and
      the same predictions and probabilities for all 16 dev alerts (0.29–0.36 for the styled type).
    - **Checked:** the original code (commit `5f96e80`) reproduces the committed file exactly with the original
      labels, and gives today's counts with today's labels. Neither the code changes since nor the updated
      dependencies change anything.
    - **The conclusion stands:** no threshold separates the 2 wrong-type alerts from the rest. The committed
      file stays as the record of the result cited above.
- **Second result (Dec 16): the prompted base model (option 1).**
  - Untrained small models via Ollama (`uv run alert-prompted`), given the alert's visible text, page title,
    nearest heading and the USWDS guidance on alert types, name the best-fitting type and any other
    reasonable ones. The outcome is derived exactly as for the student's labels.
  - On the 16 dev alerts, Qwen3.5 4B matched the student's best type on 14, caught both wrong-type alerts
    (with the same corrected type the student chose) and flagged 2 of 14 correct alerts. Both false
    positives were the same mistake: an info alert carrying good news (program results, a stipend
    increase) called success, though in USWDS success means the user's action succeeded.
  - So option 1 is the baseline to beat, not the classifier. Fine-tuning must fix the success-vs-good-news
    boundary without adding false positives. 16 alerts with 2 wrong ones can't show whether the "would
    change our mind" condition is met; that needs the test split at a milestone and the next issue.
  - The prompt was deliberately not tuned on these results: with 16 alerts that would be fitting the
    answer key. The fair comparison is this prompt, unchanged, against the fine-tuned model on test.
- **Third result (Dec 16): local teacher candidates instead of Claude.** Gemma 4 31B (a different model
  family from the Qwen student) and Qwen3.8 27B ran through LM Studio with the same prompt.
  - Gemma 4 31B: 12/16 types matched, 1 of 2 wrong-type alerts caught, 1 of 14 correct alerts flagged.
    It overstates severity: routine procurement advice became a warning, and a new benefit an emergency.
  - Qwen3.8 27B: 14/16 matched, 1 of 2 caught, 0 flagged, but it answered "info" for all 16 alerts. With
    14 of the student's 16 best fits being info, that score is what a model that can't tell types apart
    would get.
  - Neither is clearly better than the untrained 4B student, and the real lesson is about the check: dev is
    almost all info (what real sites show a crawler), so it can't test the cases a teacher is for (error,
    success, emergency). Next: the student labels a type-balanced sample of about 40 train-split alerts
    (allowed by D10, since train isn't scored) to compare teacher candidates, Claude included.
- **Update (Dec 18):** the teacher became Gemma 4 31B with Qwen3.8 27B as judge (D24), and the LoRA was trained
  as D25 describes. The comparison D21 called for was run: worked examples in the prompt beat the LoRA.

### D22. Alert labels are blind to the styled type; the outcome is derived
*Dec 11 proposed by Claude Code · Dec 14 owner decided, after labeling the test split*

- **Question:** How should a human label whether a real alert uses the wrong type?
- **Options:**
  1. Show the alert as styled and ask "is the type right?" (yes / no / gray area).
  2. Blind: show the message unstyled, ask which type it *should* be (plus any other reasonable types),
     then reveal the styled type and derive the outcome.
- **Evidence:**
  - With option 1 the labeler sees the color and icon first. Anchoring makes "yes, that's fine" the easy
    answer, which would undercount wrong types: the very findings we want to measure.
  - Option 2 makes the gray area explicit (the "also reasonable" types) instead of a vague third button, and
    the same labels can later score a classifier that predicts the type (D21, option 5).
- **Decision:** option 2, in `uv run label`. The unstyled view drops classes, inline styles, images and
  icons, keeping words, structure and page context (title, nearest heading). The outcome is derived:
  styled type = best fit → correct; in "also reasonable" → acceptable; otherwise → wrong (an expected
  `alert-wrong-severity` finding). Alerts with no type class are out of scope; "can't judge" excludes one.
  Changing a label after the reveal is allowed but recorded (`revised_after_reveal`), and time per alert is
  recorded for O8.
- **Would change our mind:** if labeling takes too long to finish both splits, or many labels are revised
  after the reveal (meaning the unstyled view hides something needed to judge).
- **Outcome (Dec 14, test split, 36 alerts):**
  - **0 labels revised after the reveal**, so the unstyled view didn't hide anything needed to judge.
  - **7 s median per alert** (90th percentile 60 s). Active time was 12.5 minutes, and 22 minutes from
    the first label to the last. Labeling time isn't the limit for real alerts; the number of alerts is
    (evidence for O8).
  - One alert's time is excluded. A timer bug counted about 25 hours while the page sat open (laptop
    asleep or tab frozen). The label is unaffected, and the raw value is kept with a note. Fixed the same
    day: gaps over 2 s and stretches of 2+ minutes with no input aren't counted.

### D23. Alerts are judged only against the USWDS guidance; real alerts don't check teachers
*Dec 16 · Owner decided, after labeling a type-balanced sample of 40 train-split alerts*

- **Question:** After labeling the balanced train sample, the owner found many alerts poorly written, and
  many that shouldn't be alerts at all. What standard do labels use, and can real alerts check a teacher?
- **Evidence:**
  - 31 of the 40 sampled alerts came from two sister idmanagement.gov playbooks (Federal PKI Guides, PIV
    Usage Guidelines), including 16 of the 20 error and success alerts. They use colored alerts as callout
    boxes ("Helpful Hint" in green, a migration notice in red), and supplied 21 of the 22 "wrong type" labels.
  - Real sites have almost no genuine error or success messages a crawler can reach (failed submissions,
    confirmations), because those appear only after a user acts.
  - Forcing a best-fit type on a documentation tip answers the wrong question; its problem is
    `alert-for-static-content`, which the issue list already has.
- **Decision:**
  1. A label rests only on the USWDS guidance: which type fits (`alert/accessibility/2`), whether the
     content belongs in an alert at all (`alert/when-to-use/1`, `/2`), and so on. Personal judgments with
     no guidance behind them ("poorly written") are not findings unless an issue grounded in the guidance
     covers them (for example `alert-message-unhelpful`).
  2. Real alerts no longer check teacher models. The teacher check is the owner's focused review of
     generated examples (D21, guardrail 3, as revised Dec 16).
- **In the labeling tool:** a guidance-cited option, "Not a status or validation message"
  (`alert/when-to-use/1`, `/2`). An alert marked this way is an expected `alert-for-static-content` finding,
  and its type isn't scored for `alert-wrong-severity`. Labels made before the option existed get the
  question in a separate pass (`uv run label --split test --pass static`), stored apart from the type label,
  so answering it doesn't count as revising that label. The owner has already seen how those alerts were
  styled, which is noted as a limitation of the pass.
- **Would change our mind:** if the generated-example review can't produce a clear teacher error rate.

### D24. RAG reviewer first, scored on generated, model-checked examples; LoRA compared after
*Dec 16 · Owner decided; Claude recommended the guardrails*

- **Question:** After several rounds of hand labeling on one component, the owner can't hand-review that many
  examples for every component. Can models build and grade the evals, and which approach comes first?
- **Decision:**
  1. **Focus: the RAG reviewer** (O9 option 2): Gemini Nano in Chrome, with the component's guidance looked
     up and put in the prompt. Most feasible to deploy (no server, nothing leaves the browser). LoRA is
     compared after the RAG reviewer works across components, in a fixed time slot (about Dec 19–20), because
     the rubric's top band says "Model successfully trained … Includes a LoRA if trained".
  2. **The task widens** from picking alert types to flagging component use that doesn't match the USWDS
     guidance, across six components: button, link, alert, card, accordion, modal. The first five are the
     most common content components on the 87 USWDS sites in the survey (accordion 79, button 73, link 39,
     alert 33, card 28); modal is rare there but its guidance is almost all about content.
  3. **Checks are the taxonomy's judgment issues (D17)**, 12 checks across the six components (13
     component–check pairs, since `button-label-unclear` applies to buttons and modals)
     (`eval/guidance/checks.json`), with their guidance citations. Problems a rule can catch (sentence case,
     file type and size on file links, duplicate link text) stay with the extension's rules.
  4. **Generated, model-checked examples become the main eval for the RAG reviewer.** Each example has one
     planted problem, or none, so the expected answer is known by construction and scoring is mechanical:
     was the planted issue flagged, and were clean examples left alone. The teacher (Gemma 4 31B) writes
     the markup; an independent judge (Qwen3.8 27B), shown all of the component's checks but not the planted
     one, confirms it. Only examples the judge confirms are scored; the rest stay in the file.
- **Guardrails:**
  - **The model under test never writes or grades its own tests.** Teacher and judge are different, larger
    models than Gemini Nano.
  - **The judge is checked against a person.** The owner spot-checks about 10 examples per component, blind,
    and the judge's agreement with the owner is reported with every score.
  - **Splits are by scenario**: test, dev and training examples never share a government-service scenario.
  - **The owner's real-alert labels (D10, D22, D23) stay** as a real-world check on the alert checks.
  - **Extra findings on an example with a planted problem aren't counted as false positives**: in the
    trial, the judge found genuine second problems (for example a link styled as a button). False
    positives are measured on clean examples only.
- **Changes D10:** generated examples, not owner labels, are now the main eval for the RAG reviewer. D10's
  reason still holds and is met differently: the grader isn't the system under test, and the owner's
  spot-check measures the grader.
- **Known limits:**
  - Keeping only judge-confirmed examples leaves out ambiguous cases, so scores describe clear-cut problems,
    not borderline ones.
  - The teacher and judge share blind spots with each other that the spot-check may not reveal at its size.
  - Generated markup is cleaner than real pages.
- **Trial (Dec 16, 6 button and modal examples on the first draft of the checks):** the judge found every
  planted problem and nothing in the clean example; teacher about 18 s and judge 30–225 s per example.
- **Would change our mind:** if the spot-check shows the judge disagreeing with the owner on more than about
  1 in 5 examples, or if Gemini Nano can't run the checks at usable speed.
- **Eval sets (Dec 17):** the judge confirmed 24 of 30 dev and 78 of 88 test examples. Weakest: accordion
  (dev 2/5, test 10/14) and card (test 7/10); the others were 13/14 or better on test. Judge agreement with the
  owner is still to come (spot-check).
- **Prompt trials on dev (Dec 17, 24 examples: 11 planted, 13 clean):** asking for the list of problems first
  made both small models flag almost every clean example (2 of 13 left alone). Asking for the reason first
  helped a little (6 of 13). Going through the checks one at a time (evidence, then applies true/false; the
  "per-check" prompt) fixed it for Qwen3.5 4B (9/11 found, 11/13 clean left alone) but not for Gemini Nano
  (9–11/11, 2–4/13 over four runs). Nano's notes often contradict its answer ("somewhat descriptive but could
  be improved", answered true). Per-check became the reviewer's prompt in the eval and the extension.
- **Nano's sampling can't be fixed in the eval:** Chrome accepts `topK` and `temperature` only from
  extensions; on the eval page they're silently ignored, so Nano runs with its default sampling and scores vary
  run to run. Asking 3 times and keeping majority problems (self-consistency) didn't help on dev: Nano's false
  alarms are a steady bias, not noise.
- **Which Nano:** every Nano result here ran on the same model. The eval starts Chrome with its own profile
  (`eval/.chrome-nano`), and Chrome installed the model there on Dec 16 at 15:05. All eight result files in
  `eval/baselines/` are dated Dec 17.
  - **The version:** that profile's `OptGuideOnDeviceModel/2025.8.8.1141/manifest.json` names the base model
    `v3Nano`, version `2025.06.30.1229`. The owner's everyday Chrome 159 profile has the same version, installed
    at 12:11 that day, with weights of 4.27 GB.
  - **Not shown anywhere else:** neither the Prompt API nor `chrome://on-device-internals` reports the version.
  - **Chrome controls it:** Chrome picks and updates the model on its own schedule, so other users, or a later
    rerun, may get a different Nano with different scores.
- **Test results (Dec 17, per-check prompt, 78 judge-confirmed examples: 46 planted, 32 clean):**

  | System | Planted found | Clean left alone | Planted with extra findings | Median per component |
  |---|---|---|---|---|
  | Qwen3.5 4B (Ollama, temperature 0) | 39/46 (85%) | 23/32 (72%) | 21 | 2.4 s |
  | Gemini Nano (default sampling) | 42/46 (91%) | 6/32 (19%) | 36 | 2.2 s |
  | Gemini Nano, 3 votes | 44/46 (96%) | 1/32 (3%) | 40 | 6.5 s |

  Qwen's weak spots: `accordion-hides-critical-content` 0/3, clean alerts 1/5 and modals 3/6. Nano flags
  nearly everything, so its high recall says little; as it stands it would show a warning on almost every
  component. Not yet weighed against the owner's spot-check of the judge.
- **Open after the test results:** Nano is fast enough but not accurate enough to ship as is, which is the
  "can't run the checks" condition above in substance. Options for the owner: show only a smaller set of
  checks Nano does reliably, retrieve worked examples (a clean and a flawed one per component, from the train
  split) into its prompt and re-test on dev, or treat a stronger local model as the reviewer and Nano as the
  baseline. The LoRA comparison is unchanged.
- **Worked examples (Dec 17, owner chose the second option):** per component, a clean example and one per
  check from the train split, given to the reviewer as prior turns; the answers are written by the judge model
  and kept only when they match the known label exactly (`uv run rag-examples`). 11 of 17 valid train examples
  were kept: every component has a clean example except accordion; most flawed ones were dropped because the
  judge also found a second real problem. Train scenarios are seeded per example, so this small run is the
  start of the LoRA train set.
  - Dev: Nano left 9–10 of 13 clean examples alone (was 2–4) and found 8–10 of 11; Qwen 9/11 and 10/13.
  - Test (one run each, 46 planted, 32 clean):

    | System | Planted found | Clean left alone | Planted with extra findings | Median |
    |---|---|---|---|---|
    | Qwen3.5 4B + examples | 43/46 (93%) | 25/32 (78%) | 21 | 2.1 s |
    | Gemini Nano + examples | 36/46 (78%) | 20/32 (62%) | 17 | 2.6 s |

  - Nano is now right on every clean button, card and alert, and wrong on every clean accordion and modal; it
    found none of the `alert-type-not-in-text` or `modal-misused` problems. Those are exactly the slots with
    no worked example (no clean accordion, no flawed modal-misused or alert-type-not-in-text), so filling the
    missing slots from a bigger train run is the next lever. The extension now uses the same examples.
  - Full train split (Dec 17): 123 of 138 examples valid; the rebuilt worked examples fill 18 of 19 slots
    (no `alert-wrong-severity` answer matched its label). Dev: Nano found 10 of 11 and left 9–11 of 13 clean
    examples alone over two runs; Qwen got all 24 right.
  - Test with the 18 examples (one run each):

    | System | Planted found | Clean left alone | Planted with extra findings | Median |
    |---|---|---|---|---|
    | Qwen3.5 4B + 18 examples | 45/46 (98%) | 30/32 (94%) | 17 | 2.0 s |
    | Gemini Nano + 18 examples | 43/46 (93%) | 21/32 (66%) | 18 | 2.7 s |

    Nano is right on every clean button and card and nearly every clean link and alert, but still wrong on
    every clean accordion (0/3) and modal (0/6), even with a clean example of each in the prompt: there, the
    example alone doesn't override its bias. Not yet weighed against the owner's spot-check of the judge.
- **Spot-check (Dec 18):** the owner answered 60 test examples (10 per component) blind. On the 53 that were
  scored, the judge's label agreed with the owner on 44 (83%): 9 disagreements, about 1 in 6, under this
  decision's 1-in-5 limit. Against the owner's answers, Qwen3.5 4B with examples found 22 of 22 problems the
  owner saw and left 21 of 28 alone. Details in EVALUATION.md (Owner spot-check).


### D25. LoRA on Qwen3 4B with MLX, trained on per-check answers from the train split
*Dec 18 · Owner chose the base model and targets, then the switch to Qwen3 4B (from options laid out by Claude Code)*

- **Question:** How should the LoRA compared with the RAG reviewer (D24) be trained, so the comparison is fair?
- **Decision:**
  - **Base model: Qwen3 4B Instruct (2507)**, trained locally with Apple's MLX (`mlx-lm` 0.32.2) on the M5 Pro
    (O5), on the bf16 weights (`mlx-community/Qwen3-4B-Instruct-2507-bf16`).
    - The owner first chose Qwen3.5 4B, the prompted reviewer's model. It couldn't be trained here: in
      training, `mlx-lm` runs Qwen3.5's linear-attention ("gated delta") layers as a token-by-token loop
      instead of its GPU kernel (`use_kernel=not self.training`), keeping a large state per token per layer.
      At about 1,400 tokens per example that ran out of the GPU's memory even with LoRA on only the top 8
      layers and batch 1.
    - Qwen3 4B is the same size with standard attention. Its untrained copy is scored with the same prompt,
      so "before and after training" stays like-for-like; the Qwen3.5 scores remain as the best prompted
      model.
  - **Targets: per-check answers in the reviewer's exact format**, so the trained model runs through the same
    `rag-eval` and could drop into the extension. Which checks apply comes from the judge-confirmed label
    (the planted problem plus any second problem the judge also found; 35 of 71 flawed examples have one).
    The evidence sentence per check is written by the teacher (Gemma 4 31B, reasoning off) with the answer
    given, so it explains the label rather than deciding it (`uv run lora-data`).
  - **Data:** the 123 judge-confirmed train examples (52 clean, 71 flawed); a seeded 12 held out as valid for
    the loss only. Train shares no scenario with dev or test.
  - **Prompt during training:** the reviewer's system prompt with its checks and guidance, without worked
    examples (O10 option 3, guidance plus fine-tuning).
  - **Settings (`eval/lora/config.yaml`):** LoRA on all layers, rank 16, scale 20, dropout 0.05, AdamW at
    1e-4, effective batch 4 (batch 1 with 4-step accumulation), about 3 passes,
    loss on the answers only.
- **Fair comparison:** the untrained Qwen3 4B (bf16) is scored through the same server and prompt as the
  LoRA, with and without worked examples, so "before and after training" differ only in the adapter.
- **Would change our mind:** if the LoRA doesn't beat the untrained bf16 model given the same prompt, or
  only matches the prompted model with worked examples, training isn't earning its place for this task
  (D21's condition).
- **Known limits:** 111 training examples is small; the judge's labels were later spot-checked by the
  owner (44 of 53 agreed, D24); the generated markup is cleaner than real pages.
- **Training (Dec 18):** 333 steps (about 3 passes) in about 10 minutes on the M5 Pro, batch 1 with 4-step
  accumulation. Validation loss fell from 3.11 to 0.32 at the last step (0.65 after one pass, at iteration 111), so the final
  adapter was used. Merged into the base model and served by LM Studio as `uswds-reviewer-qwen3-4b-lora`.
- **Results (Dec 18, same prompt and server for every row; 78 judge-confirmed test examples, 46 planted, 32
  clean):**

  | Qwen3 4B (bf16, LM Studio) | Planted found | Clean left alone | Planted with extra findings | Median |
  |---|---|---|---|---|
  | Untrained | 31/46 (67%) | 29/32 (91%) | 21 | 8.6 s |
  | **LoRA** | 30/46 (65%) | 29/32 (91%) | 25 | **2.4 s** |
  | Untrained + 18 worked examples | **43/46 (93%)** | **30/32 (94%)** | 15 | 4.8 s |
  | *Reference: Qwen3.5 4B + examples (Ollama, D24)* | 45/46 (98%) | 30/32 (94%) | 17 | 2.0 s |

  Dev (24 examples) agreed: untrained 7/11 and 13/13, LoRA 8/11 and 11/13, untrained with examples 9/11 and
  13/13; LoRA with examples was worst (7/11, 7/13), as it was trained without them.
- **What it shows:**
  - **Training didn't make the model more accurate; it made it faster.** The LoRA learned the short answer
    style (2.4 s against 8.6 s per component, about 3.6 times faster) but not better judgment.
  - **Retrieved worked examples beat fine-tuning by far** on the same model (43 against 30 of 46 found).
    This is D25's "would change our mind" condition: for this task and data size, training isn't earning its
    place on accuracy. It's the clearest O10 result.
  - **The LoRA mixes up which check applies.** It found none of the `alert-wrong-severity` (0/4) or modal
    `button-label-unclear` (0/4) problems and added more second findings (25 of 46). A likely cause: the
    labels included the judge's second problems (35 of 71 flawed examples), so it learned to flag several
    checks at once. A second run would train on the planted check only, with worked examples in the prompt,
    and on more data.


### D26. The reviewer as a local API, and a "local server" option in the extension
*Dec 18 · Owner approved the plan (from the rubric review by Claude Code)*

- **Question:** The rubric's top band for environment setup needs the model "accessible via an API endpoint".
  The extension's Gemini Nano check runs inside Chrome with no API, and LM Studio and Ollama serve generic
  model APIs, not this reviewer.
- **Decision:** `uv run reviewer-api` (`eval/src/uswds_eval/reviewer_api.py`, FastAPI on 127.0.0.1:8787):
  - `POST /review` takes up to 40 components (component type, markup, page title, nearest heading) and returns
    findings: the check, its description, the model's evidence, the USWDS guidance it rests on and a link.
    `GET /health` gives the settings in use, `GET /checks` the checks and guidance, `/docs` an interactive
    reference generated from the request and response models.
  - It wraps a local model server (Ollama or LM Studio) with exactly what the eval scores: the component's
    checks and guidance (the retrieval step), the worked examples, the per-check JSON schema and optional
    voting. Default model: Qwen3.5 4B with worked examples, the best test result (45/46 found, 30/32 clean
    left alone, D24).
  - It listens on 127.0.0.1 only and allows extension origins through CORS, so markup never leaves the
    computer and the extension needs no new permission.
- **Extension:** the popup's component panel offers "Local server" next to "On-device: Gemini Nano" when both
  are available, defaulting to the server because it's more accurate; with the server running it also works in
  Firefox. Components go in batches of 4 so progress moves.
- **Why local rather than SageMaker:** the rubric accepts a local deployment; no AWS credentials go near the
  extension; nothing costs money while idle; and the accurate model runs at about 2 s per component on the
  laptop. A cloud endpoint would add cost and send page markup off the computer for no accuracy gain.
- **Would change our mind:** if the course requires a cloud deployment; the API would then run unchanged in a
  container next to a model server.
- **Update (Dec 18):** the popup became a side panel (D28), where the option is labelled "Reviewer server (this
  computer)"; Firefox support was removed (D32), and the API's CORS now admits only Chrome extension origins.

### D27. Greedy decoding with a JSON schema, one answer per component
*Dec 18 · Claude Code, from the sampling comparison (owner approved running it)*

- **Question:** Which sampling method should the reviewer use (O7)?
- **Comparison (Qwen3.5 4B with worked examples, the API's default; dev 24 examples, test 78):**

  | Sampling | Dev found / clean left alone | Test found / clean left alone | Invalid answers | Median |
  |---|---|---|---|---|
  | **Greedy (temperature 0), JSON schema** | 11/11 · 13/13 | **45/46 · 30/32** | 0 | **2.0 s** |
  | Temperature 0.7, JSON schema | 11/11 · 13/13 | 43/46 · 28/32 | 0 | 2.3 s |
  | Greedy, no schema | 11/11 · 12/13 | 45/46 · 30/32 | 0 | 2.0 s |
  | Temperature 0.7, 5 votes (majority) | 11/11 · 13/13 | 43/46 · 30/32 | 0 | 10.5 s |

  Earlier, on Gemini Nano (D24): 3-vote majority made false alarms worse (6/32 to 1/32 clean left alone),
  because Nano's errors are a steady bias, not noise. Nano's sampling can't be set outside extensions.
- **Decision:** greedy decoding, constrained to the per-check JSON schema, one answer per component.
  - Temperature sampling only added mistakes; voting recovered the clean examples but not the missed problems
    and cost five times the time.
  - The schema made no difference to accuracy here, and with worked examples the model never produced invalid
    JSON without it. It stays on as a guarantee: it costs nothing, and the feasibility run (O7) and Nano both
    produced unusable output without one.
- **Would change our mind:** a model whose errors look like noise rather than bias (voting would then help),
  or a backend without schema support (then the valid-output rate needs tracking).

### D28. Side panel instead of a popup; one "Check this page" runs the rules and the AI review together
*Dec 18 · Owner, while trying the extension with the local server (options from Claude Code)*

- **Question:** Trying the extension end to end, the owner found three problems:
  - the popup had no room for the results: Chrome caps popups at 800 × 600 px, and ours was 420 × 600;
  - "Scan this page" (rules) and "Check components" (AI) looked like rival buttons, with separate results;
  - clicking an AI finding scrolled the page but highlighted nothing.
- **Options for space:**
  1. a wider popup, still 600 px tall;
  2. an "Open full report" tab;
  3. a side panel;
  4. outlines and notes drawn on the page itself.

  Claude Code recommended 1 and then 2, warning that a side panel might not get page access. The owner chose
  the side panel (option 3).
- **Decision:**
  - **Side panel.** WXT builds one `sidepanel` entrypoint as Chrome's `side_panel` and Firefox's
    `sidebar_action`. The toolbar icon has no popup: clicking it opens the panel (`background.ts`).
    - **Page access is unchanged.** That click is still what grants `activeTab`, so the extension reads a page
      only after the user clicks the icon on it. Chrome adds the `sidePanel` permission, which shows no install
      warning and gives no page access. Firefox needs nothing new.
    - **The panel stays open across tabs.** Results belong to the tab that was checked and clear when the user
      switches tabs or that page reloads.
    - **Tabs not yet clicked.** On a tab where the icon hasn't been clicked, the panel says to click it.
  - **One button.** "Check this page" runs the rules first, which take under a second and show at once, then the
    AI review (D24, D26).
    - **One list and one set of counts.** AI findings are tagged "AI", count as notices because they are
      judgment calls rather than rule failures, and are listed after the rules' errors and warnings, ahead of the
      rules' own notices.
    - **A checkbox turns the AI review off.** It sits next to the model choice.
    - **A failed AI review leaves the rule results in place.**
  - **Show on page.** Clicking a finding:
    - outlines its element in blue and keeps the outline until another finding is chosen or highlights are
      cleared, whether the finding came from the rules or the AI;
    - marks the finding as selected in the panel;
    - says when the element is hidden (a closed modal, a collapsed accordion, a mobile-only menu) or no longer
      on the page.
- **Checked:**
  - **Unit tests:** all 84 pass.
  - **End-to-end tests:** 20 pass in Chromium and Firefox. New ones cover:
    - the combined counts and order;
    - the AI review switched off;
    - a page that's clean for both;
    - selecting a finding, including hidden elements;
    - the outline on the real content script.
  - **Narrowest panel:** the layout holds at 320 px, the narrowest Chrome allows.
  - **Owner's checks in Chrome:** the side panel and the single button.
  - **Not yet checked:** the side panel in Firefox, and the "click the icon on this tab" path in either
    browser.
- **Would change our mind:**
  - if a browser stops granting `activeTab` when the icon opens the panel; the fallback is option 2, the
    report tab;
  - if a model ever needs minutes per page; the AI review would then go back to its own button.
- **Update (Dec 18):** Firefox support was removed (D32), so the `sidebar_action` build and the Firefox checks no
  longer apply. The end-to-end suite is now 12 tests in Chromium, and the unit tests number 88.

### D29. Drop slice 2: no full axe-core run in the extension
*Dec 18 · Owner (recommendation from Claude Code)*

- **Question:** Slice 2 planned to run the full axe-core suite in the content script and list its results in the
  same findings list, labeled by source. With three days left, is it worth building?
- **Options:**
  1. build slice 2;
  2. drop it and show axe separately in the demo.
- **Evidence:**
  - axe already has a dedicated browser extension (axe DevTools), so a second copy inside ours adds nothing for
    users.
  - The project's point is what general checkers miss. Running axe on the demo page found one kind of issue
    (color contrast, 3 elements) and none of the 9 planted usage problems (the page's other 3 components are clean); that contrast is clearer with axe
    beside the extension than inside it.
  - The time is better spent on the spot-check, the demo and the rehearsal.
- **Decision:** Option 2. The four axe-core rules the extension already runs (`label`, `select-name`,
  `image-alt`, `heading-order`, D20) stay: they're reported under our own issue ids, the rule results count
  them, and the USWDS label rule builds on them. The demo runs axe DevTools next to the extension (DEMO.md).
- **Would change our mind:** feedback that people want one tool rather than two; the content script already
  loads axe-core, so slice 2 would be a small change.

### D30. Gemini Nano reviews only buttons, links, cards and alerts
*Dec 18 · Owner (recommendation from Claude Code)*

- **Question:** The extension is far more usable when nothing has to be installed, which makes Gemini Nano the
  engine most users would actually get. But Nano raised many more false alarms than the server model. Can the
  Nano path be made trustworthy without new training or eval runs?
- **Evidence:** [Where Gemini Nano falls behind](NANO_GAP.md). On test, Nano matched Qwen3.5 4B exactly on
  buttons, links, cards and alerts (30/31 found, 21/23 clean left alone for both). The whole gap was modals and
  accordions: 13/15 found against 15/15, and 0 of 9 clean left alone against 9 of 9.
- **Options:**
  1. keep Nano on all six components, marked beta;
  2. limit Nano to the four components where it matched the server, and leave modals and accordions to the
     server (the rules still check their markup);
  3. drop Nano and require the server.
- **Decision:** Option 2.
  - With Nano selected, the AI review covers buttons, links, cards and alerts (`NANO_COMPONENTS` in
    `extension/src/ai/nano.ts`). The AI box says modals and accordions need the reviewer server, and the status
    line says how many were left out.
  - The server path is unchanged and still reviews all six.
  - **How to read the numbers:** this choice was made from test results, so the test score can't measure it
    fairly. It's a product decision based on the analysis, not a new score. Nano's results in
    [Evaluation](EVALUATION.md) are unchanged.
- **Checked:** 88 unit tests (one new: which components Nano reviews) and 24 end-to-end tests in Chromium and
  Firefox (one new: a stand-in Gemini Nano reviews the button and reports the modal and accordion it left out).
- **Would change our mind:** a larger dev set for modals and accordions on which a Nano fix (greedy sampling,
  more clean worked examples) leaves clean ones alone (NANO_GAP.md, opportunities 2, 3 and 6).

### D31. No Claude-on-Bedrock baseline
*Dec 18 · Owner (recommendation from Claude Code)*

- **Question:** D15 planned to run Claude on Bedrock through the same harness, prompt and schema as a frontier
  baseline. It was never run. Is it still worth doing before the deadline?
- **Evidence:**
  - The shipped reviewer (Qwen3.5 4B with worked examples) found 45 of 46 planted problems and left 30 of 32
    clean examples alone on test. A frontier model could at best tie or win by one to three examples, which
    wouldn't change any conclusion.
  - Its other use was a second opinion on the remaining errors, which might be label mistakes rather than model
    mistakes. The owner's blind spot-check of the judge answers that directly.
  - The innovation case already rests on other comparisons: what axe can't catch, rules vs. AI, worked examples
    vs. LoRA vs. guidance alone, local vs. Gemini Nano (NANO_GAP.md), and the sampling experiment (D27).
  - Cost: about half a day, an AWS sign-in and model charges, three days before the deadline, competing with
    the spot-check and the rehearsal.
- **Options:**
  1. run it as D15 planned;
  2. drop it, and say openly that the test set leaves little room above the local model.
- **Decision:** Option 2. Reported as a limit in the demo Q&A. The Bedrock client from the feasibility harness
  (`eval/src/uswds_eval/llm.py`) stays, so the run remains a small job.
- **Would change our mind:** the spot-check finding many questionable judge labels. A frontier model's view of
  the disputed examples would then help separate label errors from model errors.
- **Update (Dec 18):** the spot-check found 9 disagreements in 53 (about 1 in 6), under D24's limit, so this
  condition wasn't met and the decision stands.

### D32. Chrome only for now; Firefox support removed
*Dec 18 · Owner*

- **Question:** D3 kept Chrome and Firefox. With three days left, is Firefox worth the extra builds, tests, docs and
  manual checks?
- **Evidence:**
  - Gemini Nano is Chrome only, so in Firefox the AI review needed the local server; Firefox users got a smaller
    product either way.
  - Firefox doubled the end-to-end runs and added a build, a launch-script option, a manifest block, a separate
    sidebar call and an open manual check, with no rubric criterion asking for a second browser.
- **Decision:** Chrome only. Removed: the Firefox manifest settings, the sidebar branch in `background.ts`, the
  `*:firefox` and `build:all` scripts, the Firefox Playwright project and `try-local-server.sh --firefox`. Docs
  now describe Chrome only. Checked: 88 unit tests and 12 end-to-end tests in Chromium.
- **How to add it back:** revert the commit that made this change. WXT builds both from one codebase, so the
  extension code itself needs no Firefox-specific work beyond what that commit removed.
- **Would change our mind:** users who need Firefox, or a cloud model option (NANO_GAP.md), which would give
  Firefox users the full AI review without the local server.

---

## Open questions

Raised early in the project. All were resolved by later decisions, as noted under each and in the summary table.

### O3. What the model sees: markup only vs. markup with text
*Resolved: markup with text (option 3 in effect). Text is needed for most checks, and it goes only to Gemini Nano on the device or to the reviewer API on the same computer (D24, D26).*

- **Context:** Several judgment issues depend on the text, such as `alert-wrong-severity`,
  `vague-link-text` and `alert-for-static-content`. Sending page text to a server is a privacy concern for
  government users.
- **Options:**
  1. Markup only (text stripped)
  2. Markup with text
  3. Text included only when the model runs locally (ties to O9)
  4. A user setting
- **Trade-off:** privacy against judgment recall. We can **measure** that trade-off on the eval set by
  running with and without text.

### O4. Training data source
*Decided for the alert slice in D21 (Claude as teacher, mixed with real training-split alerts). Revisit when
widening to other issues.*

- **Options:**
  1. Programmatically break the official USWDS examples. The labels come free, but the variety is limited.
  2. LLM-generated examples. More variety, but the labels need checking, and the generator must not be
     used to make test cases.
  3. A mix.
- **Constraint:** no training data from test-split sites (D9).

### O5. Where training runs
*Resolved: local GPU (option 3), Apple MLX on the M5 Pro (D25).*

- **Options:**
  1. SageMaker training jobs
  2. EC2 GPU instances
  3. Local GPUs
- **Considerations:** cost, setup time, and how easily the adapter moves to the serving environment.
- **Context (Dec 11):** the local GPU is an **Apple M5 Pro with 48 GB of unified memory** (no NVIDIA GPU).
  Local LoRA training would use Apple's MLX (`mlx-lm`) rather than the CUDA tooling; 48 GB is plenty for a
  3–4B model.

### O6. Serving architecture
*Resolved: a local FastAPI service over Ollama or LM Studio, not SageMaker (D26).*

- **Options:**
  1. SageMaker real-time endpoint (a vLLM container serving the LoRA) behind API Gateway and Lambda
  2. SageMaker called more directly
  3. vLLM on EC2
- **Context (Dec 11):** vLLM doesn't run on Apple Silicon, so if training happens locally (O5), serving
  means either a local server (MLX or Ollama) or converting the merged model for a SageMaker endpoint.
- **Constraints:**
  - the rubric requires an API endpoint;
  - no AWS credentials in the extension;
  - GPU endpoints cost money while running.

### O7. Sampling methods to compare
*Resolved: all four compared on dev and test; greedy decoding with the schema chosen (D27).*

- **Options:**
  - greedy decoding
  - temperature / top-p sampling
  - JSON-schema-constrained decoding
  - self-consistency voting (sample about 5 times, keep findings that appear in 3 or more)
- **Context:** sampling is named twice in the rubric. In the feasibility run, Qwen produced invalid JSON
  once even with a schema, and once produced runaway output, so the valid-output rate is worth measuring.

### O8. Eval size vs. labeling time
*Resolved: generated, judge-confirmed sets (78 test examples) instead of hand labeling, with a 60-example owner spot-check of the labels (D24).*

- **Options:**
  1. About 150 synthetic and 50 real-world cases
  2. About 100 cases in total
- **Trade-off:** smaller sets mean wider error bars on per-issue-type numbers. Larger sets cost the
  student's labeling time.

### O9. In-browser model (stretch)
*Resolved: option 2, Gemini Nano through Chrome's Prompt API (D24), limited to four components (D30).*

- **Options:**
  1. Run our own fine-tuned model with WebGPU. Merge the adapter, quantize to 4-bit, then compile it with
     MLC for WebLLM, or export it to ONNX for Transformers.js. About a day of work.
  2. Use the browser's built-in model: Gemini Nano through Chrome's Prompt API, or Firefox's `trial.ml`.
  3. Skip it, and serve the model off the browser (O6).
- **Evidence** (checked Dec 13, 2026; mostly third-party write-ups, so check the official docs before
  relying on any single figure):
  - **Size ceiling.** WebLLM's largest prebuilt models are 8B, at about 6 GB of GPU memory at 4-bit;
    Qwen3-4B at 4-bit is about 3.4 GB. WebGPU only guarantees small buffers unless more is requested; on
    M-series Macs the reported maximum buffer is 2–4 GB, so weights are sharded. Larger models (14B, or
    30B at about 15 GB) have no WebGPU builds and hit a 16 GB JavaScript/Wasm memory cap.
    [WebLLM models](https://webllm.mlc.ai/models/),
    [three walls of in-browser inference](https://daneel.injen.io/research/three-walls-browser-llm-inference-2026.html),
    [missing 14B build](https://dev.to/jangwook_kim_e31e7291ad98/webllm-in-production-cold-starts-service-worker-blocking-and-the-missing-14b-webgpu-build-4kf)
  - **Who can run it.** A 4B model is a 2–3 GB first download, and it needs a GPU with a few GB free. The
    owner's M5 Pro (48 GB) can go far past 8B; a typical government laptop (8–16 GB, integrated
    graphics) realistically can't run more than 1–4B. **So 1–4B is the target range,** and "runs at 4-bit
    in the browser" becomes a selection criterion for D8 if we pursue option 1.
  - **Where it runs in an extension.** WebGPU works in Chrome's extension service worker since Chrome
    124, but the worker is suspended when idle and drops the loaded model. Most extensions host the model
    in an offscreen document (one per extension), with the service worker passing messages between it
    and the content script. Runtime files must be bundled with the extension, not loaded from a CDN.
    [WebLLM service-worker example](https://github.com/mlc-ai/web-llm/blob/HEAD/examples/chrome-extension-webgpu-service-worker/),
    [Transformers.js in an extension](https://huggingface.co/blog/transformersjs-chrome-extension),
    [moving to an offscreen document](https://dev.to/sathiyasenpai/why-i-moved-my-transformersjs-pipeline-out-of-the-chrome-mv3-service-worker-and-into-an-offscreen-1kk4)
  - **Firefox.** WebGPU has shipped on Windows since Firefox 141, and on Apple silicon Macs since Firefox
    145 (macOS Tahoe) and 147 (all supported macOS versions). Intel Macs and Linux don't have it by default.
    So option 1 works in both browsers on Windows and Apple silicon, and only in Chrome elsewhere.
    [WebGPU browser support](https://en.wikipedia.org/wiki/WebGPU),
    [support table, Nov 2026](https://threejsresources.com/webgpu/browser-support)
  - **Built-in models (option 2).** Neither can load our adapter.
    - Gemini Nano (Chrome only) needs 22 GB of free disk and either a GPU with 4 GB of memory or 16 GB of
      RAM with 4+ cores; it downloads in the background on first use. It is free to call, so it is a
      cheap extra *baseline*, not a way to ship our model.
      [Prompt API guide](https://dev.to/max_quimby/chromes-gemini-nano-prompt-api-a-step-by-step-guide-26n3)
    - Firefox's `trial.ml` API is experimental: behind `about:config` flags outside Nightly, "virtually
      guaranteed to change", and limited to models from Mozilla's hub or approved Hugging Face
      organizations. Not viable for our model.
      [WebExtensions AI API](https://firefox-source-docs.mozilla.org/toolkit/components/ml/extensions.html)
- **Trade-off:** a strong privacy story (no page content leaves the browser, which also resolves O3) and no
  serving cost, against a day of conversion work, a large first download, hardware users may not have,
  and partial Firefox coverage.
- **Option 2 in more detail (Dec 16): Gemini Nano plus a USWDS guidance lookup**, proposed as a baseline, not a
  replacement for the fine-tuned model.
  - Retrieval is a direct lookup, not similarity search: the extension already knows each element's component
    (`usa-alert`, `usa-modal`, …), so it puts that component's guidance (D16) in the prompt. The whole guidance
    set is 561 items across 39 components, about 30,000 tokens (about 120 KB, CC0), and fits in the extension;
    the largest component (link) is about 2,300 tokens, alert about 900.
  - For: no serving cost, nothing leaves the browser, and guidance in the prompt already works (O10).
  - Against: quality unknown (small models varied widely on alerts, D8); no LoRA, so it can't be the trained
    model; Chrome only, with no usable Firefox equivalent; needs 22 GB of disk and 4 GB of GPU memory or 16 GB of
    RAM. Context size and JSON-output support still need checking against Chrome's documentation.
  - Measuring it needs real Chrome with the model downloaded, not Playwright's bundled Chromium. Planned once
    the test-split comparison is set up.
  - Prototype built Dec 16, then widened to six components under D24: **Check components** in the popup,
    shown only where Chrome's `LanguageModel` exists. It reviews buttons, links, alerts, cards, accordions and
    modals, using the prompts the eval exports (`uv run rag-export`), so the extension asks exactly what the
    eval measures. Chrome docs checked Dec 16: extensions since Chrome 138, web pages since 148, no manifest
    permission, `responseConstraint` since 137. Test page: `extension/test-pages/ai-components.html`
    (made-up components, not eval data).
  - The eval drives the owner's installed Chrome (159) itself rather than Playwright's launch, whose default
    flags turn off component updates and background networking; with its own profile, Gemini Nano downloaded
    in about 2 minutes. First call per component about 45 s (session set-up), then about 2 s per element.

### O10. Guidance in the prompt vs. learned by fine-tuning
*Resolved: guidance plus worked examples in the prompt beat the LoRA on accuracy (D25).*

- **Context:** with the guidance extracted (D16), the relevant items for a component could be put in the
  model's prompt at inference time, instead of (or as well as) being learned through fine-tuning.
- **Options:**
  1. Fine-tuning only (short prompt)
  2. Guidance in the prompt only (no fine-tuning; a retrieval-style baseline)
  3. Both
- **Trade-off:** longer prompts cost latency and context; fine-tuning alone may not generalize to held-out
  issue types. All three can be measured on the same eval set, which makes it a good comparison to present.
- **First data (Dec 16):** option 2 alone already does most of the work on `alert-wrong-severity`. With the
  guidance on alert types in the prompt, Qwen3.5 4B matched the student on 14 of 16 dev alerts at 0.8 s
  median (D21, second result). Options 1 and 3 can only be measured once a fine-tuned model exists.
  (The dev numbers predate the static-content pass, which left only 4 dev alerts scorable for type; treat
  them as an early signal.)
- **Option 2 in the browser (Dec 16):** the same approach could run on Chrome's built-in Gemini Nano, with the
  element's component guidance looked up from a bundled copy of the guidance. Added as a baseline under O9.
- **Option 2 across six components (Dec 17, D24 test set):** with the guidance in a per-check prompt, Qwen3.5
  4B found 39 of 46 planted problems and left 23 of 32 clean examples alone; Gemini Nano flagged nearly every
  clean example (6 of 32 left alone). How the answer is asked for mattered as much as the guidance itself.
  With a worked clean and flawed example per component in the prompt, Nano left 20 of 32 alone and Qwen found
  43 of 46 and left 25 of 32 alone: retrieved examples helped the smallest model most. With examples for 18 of 19 checks: Qwen 45/46
  and 30/32, Nano 43/46 and 21/32.
- **Options 1–3 compared (Dec 18, D25, Qwen3 4B, test):** guidance in the prompt only, 31/46 found and 29/32
  clean left alone; guidance plus a LoRA, 30/46 and 29/32 but about 3.6 times faster; guidance plus retrieved worked
  examples, 43/46 and 30/32. At this data size, examples in the prompt beat fine-tuning on accuracy.
