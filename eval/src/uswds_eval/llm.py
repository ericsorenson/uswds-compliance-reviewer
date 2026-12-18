"""LLM systems under test. All of them get the same prompt and must return the same JSON shape.

Historical (D8): part of the feasibility harness (`uv run feasibility`), whose results in feasibility/results/ the
decision log cites. Not part of the current pipeline (docs/DEPLOYMENT.md). The current reviewer's
model client is `reviewer.Local`; this one's settings are frozen to match the committed results.
"""

import json
import time
from typing import Any

import anthropic
import httpx

from .cases import Case
from .systems import Result
from .taxonomy import OTHER, issues

SYSTEM_PROMPT_TEMPLATE = """You review HTML that uses the U.S. Web Design System (USWDS 3).
Report problems in how USWDS components are built or used. That includes broken component
structure, invalid or misspelled classes, accessibility problems, and misuse that needs judgment
about the content (for example a component that doesn't fit what the content is for).

Classify each problem with exactly one of these issue ids:
{issue_list}
- {other}: a real problem that fits none of the ids above.

Rules:
- Report only problems that are present in the markup. Do not speculate about code you can't see.
- Report each problem once.
- If the markup has no problems, return an empty findings list."""


def system_prompt() -> str:
    issue_list = "\n".join(f"- {i.id}: {i.description}" for i in issues().values())
    return SYSTEM_PROMPT_TEMPLATE.format(issue_list=issue_list, other=OTHER)


def user_prompt(case: Case) -> str:
    return f"Review this HTML snippet:\n\n```html\n{case.html}```"


def findings_schema() -> dict[str, Any]:
    return {
        "type": "object",
        "properties": {
            "findings": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "issue": {"type": "string", "enum": [*issues(), OTHER]},
                        "element": {
                            "type": "string",
                            "description": "The element with the problem, as a short CSS selector or HTML excerpt.",
                        },
                        "explanation": {"type": "string"},
                    },
                    "required": ["issue", "element", "explanation"],
                    "additionalProperties": False,
                },
            }
        },
        "required": ["findings"],
        "additionalProperties": False,
    }


def _parse_findings(text: str) -> tuple[set[str], Any, str | None]:
    """Returns (detected issue ids, parsed output, error). Unknown ids count as `other`."""
    try:
        data = json.loads(text)
        findings = data["findings"]
        known = set(issues())
        detected = {f["issue"] if f["issue"] in known else OTHER for f in findings}
    except (json.JSONDecodeError, KeyError, TypeError) as exc:
        return set(), text, f"invalid output: {exc}"
    return detected, data, None


class OllamaSystem:
    """A local model served by Ollama, with output constrained to the findings JSON schema."""

    def __init__(self, model: str, host: str = "http://localhost:11434") -> None:
        self.model = model
        self.name = f"ollama:{model}"
        self._client = httpx.Client(base_url=host, timeout=120)

    def run(self, case: Case) -> Result:
        start = time.perf_counter()
        try:
            response = self._post(case)
        except httpx.TimeoutException:
            return Result(case.id, set(), None, time.perf_counter() - start, error="timeout")
        latency = time.perf_counter() - start
        if response.status_code != 200:
            return Result(case.id, set(), response.text, latency, error=f"HTTP {response.status_code}")
        text = response.json()["message"]["content"]
        detected, raw, error = _parse_findings(text)
        return Result(case.id, detected, raw, latency, error=error)

    def _post(self, case: Case) -> httpx.Response:
        return self._client.post(
            "/api/chat",
            json={
                "model": self.model,
                "messages": [
                    {"role": "system", "content": system_prompt()},
                    {"role": "user", "content": user_prompt(case)},
                ],
                "format": findings_schema(),
                "stream": False,
                # Thinking off: Qwen3.5 thinks by default and, with it on, ran past 5 minutes on one
                # snippet. Ignored by models without a thinking mode.
                "think": False,
                # Greedy decoding with a fixed seed (the sampling comparison comes later). num_predict caps
                # runaway output: one Qwen3.5 response repeated until it hit the timeout.
                "options": {"temperature": 0, "seed": 0, "num_ctx": 8192, "num_predict": 2048},
            },
        )


class BedrockClaudeSystem:
    """Claude on Amazon Bedrock, with output constrained to the findings JSON schema."""

    def __init__(self, model: str, aws_profile: str, aws_region: str, effort: str = "high") -> None:
        self.model = model
        self.effort = effort
        self.name = f"bedrock:{model} (effort {effort})"
        self._client = anthropic.AnthropicBedrockMantle(aws_profile=aws_profile, aws_region=aws_region)

    def run(self, case: Case) -> Result:
        start = time.perf_counter()
        try:
            response = self._client.messages.create(
                model=self.model,
                max_tokens=16000,
                system=system_prompt(),
                messages=[{"role": "user", "content": user_prompt(case)}],
                output_config={
                    "effort": self.effort,
                    "format": {"type": "json_schema", "schema": findings_schema()},
                },
            )
        except anthropic.APIStatusError as exc:
            return Result(case.id, set(), str(exc), time.perf_counter() - start, error=f"HTTP {exc.status_code}")
        except anthropic.APIConnectionError as exc:
            return Result(case.id, set(), str(exc), time.perf_counter() - start, error="connection error")
        latency = time.perf_counter() - start
        usage = {"input_tokens": response.usage.input_tokens, "output_tokens": response.usage.output_tokens}
        if response.stop_reason == "refusal":
            # Counted as a failure. No refusal fallback on purpose: a fallback would answer with a
            # different model and blur the baseline.
            return Result(case.id, set(), None, latency, error="refusal", extra=usage)
        text = next((b.text for b in response.content if b.type == "text"), "")
        detected, raw, error = _parse_findings(text)
        return Result(case.id, detected, raw, latency, error=error, extra=usage)
