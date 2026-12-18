"""Prompted base-model baseline for `alert-wrong-severity` (D21 option 1; also answers O10).

Historical (D21, D23): produced baselines/alert-prompted-dev-*.json. Not part of the current pipeline
(docs/DEPLOYMENT.md); its model settings are frozen to match those results (`reviewer.Local` is the current client).

A small local model, with no fine-tuning, reads an alert's visible text and page context plus the USWDS
guidance on alert types, and names the type that fits best (and any others that would be reasonable). The
outcome is derived exactly as for the student's labels (`label.outcome`): the model "flags" an alert when the
site's type is neither its best fit nor one of its reasonable alternatives.

Scored against the student's dev labels: a flag on an alert labeled "wrong" is a hit, a flag on one labeled
"correct" is a false positive, and "acceptable" alerts count either way (EXPECTATIONS.md).

Models are served by Ollama (plain names) or LM Studio (prefix `lmstudio:`); both get the same prompt, JSON
schema, temperature 0 and seed 0.

Usage (from eval/; needs `ollama serve` and/or LM Studio's server):
    uv run alert-prompted                                   # all default models on the dev split
    uv run alert-prompted --models qwen3.5:4b
    uv run alert-prompted --models lmstudio:google/gemma-4-31b
Writes baselines/alert-prompted-dev-<model>.json and prints a summary table.
"""

import argparse
import json
import time
from collections import Counter

import httpx

from .alert_classifier import alert_text
from .alerts import ALERTS_JSON, TYPES
from .guidance import load_guidance
from .label import GUIDANCE_IDS, LABELS_JSON, load_labels, outcome
from .paths import BASELINES_DIR

DEFAULT_MODELS = ("qwen3.5:4b", "llama3.2:3b", "ministral-3:3b", "qwen2.5-coder:3b")
LMSTUDIO_PREFIX = "lmstudio:"

SYSTEM = """You are reviewing alert messages on a U.S. government website built with the U.S. Web Design System.
For the alert you are given, decide which USWDS alert type suits its message.

USWDS guidance on alert types:
{guidance}

Reply in JSON with:
- best_type: the one type that suits the message best.
- also_fits: any other types that would also be reasonable for this message (often none).
- reason: one short sentence."""


def system_prompt() -> str:
    return SYSTEM.format(guidance="\n\n".join(f"{g['title']}\n{g['text']}" for g in load_guidance(GUIDANCE_IDS)))


def user_prompt(alert: dict) -> str:
    kind = "site-wide alert banner" if alert["kind"] == "site-alert" else "alert"
    return (
        f"Page title: {alert['page_title'] or '(none)'}\n"
        f"Nearest heading above the {kind}: {alert['preceding_heading'] or '(none)'}\n\n"
        f"Text of the {kind}:\n{alert_text(alert)}"
    )


def schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "best_type": {"type": "string", "enum": list(TYPES)},
            "also_fits": {"type": "array", "items": {"type": "string", "enum": list(TYPES)}},
            "reason": {"type": "string"},
        },
        "required": ["best_type", "also_fits", "reason"],
    }


def _request(model: str, alert: dict) -> tuple[str, dict]:
    """(path, body) for the model's server. Same prompt, schema and decoding settings on both."""
    messages = [{"role": "system", "content": system_prompt()}, {"role": "user", "content": user_prompt(alert)}]
    if model.startswith(LMSTUDIO_PREFIX):
        return "/v1/chat/completions", {
            "model": model.removeprefix(LMSTUDIO_PREFIX),
            "messages": messages,
            "response_format": {"type": "json_schema", "json_schema": {"name": "alert_type", "schema": schema()}},
            "temperature": 0,
            "seed": 0,
            "max_tokens": 4096,  # room for models that reason before answering
            "stream": False,
        }
    return "/api/chat", {
        "model": model,
        "messages": messages,
        "format": schema(),
        "stream": False,
        "think": False,  # as in the feasibility run: thinking made Qwen3.5 run for minutes
        "options": {"temperature": 0, "seed": 0, "num_ctx": 8192, "num_predict": 512},
    }


def _content(model: str, body: dict) -> str:
    if model.startswith(LMSTUDIO_PREFIX):
        return body["choices"][0]["message"]["content"]
    return body["message"]["content"]


def ask(clients: dict[str, httpx.Client], model: str, alert: dict) -> tuple[dict | None, float, str | None]:
    client = clients["lmstudio" if model.startswith(LMSTUDIO_PREFIX) else "ollama"]
    path, body = _request(model, alert)
    start = time.perf_counter()
    try:
        response = client.post(path, json=body)
    except httpx.TimeoutException:
        return None, time.perf_counter() - start, "timeout"
    latency = time.perf_counter() - start
    if response.status_code != 200:
        return None, latency, f"HTTP {response.status_code}"
    try:
        answer = json.loads(_content(model, response.json()))
        if answer["best_type"] not in TYPES or any(t not in TYPES for t in answer["also_fits"]):
            raise ValueError("type outside the enum")
    except (json.JSONDecodeError, KeyError, TypeError, ValueError) as exc:
        return None, latency, f"invalid output: {exc}"
    return answer, latency, None


def run(clients: dict[str, httpx.Client], model: str, alerts: dict[str, dict], labels: dict[str, dict]) -> dict:
    rows = []
    for alert_id, label in sorted(labels.items()):
        alert = alerts[alert_id]
        answer, latency, error = ask(clients, model, alert)
        row = {
            "alert_id": alert_id,
            "styled_type": alert["type"],
            "human_best": label["best_type"],
            "human_also": label["also_fits"],
            "human_outcome": label["outcome"],
            "latency_s": round(latency, 2),
            "error": error,
        }
        if answer:
            also = sorted(set(answer["also_fits"]) - {answer["best_type"]})
            row |= {
                "model_best": answer["best_type"],
                "model_also": also,
                "model_outcome": outcome(alert["type"], answer["best_type"], also, False),
                "reason": answer["reason"],
            }
        rows.append(row)

    scorable = [r for r in rows if r["human_outcome"] in {"correct", "acceptable", "wrong"}]
    answered = [r for r in scorable if not r["error"]]
    wrong = [r for r in scorable if r["human_outcome"] == "wrong"]
    correct = [r for r in scorable if r["human_outcome"] == "correct"]
    latencies = sorted(r["latency_s"] for r in rows)
    return {
        "model": model,
        "summary": {
            "alerts": len(scorable),
            "valid_output": f"{len(answered)}/{len(scorable)}",
            "best_type_matches_student": f"{sum(r.get('model_best') == r['human_best'] for r in answered)}"
            f"/{len(answered)}",
            "wrong_caught": f"{sum(r.get('model_outcome') == 'wrong' for r in wrong)}/{len(wrong)}",
            "correct_flagged": f"{sum(r.get('model_outcome') == 'wrong' for r in correct)}/{len(correct)}",
            "median_latency_s": latencies[len(latencies) // 2] if latencies else None,
        },
        "rows": rows,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--models", default=",".join(DEFAULT_MODELS))
    parser.add_argument("--ollama", default="http://localhost:11434")
    parser.add_argument("--lmstudio", default="http://localhost:1234")
    args = parser.parse_args()

    alerts = {a["id"]: a for a in json.loads(ALERTS_JSON.read_text())["alerts"]}
    labels = {k: v for k, v in load_labels(LABELS_JSON)["labels"].items() if v["split"] == "dev"}
    print(f"Dev alerts: {len(labels)}, student outcomes {dict(Counter(v['outcome'] for v in labels.values()))}\n")
    BASELINES_DIR.mkdir(exist_ok=True)
    print("| Model | Valid output | Best type = student's | Wrong caught | Correct flagged | Median latency |")
    print("|---|---|---|---|---|---|")
    clients = {  # long timeout: the first call loads the model
        "ollama": httpx.Client(base_url=args.ollama, timeout=600),
        "lmstudio": httpx.Client(base_url=args.lmstudio, timeout=600),
    }
    for model in args.models.split(","):
        result = run(clients, model, alerts, labels) | {"system_prompt": system_prompt()}
        name = model.removeprefix(LMSTUDIO_PREFIX).replace(":", "_").replace("/", "_")
        (BASELINES_DIR / f"alert-prompted-dev-{name}.json").write_text(
            json.dumps(result, indent=2, ensure_ascii=False) + "\n"
        )
        s = result["summary"]
        print(
            f"| {model} | {s['valid_output']} | {s['best_type_matches_student']} | {s['wrong_caught']} "
            f"| {s['correct_flagged']} | {s['median_latency_s']} s |",
            flush=True,
        )
    for client in clients.values():
        client.close()


if __name__ == "__main__":
    main()
