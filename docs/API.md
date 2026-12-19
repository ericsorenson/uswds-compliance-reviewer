# Reviewer API

The AI reviewer as a local HTTP service (D26). It wraps a model server (Ollama or LM Studio) with the same checks,
guidance, worked examples, answer schema and sampling settings that the evaluation scores. The extension uses it
when it's running. Anything else can call it too: a test suite, a CI job or another tool.

- **Base URL:** `http://127.0.0.1:8787`
- **Interactive reference:** `http://127.0.0.1:8787/docs`, generated from the request and response models, where
  you can try requests in the browser. The OpenAPI schema is at `/openapi.json`.
- **Code:** `eval/src/uswds_eval/reviewer_api.py`
- **Start it:** see [Deployment](DEPLOYMENT.md#2-start-the-reviewer-api).

## Endpoints

| Method | Path | Returns |
|---|---|---|
| `GET` | `/health` | Whether the service is up, and the model and settings in use |
| `GET` | `/checks` | Each component's checks, with the USWDS guidance each one cites |
| `POST` | `/review` | Findings for up to 40 components |

### `GET /health`

```sh
curl http://127.0.0.1:8787/health
```

```json
{"status": "ok", "model": "ollama:qwen3.5:4b", "examples": true, "temperature": 0.0, "votes": 1}
```

The extension calls this when the side panel opens, with a 1.5-second timeout, to decide whether to offer the
reviewer server.

### `GET /checks`

```sh
curl http://127.0.0.1:8787/checks
```

Returns an object keyed by component (`button`, `link`, `alert`, `card`, `accordion`, `modal`). Each value is a
list of checks:

```json
{
  "alert": [
    {
      "id": "alert-wrong-severity",
      "problem": "The alert type doesn't match the message, such as a success message in an error alert.",
      "guidance": [{"id": "alert/accessibility/2", "title": "Use the appropriate alert type"}]
    }
  ]
}
```

(Abridged: alerts have four checks.)

### `POST /review`

Reviews each component against its checks.

**Request body**

| Field | Type | Required | Notes |
|---|---|---|---|
| `components` | array, at most 40 | yes | Reviewed in order |
| `components[].component` | `"button"`, `"link"`, `"alert"`, `"card"`, `"accordion"` or `"modal"` | yes | Chooses the checks and examples |
| `components[].html` | string, at most 6,000 characters | yes | The component's outer HTML. For buttons and links, include the sentence around them |
| `components[].page_title` | string | no | The page's `<title>` |
| `components[].preceding_heading` | string | no | The nearest heading above the component |

**Example**

```sh
curl -X POST http://127.0.0.1:8787/review \
  -H 'content-type: application/json' \
  -d '{
    "components": [{
      "component": "alert",
      "html": "<div class=\"usa-alert usa-alert--error\"><div class=\"usa-alert__body\"><h4 class=\"usa-alert__heading\">Application received</h4><p class=\"usa-alert__text\">Your permit application was submitted successfully.</p></div></div>",
      "page_title": "Renew your fishing permit",
      "preceding_heading": "Application status"
    }]
  }'
```

**Response** (from a real run, Dec 18):

```json
{
  "findings": [
    {
      "index": 0,
      "component": "alert",
      "check": "alert-wrong-severity",
      "problem": "The alert type doesn't match the message, such as a success message in an error alert.",
      "evidence": "The alert uses `usa-alert--error`, but the message states 'Application received' and 'submitted successfully.' This indicates a successful action, which should use an `usa-alert--success` severity.",
      "guidance": [{"id": "alert/accessibility/2", "title": "Use the appropriate alert type"}],
      "url": "https://designsystem.digital.gov/components/alert/"
    },
    {
      "index": 0,
      "component": "alert",
      "check": "alert-type-not-in-text",
      "problem": "The alert's text doesn't start with a word naming its type (such as \"Error\", \"Warning\" or \"Announcement\"), so color and icon are the only signal of the alert type.",
      "evidence": "The heading 'Application received' and body text 'Your permit application was submitted successfully' do not start with a word naming the alert type (e.g., 'Error'). The user must rely on the red color to understand this is an error.",
      "guidance": [
        {"id": "alert/usability/1", "title": "Create short and clear alert titles"},
        {"id": "alert/accessibility/1", "title": "Start the alert’s text with a word describing the alert type"}
      ],
      "url": "https://designsystem.digital.gov/components/alert/"
    }
  ],
  "components": [
    {"index": 0, "component": "alert", "problems": ["alert-wrong-severity", "alert-type-not-in-text"], "error": null, "failed_votes": 0, "seconds": 4.03}
  ],
  "settings": {"model": "ollama:qwen3.5:4b", "examples": true, "temperature": 0.0, "votes": 1}
}
```

**Response fields**

| Field | Meaning |
|---|---|
| `findings[]` | One entry per problem found |
| `findings[].index` | Position of the component in the request |
| `findings[].check` | The check id ([list](INFERENCE.md#1-retrieve-the-checks-and-guidance)) |
| `findings[].problem` | What the check looks for |
| `findings[].evidence` | What the model saw in this markup |
| `findings[].guidance` | The USWDS guidance the check rests on (ids are `component/section/number` in `eval/guidance/guidance.json`) |
| `findings[].url` | The component's USWDS documentation page |
| `components[]` | One entry per requested component, including those with no problems |
| `components[].problems` | The check ids that apply (empty if none) |
| `components[].error` | Why the model gave no usable answer for this component (every vote failed), or `null` |
| `components[].failed_votes` | Votes whose answer failed; they count as reporting nothing, so a problem still needs more than half of `votes` |
| `components[].seconds` | Time spent on this component |
| `settings` | The model and settings that produced this response |

## Errors

| Status | When | Body |
|---|---|---|
| `422` | The request doesn't match the schema: an unknown component, more than 40 components, or markup over 6,000 characters | FastAPI's validation detail, for example `{"detail": [{"type": "literal_error", "loc": ["body", "components", 0, "component"], "msg": "Input should be 'button', 'link', 'alert', 'card', 'accordion' or 'modal'"}]}` |
| `502` | The model server gave no usable answer for any component (for example, Ollama isn't running) | `{"detail": "No answers from the model server (ollama:qwen3.5:4b): ..."}` |
| `200` with `components[].error` set | Some components failed and others succeeded | The failed components have no findings; the rest are normal |

## Security

- **Local only:** the service binds to `127.0.0.1`, so other computers can't reach it.
- **Browser origins:** CORS admits only Chrome extension origins (`chrome-extension://…`, any installed
  extension, not just this one), so ordinary web pages can't call it from a browser. Command-line tools such as `curl`
  aren't subject to CORS.
- **No authentication:** anything running on the same computer can call it. That's acceptable for a local
  developer tool. A shared deployment would need an API key or a proxy in front.
- **Markup isn't stored:** the service logs requests but not their content, and saves nothing.

## Server options

```
uv run reviewer-api [--model ollama:qwen3.5:4b] [--examples | --no-examples] [--temperature 0.0]
                    [--votes 1] [--port 8787] [--ollama http://localhost:11434] [--lmstudio http://localhost:1234]
```

| Option | Default | Meaning |
|---|---|---|
| `--model` | `ollama:qwen3.5:4b` | `ollama:<name>` or `lmstudio:<name>`. For example, `lmstudio:uswds-reviewer-qwen3-4b-lora` serves the LoRA |
| `--examples` / `--no-examples` | on | Put the worked examples in the prompt |
| `--temperature` | `0.0` | Sampling temperature. 0 is greedy decoding (D27) |
| `--votes` | `1` | Ask N times and keep the problems most votes report (each vote gets its own seed) |
| `--port` | `8787` | The extension expects 8787 |
