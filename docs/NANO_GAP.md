# Where Gemini Nano falls behind Qwen3.5 4B

An analysis of the two AI reviewers on the same prompt (per-check answers, retrieved guidance, 18 worked examples).
Dec 18, from the committed results in `eval/baselines/` (`rag-{dev,test}-nano-per-check-examples.json` and
`rag-{dev,test}-ollama-qwen3.5-4b-per-check-examples.json`).

**Method note.** The test set is locked, so test results are used here only as counts by component and check. The
patterns in what the models wrote come from the dev split and the worked examples, so that any fix designed from
this report isn't tuned on test. Dev is small (24 examples) and has no clean accordions, which limits how far those
patterns can be checked.

## Summary

- **The whole gap is in two components.** On buttons, links, cards and alerts, Nano got the same scores as Qwen on test (30/31 found, 21/23 left alone), though not on exactly the same examples.
  On modals and accordions, Nano flagged every clean component and missed two planted problems.
- **The pattern:** Nano marks a problem as present when the case calls for judgment about context (is this
  interruption warranted? is this content critical?), and its own evidence often argues the opposite of its
  answer. Worked examples fixed this for the simpler components, but one clean example per component wasn't
  enough for modals and accordions.
- **The cheapest fix**, now done (D30), is to use Nano only for the four components where it's at parity, and to
  leave modals and accordions to the rules (or the server). The **most promising untested fix** is greedy sampling, which the
  extension can set but the eval couldn't.

## Where the gap is

Test set, per component group:

| Components | Reviewer | Planted problems found | Clean left alone | Median per component |
|---|---|---|---|---|
| Button, link, card, alert | Qwen3.5 4B | 30/31 | 21/23 | 1.8 s |
| | Gemini Nano | 30/31 | 21/23 | 2.6 s |
| Modal, accordion | Qwen3.5 4B | 15/15 | **9/9** | 2.3 s |
| | Gemini Nano | 13/15 | **0/9** | 2.7 s |

Of the 78 test components, both were right on 62, only Qwen on 13, only Nano on 2, and neither on 1.

What Nano got wrong on modals and accordions (test counts):

| Component | Clean flagged | Check that fired on clean components | Planted problems missed |
|---|---|---|---|
| Modal | 6 of 6 | `button-label-unclear` 4, `modal-misused` 3 | none |
| Accordion | 3 of 3 | `accordion-hides-critical-content` 2, `accordion-too-little-content` 1 | `accordion-hides-critical-content` 2 of 3 |

Nano also added more extra findings on planted modals (6, against Qwen's 2).

## Patterns

### 1. Judgment about context tips toward "yes"

Both modal checks and both accordion checks ask about *context*, not markup: whether interrupting the user is
warranted, whether content is critical enough that hiding it matters, whether there's enough content to collapse.
Button, link and card checks are closer to the surface (is it an `<a>` with an `href`? does the text say where it
goes?). Nano handles the surface checks as well as Qwen and over-flags the context checks.

The accordion results show the bias isn't simply "always yes": Nano both flagged clean accordions as hiding
critical content and missed 2 of 3 accordions that really did. It isn't separating the cases; it's guessing.

### 2. The evidence argues against the answer

D24 first noted that Nano's notes contradict its answers. The dev examples show the same thing. On a clean modal
that asks whether to save unsaved changes before leaving, Nano wrote:

> "This clearly indicates a confirmation step to prevent loss of work, aligning…"

and answered `applies: true` for `modal-misused`. That evidence describes the use USWDS recommends. Qwen, on the
same modal: "It is not a 'you are leaving this site' roadblock, as it offers options to proceed or discard…",
answered `false`.

### 3. Small factual slips on button text

On dev, Nano said "Learn more about our office" "does not lead with a verb" ("Learn" is a verb). The owner saw
the same slip on "Renew your permit" in the extension. In modals, Nano flags short standard labels such as "OK"
("doesn't explain what action it performs"). That accounts for 4 of the 6 clean modals it flagged.

### 4. Over-literal readings

On dev, Nano flagged a link to an application form as `link-for-action` ("navigates to a form… which is a direct
action"). The link goes to another page; it doesn't perform the action. It also missed a card group of report
records (date, amount, status), which the card guidance names as a table's job, calling them "collections of
related data".

### 5. Worked examples helped Nano a lot, but not for modals and accordions

| Nano, test | Clean left alone |
|---|---|
| Without worked examples | 6/32 |
| With worked examples | 21/32 |
| Without examples, 3-vote majority | 1/32 |

The examples took buttons, cards and links from mostly flagged to almost all clean. Modals stayed at 0 of 6
clean, and accordions got worse: 2 of 3 clean without examples, 0 of 3 with them. Each has three examples, only
one of them fully clean, and two of the three show a problem present, which may tilt Nano toward "yes". They are
also the longest prompts (about 2,400 tokens for modals, against 1,000 for buttons). For Qwen the same accordion
examples helped: they took `accordion-hides-critical-content` from 0 of 3 found to 3 of 3, with no clean
accordion flagged either way. Voting made things worse, which fits a steady bias rather
than random noise (D24).

### 6. The dev split couldn't show this

Dev has two clean modals and no clean accordions, so the accordion problem was invisible until test, and the modal one
showed up only as 1 of 2. Any fix needs a larger dev set for these two components before it's measured on test.

## Opportunities to close the gap

Ranked by evidence and cost. Only the first is done; none has been measured yet.

| # | Opportunity | Expected effect | Cost | Caveat |
|---|---|---|---|---|
| 1 | **Use Nano only where it's at parity.** *Done (D30).* With Nano selected, review buttons, links, cards and alerts; leave modals and accordions to the rules, with a note that the server reviews them | Nano's false alarms on these two components go away; their real problems go unreported in Nano mode | An hour in the extension | Chosen from test results, so the test score can't measure it fairly. Report it as a product decision, not a score |
| 2 | **Greedy sampling in the extension.** Set `topK: 1` and a near-zero `temperature` in `nano.ts`; Chrome accepts these from extensions but ignored them on the eval page | Unknown. Greedy beat sampling for Qwen (D27), but voting didn't help Nano, which points to bias over noise | Minutes to set; measuring it needs an eval that runs inside the extension (half a day) | The eval's Nano numbers were measured with Chrome's default sampling, so the comparison with greedy Qwen isn't fully even |
| 3 | **More clean worked examples for modals and accordions,** covering the legitimate uses: confirming a destructive action, a session timeout, optional FAQ content | Should teach where the line is, as examples did for the other components | Generate from the train split (`rag-examples`), a few hours with LM Studio | Longer prompts; check Nano's `inputQuota` first |
| 4 | **A second look at "yes" answers.** For each `applies: true`, ask Nano a short follow-up with only the check, the guidance and its own evidence: does this evidence show the problem? | Targets pattern 2 directly | Half a day; adds time only for flagged checks | Untested; the follow-up could share the same bias |
| 5 | **Split the button-text check** (already on the task list) into "doesn't lead with a verb" and "vague", and consider a deterministic verb check for the first | Fixes pattern 3 for buttons, and may help modal buttons | A day, with new generated examples | Needs new eval data for the two new checks |
| 6 | **A bigger dev set for modals and accordions** (`component-generate --split dev --component modal --component accordion`) | Lets 2–4 be tuned without touching test | A few hours with LM Studio | Prerequisite for measuring 2–4 honestly |

**Recommendation:** for the deadline, do 1, described as a product decision based on this analysis (done: D30). After the deadline, the order would be 6, then 2, then 3. That builds the dev set, tries
the free fix, then the data fix.

## Beyond Nano: cloud models with the user's own account or key

Another route to zero-install accuracy, on every component and in any browser (Firefox, if support returns, has no built-in model),
is a cloud model paid for by the user. Checked Dec 18; not planned before the deadline.

| Option | How it would work | Who pays | Allowed |
|---|---|---|---|
| **Sign in with ChatGPT** | OpenAI's sign-in for third-party apps (OpenID Connect with PKCE, no client secret). With the user's consent, requests count against their ChatGPT plan | The user's existing plan (Plus, Pro, and possibly Go; OpenAI's pages disagree) | Yes; the extension would need registering with OpenAI |
| **Bring your own Gemini key** | The user pastes a Gemini API key from Google AI Studio; the extension calls Gemini directly | The user, per use; free tier available | Yes |
| **Bring your own Claude key** | The same with an API key from the Claude Console | The user, per use; billed separately from any Claude.ai plan | Yes |
| **Sign in with Google** | Google sign-in, then Gemini calls with the user's token | The developer's Google Cloud project, as far as the docs say; per-user billing is undocumented | Needs Google's app review for the broader permissions (weeks) |
| **Our own Qwen on Bedrock** | Extension → API Gateway (API key, rate limits, spending cap) → a Lambda that builds the same prompts → Bedrock. AWS credentials stay in the Lambda's role. Qwen3.5 isn't on Bedrock's import list (Qwen3 is), so it would be Qwen3 4B imported (43/46, 30/32 locally with worked examples) or the managed Qwen3 32B (not measured) | The project's AWS account: imported models bill per running copy in 5-minute blocks, with a cold start after idling; managed models bill per request | Yes. Markup goes to our own account, not a vendor that may train on it. The API key in the extension can be extracted, so rate limits protect the bill. About 2–3 days with a new eval run |
| **Sign in with Claude.ai** | — | — | **No.** Anthropic doesn't allow third-party apps to use Free, Pro or Max plan logins; developers must use API keys |

What every cloud option costs:

- **Privacy:** page markup leaves the computer, which D26 chose to avoid, and which matters most for staging and
  signed-in pages. On Gemini's free tier, Google may use what's sent to improve its products, and human
  reviewers may read it, unless the key's project is billed. Check each provider's data terms before shipping.
- **A new site permission** for the provider's API, which shows an install warning.
- **A new eval run** with that model, on the same prompt and schema, before any accuracy claim.

If one is added, the local server and Nano should stay the defaults and the cloud model should be opt-in. Sign in
with ChatGPT is the friendliest of these (nothing to create or paste for people who already pay for ChatGPT);
bring-your-own-key is the simplest to build; our own Qwen on Bedrock keeps the data in our account and covers
all six components, but costs the most to run and needs a new eval.

Sources: [Sign in with ChatGPT quickstart](https://developers.openai.com/siwc/quickstart),
[Using your ChatGPT plan in other apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites),
[Gemini API billing](https://ai.google.dev/gemini-api/docs/billing),
[Gemini API terms](https://ai.google.dev/terms),
[Anthropic's ban on third-party use of Claude plan logins (The Register)](https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access),
[Bedrock Custom Model Import](https://docs.aws.amazon.com/bedrock/latest/userguide/model-customization-import-model.html),
[Qwen3 fully managed in Bedrock](https://aws.amazon.com/about-aws/whats-new/2025/09/qwen3-models-fully-managed-amazon-bedrock).

## Limits of this analysis

- **Small numbers:** the gap rests on 9 clean modals and accordions and 15 planted ones in test.
- **One Nano run:** Nano's sampling isn't seeded, and its dev results varied between runs (2–4 of 13 clean left
  alone over four runs, D24).
- **Judge labels:** all labels come from the judge model. The owner's spot-check agreed with 44 of 53, and the owner
  saw a problem on 2 of the clean accordions in that sample, so some of Nano's accordion flags may be defensible.
- **Model version:** Nano is `v3Nano` 2025.06.30.1229 (D24). A newer Chrome model could behave differently.
