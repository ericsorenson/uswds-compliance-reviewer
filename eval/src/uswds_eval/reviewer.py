"""The reviewer itself (D24, D26), shared by the eval (rag-eval), the API (reviewer-api), the example generators
and the extension's prompt export (rag-export): each component's checks and their USWDS guidance (the retrieval
step), the prompts and answer schemas, the worked examples, the model client, and how answers are parsed and voted
on. The scripts around it generate data and score it; this module is what they all ask the same way.
"""

import json
import re
from collections import Counter

import httpx

from .guidance import load_guidance
from .paths import EVAL_DIR
from .taxonomy import issues

CHECKS_JSON = EVAL_DIR / "guidance" / "checks.json"
PROMPTS_JSON = EVAL_DIR / "guidance" / "rag-prompts.json"
EXAMPLES_JSON = EVAL_DIR / "guidance" / "rag-examples.json"


def checks_by_component() -> dict[str, list[dict]]:
    """Each component's checks: judgment issues from the taxonomy (D17), with their description and guidance
    citations, plus the generator's ways of planting them."""
    taxonomy = issues()
    out = {}
    for component, entries in json.loads(CHECKS_JSON.read_text())["components"].items():
        out[component] = [
            {
                "id": e["issue"],
                "problem": taxonomy[e["issue"]].description,
                "guidance": list(taxonomy[e["issue"]].guidance),
                "plants": e["plants"],
            }
            for e in entries
        ]
    return out


def _guidance_lines(check: dict) -> str:
    return " ".join(f"{g['title']}: {g['text']}".strip() for g in load_guidance(check["guidance"]))


def checks_body(component: str, checks: list[dict]) -> str:
    """What every reviewer prompt starts with: the component's checks, each with the USWDS guidance it rests on (the
    retrieval step of the RAG reviewer is this lookup by component). The prompts differ only in how to answer."""
    listed = "\n".join(f"- {c['id']}: {c['problem']}\n  USWDS guidance: {_guidance_lines(c)}" for c in checks)
    return f"""You review USWDS {component} components on U.S. government websites against the U.S. Web Design
System guidance. Judge only against the guidance below, and only report a problem the markup clearly shows.

Problems to check for:
{listed}

"""


def checks_prompt(component: str, checks: list[dict]) -> str:
    """The judge's instructions: the checks, answered as a list of problem ids. (Also rag-eval's `list` variant.)"""
    return (
        checks_body(component, checks)
        + f"Answer with the ids of the problems this {component} has (an empty list if none) and one short sentence"
        " of reason."
    )


def review_prompt(item: dict) -> str:
    return f"""Page title: {item["page_title"]}
Nearest heading above the component: {item["preceding_heading"]}

```html
{item["html"]}
```"""


def answer_schema(checks: list[dict]) -> dict:
    return {
        "type": "object",
        "properties": {
            "problems": {"type": "array", "items": {"type": "string", "enum": [c["id"] for c in checks]}},
            "reason": {"type": "string"},
        },
        "required": ["problems", "reason"],
    }


REVIEWER_ENDING = (
    "Go through the problems one at a time. For each, say what in this {component}'s markup is relevant, then answer"
    " applies: true only if the markup clearly shows that problem, otherwise false. Most components have no problem."
)


def reviewer_prompt(component: str, checks: list[dict]) -> str:
    """The deployed reviewer's instructions (D24): the judge's instructions with a per-check answer, which in dev
    trials cut small models' false alarms on clean components (O10)."""
    return checks_body(component, checks) + REVIEWER_ENDING.format(component=component)


def reviewer_schema(checks: list[dict]) -> dict:
    one = {
        "type": "object",
        "properties": {"evidence": {"type": "string"}, "applies": {"type": "boolean"}},
        "required": ["evidence", "applies"],
    }
    ids = [c["id"] for c in checks]
    return {"type": "object", "properties": dict.fromkeys(ids, one), "required": ids}


def reviewer_problems(answer: dict) -> list[str]:
    """Problem ids from either answer shape: the judge's list or the reviewer's per-check object."""
    if isinstance(answer.get("problems"), list):
        return answer["problems"]
    return [k for k, v in answer.items() if isinstance(v, dict) and v.get("applies") is True]


def parse_answer(raw: str, checks: list[dict]) -> dict:
    """The model's JSON answer. Without a schema the model may wrap it in a code fence or leave out checks; an
    answer that isn't a JSON object, or is missing a check, is invalid (counted in the valid-output rate)."""
    text = raw.strip()
    fenced = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    answer = json.loads(fenced.group(1) if fenced else text)
    if not isinstance(answer, dict):
        raise ValueError("answer is not a JSON object")
    if "problems" not in answer:
        missing = [c["id"] for c in checks if not isinstance(answer.get(c["id"]), dict)]
        if missing:
            raise ValueError(f"answer is missing checks: {missing}")
    return answer


def majority(answers: list[dict], checks: list[dict], votes: int) -> list[str]:
    """The problems more than half of `votes` answers report, in check order (self-consistency voting). A failed
    vote counts as reporting nothing, so failures make a finding harder to reach, never easier."""
    allowed = {c["id"] for c in checks}
    counts = Counter(p for a in answers for p in set(reviewer_problems(a)) & allowed)
    return [c["id"] for c in checks if counts[c["id"]] > votes / 2]


def expected_problems(item: dict, include_judge_extras: bool = False) -> list[str]:
    """The answer an example is scored against: its planted problem, or none for a clean example. With
    `include_judge_extras`, also any second problem the judge found (what the first LoRA run trained on, D25)."""
    planted = [item["check"]] if item["check"] else []
    if not include_judge_extras or not item.get("judge"):
        return planted
    return planted + sorted(set(item["judge"]["problems"]) - set(planted))


def load_examples() -> dict[str, list[dict]]:
    """{component: [{user, assistant}, ...]}, or {} if the examples haven't been built."""
    if not EXAMPLES_JSON.exists():
        return {}
    data = json.loads(EXAMPLES_JSON.read_text())
    return {c: [{"user": e["user"], "assistant": e["assistant"]} for e in ex] for c, ex in data["components"].items()}


class Local:
    """A local model with the same prompt and schema: Ollama (`ollama:`) or LM Studio (`lmstudio:`)."""

    def __init__(self, name: str, ollama: str, lmstudio: str, temperature: float = 0.0, constrained: bool = True):
        self.name = name
        self.temperature = temperature
        self.constrained = constrained  # JSON-schema-constrained decoding; off measures the valid-output rate
        self.sampling = f"temperature {temperature}" + ("" if constrained else ", no schema")
        self.lmstudio = name.startswith("lmstudio:")
        self.model = name.split(":", 1)[1]
        self.client = httpx.Client(base_url=lmstudio if self.lmstudio else ollama, timeout=900)

    def __enter__(self):
        return self

    def ask(self, system: str, user: str, schema: dict, examples: list[dict] = (), seed: int = 0) -> str:
        turns = [
            t
            for e in examples
            for t in ({"role": "user", "content": e["user"]}, {"role": "assistant", "content": e["assistant"]})
        ]
        messages = [{"role": "system", "content": system}, *turns, {"role": "user", "content": user}]
        if self.lmstudio:
            body = {
                "model": self.model,
                "messages": messages,
                "temperature": self.temperature,
                "seed": seed,
                "max_tokens": 6000,
                "stream": False,
            }
            if self.constrained:
                body["response_format"] = {"type": "json_schema", "json_schema": {"name": "answer", "schema": schema}}
            response = self.client.post("/v1/chat/completions", json=body)
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"]
        body = {
            "model": self.model,
            "messages": messages,
            "stream": False,
            "think": False,
            "options": {"temperature": self.temperature, "seed": seed, "num_ctx": 8192, "num_predict": 1500},
        }
        if self.constrained:
            body["format"] = schema
        response = self.client.post("/api/chat", json=body)
        response.raise_for_status()
        return response.json()["message"]["content"]

    def __exit__(self, *exc) -> None:
        self.client.close()


REVIEW_TEMPLATE = review_prompt(
    {"page_title": "{page_title}", "preceding_heading": "{preceding_heading}", "html": "{html}"}
)


def export_prompts() -> None:
    """Writes the reviewer's exact prompts and schemas per component for the extension (copied in by its
    `npm run generate:guidance`), so the extension asks Gemini Nano exactly what the eval measured."""

    examples = load_examples()
    out = {}
    for component, checks in checks_by_component().items():
        out[component] = {
            "system": reviewer_prompt(component, checks),
            "schema": reviewer_schema(checks),
            "examples": examples.get(component, []),
            "checks": [
                {
                    "id": c["id"],
                    "problem": c["problem"],
                    "guidance": [{"id": g["id"], "title": g["title"]} for g in load_guidance(c["guidance"])],
                }
                for c in checks
            ],
        }
    payload = {
        "description": "Generated by `uv run rag-export` from eval/guidance/checks.json and taxonomy.json (D24). "
        "Fill review_template's {page_title}, {preceding_heading} and {html}.",
        "review_template": REVIEW_TEMPLATE,
        "components": out,
    }
    PROMPTS_JSON.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
    print(f"Wrote {PROMPTS_JSON}")
