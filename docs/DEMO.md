# Demo script

15 minutes: 5 talking, 5 demo, 5 questions. Spoken parts are in quotes; aim for about 130 words a minute. The
talk is about 740 words, about 5:40 spoken and 6:00 with pauses; running a little long is fine. Rehearse with a
timer so you know where you stand.

Numbers below are from the locked test set (78 examples). The owner's spot-check (Dec 18) left them standing: 44 of 53
labels agreed.

---

## Rehearsal (record it)

Do one full timed run-through with the same setup as the day, and record the screen: **Cmd-Shift-5**, then
**Record Entire Screen** (stop it from the menu bar). Keep the take unless something went badly wrong; it is the
fallback if the live demo fails. Note the time each demo step starts, so you can jump to it. If you'll present
remotely or on another computer, also copy the recording to a USB stick or cloud storage.

---

## Before you start (the day of)

- [ ] `scripts/try-local-server.sh` running (Ollama warm, reviewer API on 8787, test pages on 8080)
- [ ] Chrome: extension loaded from `extension/.output/chrome-mv3`, side panel pinned, **AI box ticked, model set to
      "Reviewer server (this computer)"**
- [ ] Tabs open, in order:
  1. `http://127.0.0.1:8080/test-pages/index.html` (rule checks)
  2. `http://127.0.0.1:8080/test-pages/ai-components.html` (AI review)
  3. `http://127.0.0.1:8787/docs` (the API's interactive reference)
- [ ] axe DevTools (or another axe checker) installed, for the comparison in step 3
- [ ] One warm-up check on each page, so the model is loaded and the first check isn't slow. Then click **Clear
      highlights** and reload both pages.
- [ ] Other tabs, notifications and bookmarks bar hidden. Zoom 125% so the room can read the panel.
- [ ] The rehearsal recording open in a player, paused at the start of the demo
- [ ] Slides open: `cd slides && npm install && npm start` (reveal.js, works offline once installed). Press **S**
      for the speaker view with notes and a timer, **F** for full screen.

---

## Part 1: Talk (about 6:00)

### The problem (about 1:45)

"Nobody visits a government website for fun. People come because they have to: disaster help after a flood, a
permit they need for work, benefits for their family. They're often stressed and short on time. Sooner or later,
that will be you, or someone you care about.

Federal sites are built with the U.S. Web Design System, which has guidance for each component. But the system is
slipping. Of 122 sites on USWDS's own showcase, 35 show little sign of it today, and more than half of the rest
still use classes removed years ago. Teams are busy, and many fixes are easy, if someone points them out.

Checkers like axe catch a missing label, but they don't know USWDS guidance. They can't tell that a success message
is styled as a red error alert, so someone thinks their application failed, or that an accordion hides the
deadline everyone needs.

Think of cars. They don't all look the same, but they share a shape: a steering wheel, pedals, the same lights in
the same places. That's why you can drive a rental car. And if someone put flashing blue lights on their car because
they liked the look, people would panic. USWDS components work the same way. They're not decoration; they carry
meaning. A success message in a red error alert is a flashing blue light. That's the gap this project fills."

### What I built (about 0:45)

"It's a Chrome extension, for anyone who publishes pages, not just designers. One button checks the page in two steps. First, 14 USWDS rules and 4
accessibility rules find problems the markup proves: a typo in a class name, a class removed in an older version, an
accordion button that isn't a button. Those are instant and deterministic. Second, an AI review reads each button, link,
alert, card, accordion and modal next to the USWDS guidance for it, and answers judgment questions. Both kinds of
finding land in one list, and clicking one outlines the element on the page."

### How the AI review works (about 0:55)

"The model is small on purpose: Qwen 3.5, 4 billion parameters, running locally in Ollama, so page code never
leaves the computer. It gets three things. The checks for that component type, each with the USWDS guidance it
comes from. That's the retrieval step. Then worked examples, 18 in all: each component type gets one clean example and
one per check, so it sees the answer format and how cautious to be. And a JSON schema that forces one answer per check: a sentence of evidence, then yes
or no. A local FastAPI service wraps all of this as an endpoint, which the extension calls. Gemini Nano, built into
Chrome, can run the same prompt with nothing installed."

### How I know it works (about 1:25)

"Real pages almost never contain the mistakes worth testing, so I generated the test set. A 31-billion-parameter
teacher model wrote each component with one known problem, or none. A separate judge model, which doesn't know the
planted problem, had to find exactly it, or the example was thrown out. The test set was split by scenario and
locked.

On 78 test components, the shipped setup found 45 of 46 planted problems and left 30 of 32 clean components alone,
at about 2 seconds each.

I also fine-tuned a LoRA on the training split, on Qwen 3 4B with MLX. It was faster, but not more accurate: 30 of 46,
about the same as the untrained model. The same base model with worked examples in the prompt found 43. So for this
task, examples in the prompt beat fine-tuning, with no training to maintain.

For sampling, I compared greedy decoding, temperature 0.7, and five-vote majority. Greedy with the schema was best:
the task has one right answer per check, so randomness only added mistakes, and voting took five times as long."

### Limits, next steps and the goal (about 0:50)

"I checked the judge's labels by hand, blind: I agreed with 44 of 53, and in that sample the model found every problem I saw.
The hardest part wasn't the model, it was deciding what's right. That's why AI findings are suggestions for a
person to review, and the rules handle what's certain. Gemini Nano was unreliable on modals and accordions, so in
Nano mode it reviews only the other four. Next steps would be testing on real pages and splitting the
button-text check in two.

The goal is simple: the person applying for help after a flood should see a success message when they've
succeeded. Let me show you."

---

## Part 2: Demo (5:00)

### 1. Rule checks (0:00–1:15), tab 1: `index.html`

1. Click the toolbar icon. "The panel opens beside the page."
2. Click **Check this page**. "The rules run instantly; the AI review starts after them."
3. Point at the counts: "Errors, warnings, and things to review."
4. Click a finding in an error group. "Clicking a finding outlines its element on the page and scrolls to it."
5. If a finding says its element is hidden (for example inside a closed accordion), point that out: "It tells me
   when it can't show something."

### 2. AI review (1:15–3:15), tab 2: `ai-components.html`

1. Click **Check this page**. While it runs: "This page has twelve components: three clean ones and nine with a planted problem.
   The labels saying 'Expected' are mine, so you can see the answers. The model doesn't see them." *(The labels are
   outside the components the model reads.)*
2. When it finishes, open the **Alert type doesn't fit the message** group. Read the evidence aloud: "'Payment
   received', in a red error alert. The model explains what it saw, and the fix links to the USWDS guidance."
3. Click the finding: the alert is outlined.
4. Open **Card used where something else fits better**: "Rows of permit data in cards. The guidance says a table."
5. Open **Accordion hides content everyone needs**: "Eligibility rules inside a closed accordion."
6. Point at the AI status line: "It says how many components it reviewed and how long it took."

What you'll likely see, from a rehearsal run through the API (Dec 18):

| Component | Expected | Model said |
|---|---|---|
| "Renew your permit" button, clean | nothing | nothing |
| "About our office" (a link styled as a button) | button used for navigation | **unclear button text** (a miss) |
| "Permit renewal" button | unclear button text | unclear button text |
| Fee schedule link, clean | nothing | nothing |
| "click here" link | vague link text | vague link text |
| "Delete this draft application" link | link used for an action | link used for an action |
| "Success: application submitted" alert, clean | nothing | nothing |
| "Payment received" error alert | alert type doesn't fit | alert type doesn't fit, **plus** type shown only by color |
| "About fishing permits" alert | alert for static content | alert for static content, **plus** type shown only by color |
| Permit cards | card misused | card misused (all three) |
| Eligibility accordion | hides critical content | hides critical content, **plus** too little content |
| "You are leaving this website" modal | modal misused | modal misused; its "Continue"/"Go back" buttons also flagged |

If the "About our office" miss shows up, say so: "Here it called this unclear text instead of a link styled as a
button. That's the kind of mistake the test set measures." Being upfront about a miss is better than having it
spotted.

### 3. What a standard checker sees (3:15–4:00)

Run axe DevTools on the same page. "axe reports a color-contrast issue on three elements, and none of the nine
usage problems. That's not a flaw in axe; it doesn't know USWDS. It's the gap."

### 4. The API and the other engine (4:00–5:00), tab 3: `/docs`

1. "The reviewer is also an API." Expand **POST /review**, click **Try it out**, paste the alert from the docs
   ([API reference](API.md#post-review)), and click **Execute**. Point at the findings, evidence and guidance in the
   response.
2. *(cut if short:)* Back in the panel, switch the model to **Gemini Nano**: "Same prompt, built into Chrome, nothing
   installed. It reviews buttons, links, cards and alerts, where it matched the server; it was unreliable on
   modals and accordions, so those need the server."

---

## Part 3: Questions (5:00)

Short answers. Point to the doc for detail.

- **Where do the showcase numbers come from?** A polite crawl of the 146 sites on USWDS's showcase: 122 were
  reachable and 87 had 5 or more `usa-` elements; 51 of 85 still use classes removed in USWDS 2.0 or 3.0, on 2,680
  elements. "Little sign" is careful on purpose: a site might load USWDS in a way the crawler missed.
  (`eval/realworld/survey.md`, `class-audit.md`)
- **Why not just use a big model like Claude or GPT?** Page code would leave the computer, and every check would
  cost money and need a network. A 4B model locally found 45 of 46. (MODEL.md)
- **Isn't a test set written by a model circular?** The teacher wrote it, a different model judged it without knowing
  the answer, and failed examples were dropped. I answered 60 by hand, blind; on the 53 that were scored I agreed with 44 of the labels; most disagreements were planted problems I
  found arguable.
  (EVALUATION.md)
- **Why did the LoRA not help?** 111 training examples is small, and its labels included second problems the judge
  found, which likely taught it to mix checks up (D25). Worked examples give the same signal without training.
  Training on the planted problem only is one option away (`lora-data --labels planted`).
- **Why is Qwen3.5 the shipped model but the LoRA used Qwen 3?** Qwen3.5 4B ran out of memory during training on this
  machine, so the LoRA comparison used Qwen 3 4B, untrained and trained, on the same prompt.
- **What does "retrieval" mean here?** Lookup by component type: an alert gets the alert checks and the guidance they
  cite. With six component types, no vector search is needed. (INFERENCE.md)
- **How fast is it?** About 2 seconds per component; the extension reviews up to 10 of each type and 40 per page, and says if
  it skipped any.
- **Does page content leave the computer?** No. The API listens on 127.0.0.1 only, and Nano runs in Chrome. The
  extension can only read a page after you click its icon on it. (ARCHITECTURE.md)
- **What about false alarms?** 2 of 32 clean components were flagged in the test set. Button text is the weak spot,
  which is why splitting that check is next.
- **Why not let people sign in to ChatGPT, Claude or Google instead?** It's on the list for later, as an opt-in.
  Sign in with ChatGPT can bill a user's existing plan; a Gemini or Claude API key works too. Anthropic doesn't
  allow third-party apps to use Claude.ai logins, and Google sign-in would bill my project. Every cloud option
  sends page markup off the computer, so local stays the default ([cloud options](NANO_GAP.md#beyond-nano-cloud-models-with-the-users-own-account-or-key)).
- **Why Gemini Nano at all, if it's worse?** It needs nothing installed, so anyone with recent Chrome can use it. It's
  only worse on modals and accordions; on the other four components it got the same scores as the server, so that's all it
  reviews (D30). The server is the default when it's running.
- **Why no comparison with a frontier model like Claude?** At 45 of 46 found and 30 of 32 clean left alone, a
  frontier model could only tie or win by a couple of examples. The open question was whether the remaining errors
  are label mistakes, and I checked the labels by hand instead (D31).
- **Why not more data or a bigger LoRA?** Time. The comparison answered the question that mattered: whether
  fine-tuning beat prompting for this task. It didn't.
- **What would you do with another month?** Test on real government pages with hand labels, split the button-text
  check, and try the LoRA on planted-only labels.

---

## If something breaks

| Problem | Do this |
|---|---|
| The AI review says the server isn't responding | Check the terminal running `try-local-server.sh`; switch the model to Gemini Nano and carry on |
| The first check is slow | The model wasn't warm. Talk through the rule findings while it loads |
| The panel says it can't read the page | Click the toolbar icon on that tab again (the permission ends when the page reloads) |
| Nothing works | Play the rehearsal recording from the matching step and talk over it |

After the presentation: stop `try-local-server.sh` (Ctrl-C) so nothing keeps listening.
