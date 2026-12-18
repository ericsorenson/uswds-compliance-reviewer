# Deployment and run steps

How to run the reviewer on your own computer, and how to reproduce the evaluation and training. Everything runs
locally; no cloud account is needed. D26 explains why the model isn't hosted in the cloud, and
[cloud models with the user's own account or key](NANO_GAP.md#beyond-nano-cloud-models-with-the-users-own-account-or-key)
compares the options for adding one later (ChatGPT sign-in, a Gemini or Claude API key).

**Developed on:** macOS on an Apple M5 Pro laptop, with Chrome 159, Firefox 140 or later, Node 26, Python 3.13 with
[uv](https://docs.astral.sh/uv/), [Ollama](https://ollama.com/) 0.19 or later. LM Studio is needed only to reproduce
the evaluation or serve the LoRA.

## Quick start

From the repository root:

```sh
scripts/try-local-server.sh            # Chrome
scripts/try-local-server.sh --firefox  # Firefox
```

The script starts Ollama, downloading and loading `qwen3.5:4b` the first time. Then it starts the reviewer API,
builds the extension and serves the test pages. It prints the remaining steps: load the extension, open
`http://127.0.0.1:8080/test-pages/ai-components.html`, click the toolbar icon, then click **Check this page**.
Anything that was already running is reused. Ctrl-C stops only what the script started. The steps below do the
same by hand.

## 1. Model server: Ollama

```sh
brew install ollama          # or the installer from ollama.com
ollama serve                 # leave running (the macOS app starts it for you)
ollama pull qwen3.5:4b       # 4.0 GB, once
```

`qwen3.5:4b` is Qwen3.5 with 4.5 billion parameters, quantized by Ollama (`nvfp4`). The reviewer turns its
thinking mode off and decodes greedily ([Inference](INFERENCE.md#4-generate)).

## 2. Start the reviewer API

```sh
cd eval
uv sync                      # once: installs the Python dependencies
uv run reviewer-api          # http://127.0.0.1:8787, docs at /docs
curl http://127.0.0.1:8787/health
```

Options such as `--model`, `--temperature` and `--votes` are listed in the [API reference](API.md#server-options).
To serve the LoRA instead, load `uswds-reviewer-qwen3-4b-lora` in LM Studio and run
`uv run reviewer-api --model lmstudio:uswds-reviewer-qwen3-4b-lora`.

## 3. Build and load the extension

```sh
cd extension
npm install                  # once
npm run build:all            # writes .output/chrome-mv3 and .output/firefox-mv3
```

- **Chrome:** open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, and choose
  `extension/.output/chrome-mv3`.
- **Firefox (140 or later):** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and
  choose `extension/.output/firefox-mv3/manifest.json`. Firefox removes it when it quits.

After a rebuild, click the extension's reload icon (Chrome) or **Reload** (Firefox).

## 4. Use it

1. Open a page that uses USWDS. To start with, serve the test pages with `npm run test-page` from `extension/` and
   open `http://127.0.0.1:8080/test-pages/`.
2. Click the toolbar icon. The side panel opens; this click is also what lets the extension read the page.
3. Leave **Also review how components are used, with AI** ticked, and choose the model if both are available:
   - **Reviewer server (this computer):** the API from step 2. Default when it's running; works in Chrome and
     Firefox.
   - **Gemini Nano (built into Chrome):** Chrome only. It needs 22 GB of free disk space, and either a GPU with
     more than 4 GB of memory or 16 GB of RAM. The first review downloads the model. Reviews buttons, links, cards
     and alerts; modals and accordions need the reviewer server (D30).
4. Click **Check this page**. Rule findings appear at once and AI findings follow. Click a finding to outline its
   element on the page.

## Troubleshooting

| Symptom | Fix |
|---|---|
| No AI review box in Firefox | The reviewer API isn't running, or isn't on port 8787. Check `curl http://127.0.0.1:8787/health`, then reopen the panel |
| "The reviewer server isn't responding" | The API stopped. Restart `uv run reviewer-api` |
| API returns 502 | Ollama isn't running or the model isn't pulled: `ollama serve`, `ollama pull qwen3.5:4b` |
| "The extension can read a page only after you click its icon" | You switched tabs or the page navigated. Click the toolbar icon on this tab |
| Nano option missing in Chrome | The computer doesn't meet Chrome's requirements, or the model is still downloading |

## Tests

```sh
cd extension
npm run check                # typecheck, Biome lint, 86 unit tests (Vitest)
npm run test:e2e             # builds, then 20 Playwright tests in Chromium and Firefox

cd ../eval
uv run ruff check . && uv run ruff format --check .
```

## Reproducing the evaluation

The evaluation sets, worked examples, training data and every scored result are committed under `eval/generated/`,
`eval/guidance/` and `eval/baselines/`, so these steps are needed only to regenerate them. Generation and judging
use [LM Studio](https://lmstudio.ai/)'s local server (port 1234) with `google/gemma-4-31b` (the teacher) and
`qwen/qwen3.8-27b` (the judge) available. LM Studio loads one model at a time, so generation runs the teacher
for every example first, then the judge.

```sh
cd eval

# 1. Generate and judge the examples. Saves after each one; a rerun resumes.
uv run component-generate --split train
uv run component-generate --split dev
uv run component-generate --split test

# 2. Build the worked examples from the train split (the judge writes and checks the answers)
uv run rag-examples
uv run rag-export            # writes guidance/rag-prompts.json
(cd ../extension && npm run generate:guidance)   # copies it into the extension

# 3. Score systems. Writes baselines/rag-<split>-<system>-<options>.json
uv run rag-eval --split test --systems ollama:qwen3.5:4b --examples
uv run rag-eval --split test --systems nano --examples          # starts Chrome with its own profile
uv run rag-eval --split test --systems ollama:qwen3.5:4b --examples --temperature 0.7 --votes 5

# 4. Spot-check the judge (opens a labeling page), then score its agreement with you
uv run spot-check --split test
uv run spot-check --split test --score
```

The Nano runs start your installed Chrome with a separate profile (`eval/.chrome-nano`) and drive it over the
DevTools protocol on port 9333. Run `uv run rag-eval --probe` first to download Chrome's model into that profile.

## Reproducing the LoRA

The training data is committed (`eval/generated/lora/{train,valid}.jsonl`). Training needs an Apple-silicon Mac;
it took about 10 minutes on the M5 Pro.

```sh
cd eval
uv run lora-data                                              # rebuild the training data (optional; needs LM Studio)
uv run --group train python -m mlx_lm lora --config lora/config.yaml
uv run --group train python -m mlx_lm fuse \
  --model mlx-community/Qwen3-4B-Instruct-2507-bf16 \
  --adapter-path lora/adapters \
  --save-path ~/.lmstudio/models/local/uswds-reviewer-qwen3-4b-lora
uv run rag-eval --split test --systems lmstudio:uswds-reviewer-qwen3-4b-lora
```

The settings are in `eval/lora/config.yaml` and explained in the [model card](MODEL.md#lora-fine-tune).
