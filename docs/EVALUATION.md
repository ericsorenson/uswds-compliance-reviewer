# Evaluation

How the AI reviewer is measured, and the results. The rule checks are tested separately (below), since their
answers are certain.

## Summary

On the locked test set (78 examples: 46 with a planted problem, 32 clean), the default configuration, Qwen3.5 4B
with retrieved guidance and worked examples, found **45 of 46** planted problems and left **30 of 32** clean
components alone, at about 2 seconds per component. Gemini Nano with the same prompt found 43 of 46, but left only
21 of 32 clean components alone. A LoRA fine-tune of Qwen3 4B was faster but no more accurate than the untrained
model, and well behind worked examples in the prompt.

The scores use the judge model's labels. In a blind spot-check of 53 scored test examples, the owner agreed with
those labels on 44 (83%), within the 1-in-5 disagreement limit set in advance (D24). Scored against the owner's own
answers, Qwen3.5 still found every problem the owner saw ([Owner spot-check](#owner-spot-check)).

## The eval set

### Why generated examples

Hand-labeling enough real components for six component types wasn't feasible in the time available. Real pages
also rarely contain the problems worth testing; for example, a crawler almost never reaches a real error or success
message (D23). So the examples are generated with the answer known by construction, and checked by a separate,
larger model (D24).

### How an example is made

```
spec:  component + government-service scenario + one check to violate (or none)
  │
  ├─ Teacher (Gemma 4 31B, reasoning off) writes the markup, page title and nearest heading,
  │    starting from a minimal USWDS 3 skeleton so class names are real
  │
  └─ Judge (Qwen3.8 27B, reasoning on) sees the component's full list of checks, not the planted one,
       and says which problems it finds
            → valid if the judge finds exactly the planted problem (or nothing, for a clean example)
```

- **Planted problems:** each check has two or three ways to plant it. For example, unclear button text is planted
  as a noun phrase ("Permit renewal"), a vague label ("Continue") or a label of ten words or more
  (`eval/guidance/checks.json`).
- **Validity:** only judge-confirmed examples are scored. The others stay in the file, marked invalid.
- **Code:** `eval/src/uswds_eval/component_generate.py`. Output: `eval/generated/components-{train,dev,test}.json`.

### Guardrails

- **The model under test never writes or grades its own tests.** The teacher and the judge are different, larger
  models than the ones being scored.
- **Splits are by scenario.** Train, dev and test never share a government-service scenario (10 test scenarios, such
  as "renewing a commercial fishing permit" and "applying for disaster assistance after a flood").
- **Test is for scoring, dev for developing.** Prompts and settings were tried on dev, and each configuration was
  run once on test. Three later choices did follow test results: adding worked examples and filling the empty example
  slots (D24; the examples come only from the train split), and limiting Gemini Nano to four components (D30).
- **The scoring code is tested.** 44 Python tests (`uv run pytest`) cover answer parsing, majority voting and
  scoring, and check that each of the 27 committed result files in `eval/baselines/` still scores to the summary
  saved with it.
- **Every decision is logged** with its options and evidence in [DECISIONS.md](DECISIONS.md).

### Size

| Split | Generated | Judge-confirmed | Used for |
|---|---|---|---|
| Train | 138 | 123 | Worked examples, LoRA training data |
| Dev | 31 | 24 (11 planted, 13 clean) | Developing prompts and settings |
| Test | 88 | **78 (46 planted, 32 clean)** | Final scores |

Test examples by component (planted / clean): button 7/6, link 8/6, alert 15/5, card 1/6, accordion 7/3, modal 8/6.
The judge confirmed the fewest accordion (10 of 14) and card (7 of 10) examples.

## Metrics

- **Planted found (recall):** of the examples with a planted problem, how many the system flagged for that problem.
- **Clean left alone:** of the clean examples, how many the system flagged nothing on. A false alarm here means the
  extension would show a warning on a component with nothing wrong.
- **Planted with extra findings:** examples where the system also flagged a check that wasn't planted. These aren't
  counted as false positives, because in the trial the judge found genuine second problems, such as a link styled
  as a button (D24). It's reported so the rate is visible.
- **Median time per component.**

Both rates matter. A system that flags everything scores perfect recall and is useless, which is exactly what
Gemini Nano did at first.

## Results

All on the locked test set (78 examples), one run each, with the same prompt and answer schema unless noted.

### Prompt format (no worked examples)

| System | Planted found | Clean left alone | Extra findings | Median |
|---|---|---|---|---|
| Qwen3.5 4B (Ollama, greedy) | 39/46 (85%) | 23/32 (72%) | 21 | 2.4 s |
| Gemini Nano | 42/46 (91%) | 6/32 (19%) | 36 | 2.2 s |
| Gemini Nano, 3 votes | 44/46 (96%) | 1/32 (3%) | 40 | 6.5 s |

Before this, on dev, asking for a list of problems made both models flag almost every clean example (2 of 13 left
alone). Going through the checks one at a time, evidence before answer, fixed it for Qwen but not for Nano.

### Worked examples in the prompt

| System | Planted found | Clean left alone | Extra findings | Median |
|---|---|---|---|---|
| Qwen3.5 4B + 11 examples | 43/46 (93%) | 25/32 (78%) | 21 | 2.1 s |
| Gemini Nano + 11 examples | 36/46 (78%) | 20/32 (62%) | 17 | 2.6 s |
| **Qwen3.5 4B + 18 examples (default)** | **45/46 (98%)** | **30/32 (94%)** | 17 | **2.0 s** |
| Gemini Nano + 18 examples (in Chrome, 4 components) | 43/46 (93%) | 21/32 (66%) | 18 | 2.7 s |

Filling the missing example slots (11 to 18) helped both models. Nano is right on every clean button and card, but
still wrong on every clean accordion (0/3) and modal (0/6), even with a clean example of each in the prompt.
On buttons, links, cards and alerts it gets the same scores as Qwen (not always on the same examples); the whole gap is in modals and accordions. Patterns
and ways to close the gap: [Where Gemini Nano falls behind](NANO_GAP.md).

### Fine-tuning (LoRA) vs. worked examples

Qwen3 4B Instruct, the same prompt and server for every row (D25; details in the [model card](MODEL.md#lora-fine-tune)):

| System | Planted found | Clean left alone | Extra findings | Median |
|---|---|---|---|---|
| Untrained | 31/46 (67%) | 29/32 (91%) | 21 | 8.6 s |
| LoRA | 30/46 (65%) | 29/32 (91%) | 25 | 2.4 s |
| Untrained + 18 worked examples | 43/46 (93%) | 30/32 (94%) | 15 | 4.8 s |

Training made the model about 3.6 times faster, by teaching it the short answer style, but not more accurate.
Worked examples beat it by 13 planted problems on the same model.

### Sampling

The sampling comparison (greedy vs. temperature 0.7 vs. 5-vote majority, with and without the schema) is in
[Inference](INFERENCE.md#sampling-method). Greedy decoding with the schema was best: 45/46 and 30/32 at 2.0 s.

### Where the default configuration still fails

- **Missed:** one planted problem out of 46.
- **False alarms:** two clean components out of 32.
- **A known weak check: unclear button text.** On test, Nano raised 8 false alarms in 20 components where the
  problem wasn't planted; Qwen3.5 raised none. But in a live request on Dec 18, Qwen3.5 flagged "Renew your permit",
  agreeing that it starts with a verb and flagging it anyway. The check combines two questions ("is it vague?",
  "does it start with a verb?"). Splitting it is on the task list.

### Owner spot-check

Dec 18. The owner answered 60 test examples (10 per component, a fixed random sample) blind, without seeing the
planted answer or the judge's (`uv run spot-check --split test`; answers in `eval/labels/spot-check-test.json`).
53 of them are judge-confirmed and used in the scores.

- **Agreement:** the owner agreed with the scoring label (is the planted problem there, or is a clean example
  clean?) on **44 of 53 (83%)**. D24 set "more than about 1 in 5 disagree" as the point to revisit the scores; this
  is under it. On all 60, the judge agreed with the owner on 48.
- **Which way the 9 disagreements go:** on 6, the owner didn't see the planted problem at all (2
  `button-for-navigation`, 2 `button-label-unclear`, 1 `card-misused`, 1 `link-for-action`). On 3 clean examples,
  the owner saw a problem (two accordions, one alert). So the labels lean toward finding problems the owner
  considers arguable, not toward missing them.
- **The owner also saw second problems** on planted examples, most often `alert-type-not-in-text` (5 alerts).
  That's the check Qwen3.5 adds most often as an extra finding, so some of those "extras" may be right.

Scored against the owner's answers instead of the judge's, on the same 53 examples. "Found" counts the 22 planted
problems the owner saw; "left alone" counts the 28 examples where the owner saw no problem at all:

| System | Judge labels: found | Judge labels: left alone | Owner: found | Owner: left alone |
|---|---|---|---|---|
| Qwen3.5 4B + 18 examples (default) | 28/28 | 23/25 | **22/22** | 21/28 |
| Gemini Nano + 18 examples | 27/28 | 16/25 | 21/22 | 16/28 |
| Qwen3 4B + 18 examples | 25/28 | 24/25 | 21/22 | 23/28 |
| Qwen3 4B LoRA | 18/28 | 22/25 | 15/22 | 24/28 |

- **The conclusions hold:** the default reviewer finds every problem the owner sees, Nano raises the most false
  alarms, and worked examples beat the LoRA on finding problems.
- **False alarms are higher by the owner's standard** (21 of 28 left alone for Qwen3.5), mostly because the model
  agrees with the judge on the 6 planted problems the owner didn't see.
- **Small sample, one person:** 53 examples and a single labeler, so treat these as a check on the labels, not as
  new headline numbers.

## Limitations

- **The judge's labels are checked on a sample only.** The owner agreed with 44 of 53 (above). The rest of the test
  set rests on the judge, and the owner is one person.
- **Clear-cut cases only.** Keeping only judge-confirmed examples leaves out ambiguous ones, so these scores describe
  clear problems, not borderline ones.
- **Shared blind spots.** The teacher and judge may miss the same things, and a spot-check of this size may not
  reveal it.
- **Cleaner than real pages.** Generated markup is tidier than real sites. A real-world check would need labeled
  real components.
- **Small numbers.** 46 planted and 32 clean examples mean one example is 2–3 points. Differences of one or two
  examples (such as LoRA 30 vs. untrained 31) are ties.
- **Nano varies.** Gemini Nano's sampling can't be fixed outside an extension, so its scores vary from run to run,
  and Chrome may update the model (`v3Nano` 2025.06.30.1229 for every result here).

## Earlier work

Before D24 the project evaluated one judgment issue, alert type, against real alerts crawled from 87 USWDS showcase
sites, labeled by the owner without seeing the styled type (D10, D19, D22, D23). Labeling showed that real sites have
almost no genuine error or success messages, and that many alerts are callout boxes, which led to generated examples
for the main eval. The crawl, survey and labels are in `eval/realworld/` and `eval/labels/`.

## Rule checks

The extension's rules are deterministic, so they're tested directly rather than scored:

- **No false positives on correct markup:** every rule runs against the official USWDS component test templates and
  must report nothing, apart from a short documented list of stale templates.
- **Each rule fires on broken markup:** unit tests and the test page (`extension/test-pages/index.html`) cover every
  rule, and an end-to-end test checks the real content script finds exactly the 17 expected problems there.
- **88 unit tests and 12 end-to-end tests** in Chromium ([Deployment](DEPLOYMENT.md#tests)).
