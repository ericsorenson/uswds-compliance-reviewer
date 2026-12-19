# Evaluation expectations

> **Historical (Dec 19):** an early draft, kept for the record and never finished. The evaluation that was run
> uses generated, judge-confirmed test sets instead of the datasets below (D24), and the Claude baseline it waits
> for was dropped (D31). Current method and results: [docs/EVALUATION.md](../docs/EVALUATION.md).

What we expect each system to do, written **before** the locked test set is scored, so results
can't be reinterpreted after the fact. Status: **draft**. Model targets are still to be set (see the end).

## Datasets

| Set | Source | Used for | Who sees it |
|---|---|---|---|
| Dev | The 23 feasibility cases plus more hand-written and generated cases | Prompt and data iteration, debugging | Freely |
| Locked test: synthetic | Hand-written cases, never produced by the training-data generator | Milestone scoring only | Scored at milestones; not read while iterating |
| Locked test: held-out issue types | 2–3 issue types with no training examples | Generalization | Same as above |
| Locked test: real world | Snippets from USWDS showcase sites assigned to the test split (split **by site**) | Real markup, false positives in the wild, gray areas | Same as above |

Training data never comes from test-split sites, and never from the generator that might be used
to make test cases.

## Labels

Each case lists the findings we expect:

```json
{
  "id": "rw-042",
  "source": {"site": "...", "url": "...", "captured": "2026-12-09", "uswds_version": "3.8.1"},
  "expected": [
    {"issue": "alert-wrong-severity", "selector": ".usa-alert", "why": "Success message in an error alert", "guidance": "https://designsystem.digital.gov/components/alert/"}
  ],
  "acceptable": [
    {"issue": "unknown-usa-class", "selector": ".usa-nav__primary--mobile", "why": "Site-specific modifier on a USWDS block; intentional"}
  ]
}
```

- **expected**: the system must report this issue. Missing it counts against recall.
- **acceptable**: a gray area. Reporting it is neither rewarded nor penalized.
- Anything else a system reports is a **false positive**.
- A case with no `expected` findings is a **clean case**.
- Standing gray areas, labeled `acceptable` wherever they occur: `custom-usa-class` (a site's own class
  using the `usa-` prefix; USWDS doesn't forbid it, see D20).

## Metrics

Reported overall, per issue category (rule-catchable vs. judgment), per issue type, and per dataset.

| Metric | Definition |
|---|---|
| Recall | Expected findings detected ÷ expected findings |
| Precision | Detected expected findings ÷ (detected expected findings + false positives) |
| Clean-case false-positive rate | Clean cases where the system reported anything ÷ clean cases |
| Localization accuracy | Detected expected findings whose element matches the labeled selector ÷ detected expected findings |
| Valid-output rate | Responses that parse and match the output schema ÷ responses (LLMs only) |
| Latency | Median and 90th-percentile seconds per snippet |

Issue-level matching (did the system name the right issue for the case) is the headline. Localization
is reported alongside it once selectors are labeled.

## Rule-based baselines: exact expectations

These systems are deterministic, so their expectations are assertions, like unit tests. Any mismatch
means a labeling error or a harness bug, and is fixed before results are reported.

- **Extension rules** detect an issue if and only if the issue maps to an extension rule in
  `taxonomy.json` and the case contains it. Since Dec 11 that is every rule-catchable issue: the
  extension's own rules plus the axe-core rules it runs (`label`, `select-name`, `image-alt`,
  `heading-order`), reported under the issue ids they map to. Its own label rule also catches an input
  whose only label is a `placeholder`, which axe misses. They detect nothing on clean cases and nothing
  for judgment issues.
- **axe-core** detects `form-input-missing-label`, `image-missing-alt` and `skipped-heading-level`
  where present, with these known exceptions:
  - an input whose only label is its `placeholder` passes axe's `label` rule;
  - on a non-button accordion toggle, axe reports `aria-allowed-attr`. That is a side effect of the
    same bug, but it isn't credited, because the issue list maps it to nothing.
  axe detects no judgment issues.

## Models: targets

To be set after the Claude baseline is measured. Targets will cover, at least: judgment recall, clean-case
false-positive rate, valid-output rate, and latency for the fine-tuned model, each compared against the
base model and Claude.

Feasibility results so far (dev set, 23 cases, one run each; not a basis for targets on its own):

| System | Rule-catchable recall | Judgment recall | Precision | Clean cases flagged |
|---|---|---|---|---|
| axe-core | 2/12 | 0/8 | 67% | 0/3 |
| Extension rules (Dec 9) | 7/12 | 0/8 | 100% | 0/3 |
| Extension rules (Dec 11, all 13 rule-catchable issues covered) | 12/12 | 0/8 | 100% | 0/3 |
| Qwen3.5-4B (base) | 9/12 | 4/8 | 57% | 2/3 |
| Claude Opus 5.5 | pending | pending | pending | pending |
