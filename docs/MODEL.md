# Model card: USWDS component reviewer

## Overview

The reviewer reads one USWDS component and decides, for each check that applies to that component type, whether
the markup shows the problem, citing the USWDS guidance behind it. It is a small language model adapted to the task
by **retrieval and worked examples in the prompt**: the component's guidance, plus examples from the training split.
A LoRA fine-tune was trained and compared, and didn't beat the prompted model.

| | |
|---|---|
| **Shipped model** | Qwen3.5 4B (`qwen3.5:4b` in Ollama, 4.5 billion parameters, `nvfp4` quantization), served by the [reviewer API](API.md) |
| **On-device alternative** | Gemini Nano in Chrome (`v3Nano` 2025.06.30.1229 for every result here), through Chrome's Prompt API |
| **Trained and compared** | LoRA on Qwen3 4B Instruct 2507 (bf16), `uswds-reviewer-qwen3-4b-lora` |
| **Adaptation** | Retrieved guidance and 18 worked examples in the prompt; greedy decoding with a JSON schema |
| **Task** | 12 judgment checks across 6 components: button, link, alert, card, accordion, modal |
| **Test result** | 45/46 planted problems found, 30/32 clean components left alone, about 2 s per component |
| **Owner** | Student final project, Dec 2026. Not affiliated with GSA or the USWDS team |

## Intended use

- **For:** developers, designers and content reviewers checking pages built with USWDS 3, as a second opinion
  alongside the rule checks and a human review.
- **Output:** a list of possible problems. Each has the check, the model's evidence, what to do, and the USWDS guidance
  it rests on. The extension labels these findings "AI" and counts them under "To review", not as errors.
- **Not for:**
  - certifying a site as USWDS-compliant, or as accessible (use a full accessibility audit);
  - pages that don't use USWDS;
  - any decision without a person reviewing the finding.

## Inputs and outputs

**Input:** one component's outer HTML (with the sentence around it, for buttons and links), the page title and the
nearest heading above it. The component type comes from its USWDS class.

**Output:** a JSON object with one entry per check for that component:

```json
{
  "alert-wrong-severity": {"evidence": "The alert uses usa-alert--error, but the message says the application was submitted successfully.", "applies": true},
  "alert-for-static-content": {"evidence": "...", "applies": false}
}
```

The full prompt, schema and decoding settings are in [Inference](INFERENCE.md).

## Why a prompted small model

- **Accuracy:** with the component's guidance and worked examples, Qwen3.5 4B gets 45/46 and 30/32 on test. Without
  examples it got 39/46 and 23/32, so the examples mattered more than anything else we changed (including fine-tuning, below).
- **Privacy:** it runs on the same computer as the browser. Page markup never goes to a cloud service.
- **Cost and speed:** free to run, and about 2 seconds per component on an Apple M5 Pro laptop.
- **One configuration everywhere:** the API, the extension and the evaluation share one exported prompt file, so
  the scored setup is the shipped setup.

Gemini Nano is offered because it needs no install at all, but it raises more false alarms: it left 21 of 32 clean
components alone, against 30 of 32 for Qwen3.5 ([results](EVALUATION.md#results)). Its whole gap was on modals
and accordions, so in the extension Nano reviews only buttons, links, cards and alerts, where it got the same scores
as Qwen; modals and accordions need the reviewer server (D30, [analysis](NANO_GAP.md)).

## LoRA fine-tune

Trained to test whether fine-tuning beats retrieval for this task (the rubric's "Includes a LoRA if trained"; D21,
D25).

### Data

- **Examples:** the 123 judge-confirmed training examples (52 clean, 71 with a problem), with 12 held out for the
  validation loss, leaving 111 for training. Train shares no scenario with dev or test.
- **Labels:** the judge-confirmed problems. The planted problem plus any second problem the judge also found; 35 of
  the 71 flawed examples have one.
- **Evidence text:** written by the teacher (Gemma 4 31B) with the answer given, so it explains the label rather than
  deciding it.
- **Format:** chat turns with the reviewer's own system prompt (without worked examples) and answers in the per-check
  JSON format, so the trained model drops into the same pipeline. Files: `eval/generated/lora/{train,valid}.jsonl`,
  built by `uv run lora-data`.

### Training

| Setting | Value |
|---|---|
| Base | `mlx-community/Qwen3-4B-Instruct-2507-bf16` |
| Method | LoRA on all layers, rank 16, scale 20, dropout 0.05 |
| Optimizer | AdamW, learning rate 1e-4 |
| Batch | 1, with 4-step gradient accumulation (effective 4) |
| Steps | 333 iterations (about 3 passes; about 83 optimizer updates with accumulation) |
| Loss | On the answers only (`mask_prompt`) |
| Max length | 2,048 tokens (longest example 1,463), gradient checkpointing |
| Framework | Apple MLX (`mlx-lm` 0.32.2) on an M5 Pro laptop, about 10 minutes |
| Config | `eval/lora/config.yaml` |

Validation loss fell from 3.11 to 0.32 (0.65 after one pass, at iteration 111). The final adapter was merged into the base weights
(`mlx_lm fuse`) and served by LM Studio.

**Why Qwen3 and not Qwen3.5:** the shipped model couldn't be trained on this laptop. In training, `mlx-lm` runs
Qwen3.5's linear-attention layers as a token-by-token loop instead of its GPU kernel, and ran out of GPU memory even
with LoRA on 8 layers at batch 1. Qwen3 4B is the same size with standard attention. Its untrained copy is scored
with the same prompt, so the before-and-after comparison is like-for-like.

### Results (test, 78 examples)

| Qwen3 4B | Planted found | Clean left alone | Median |
|---|---|---|---|
| Untrained | 31/46 | 29/32 | 8.6 s |
| LoRA | 30/46 | 29/32 | 2.4 s |
| Untrained + 18 worked examples | 43/46 | 30/32 | 4.8 s |

- **Training made the model faster, not more accurate.** It learned the short answer style, about 3.6 times faster,
  but not better judgment. 30 vs. 31 is a tie at this size.
- **Worked examples beat fine-tuning** by 13 planted problems on the same model. That met the condition set in
  advance (D25) for deciding training wasn't worth it here, so the shipped reviewer uses examples, not the adapter.
- **It mixed up which check applied.** It caught none of the alerts with the wrong type (0/4) or the unclear modal
  buttons (0/4), and added more second findings. The likely cause is that its labels included the judge's second
  problems.
- **Not tried:** other ranks or learning rates, more data, training on the planted check only, or training with worked
  examples in the prompt. D25 lists these as the next run. The planted-only data is one option away:
  `uv run lora-data --labels planted` writes `eval/generated/lora-planted/`.

## Supporting models

| Role | Model | Settings |
|---|---|---|
| Teacher (writes eval and training examples) | Gemma 4 31B (`google/gemma-4-31b`) in LM Studio | Reasoning off, temperature 0.6, plain-text output |
| Judge (confirms examples, writes worked-example answers) | Qwen3.8 27B (`qwen/qwen3.8-27b`) in LM Studio | Reasoning on, temperature 0, JSON schema |

Neither is the model being scored, and both are larger than it. That keeps the system under test from writing or
grading its own tests.

## Limitations and risks

- **False alarms are possible.** On test, 2 of 32 clean components got a finding. The "unclear button text" check is
  the weakest: it combines two questions, and both models have flagged labels that do start with a verb ("Renew your
  permit"). Findings are worded as possible problems and need a person's review.
- **Generated test data.** The scores come from generated examples that a judge model confirmed. In the owner's
  blind spot-check, the owner agreed with the judge's labels on 44 of 53 scored examples (83%), and the model found
  every problem the owner saw ([Owner spot-check](EVALUATION.md#owner-spot-check)).
- **Clear-cut problems only.** Ambiguous examples were left out of scoring.
- **Coverage.** Six components and 12 checks out of the USWDS guidance. Other components get only the rule checks.
- **English only**, and checks written for U.S. government sites.
- **Nano changes.** Chrome decides which Gemini Nano a user gets and updates it on its own schedule. A different
  version may score differently.
- **Prompt injection.** The model reads page text, so a page could include text aimed at the model. The worst outcome
  is a wrong or missing finding. The answer schema allows only a true/false answer and an evidence string per check,
  and the extension shows the evidence as plain text, so nothing the model returns is executed.
