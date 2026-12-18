"""What the example generators share (alert-generate, component-generate): the teacher and judge models, the
service scenarios examples are set in, and the LM Studio chat call with retries."""

import time

import httpx

TEACHER = "google/gemma-4-31b"
JUDGE = "qwen/qwen3.8-27b"

SCENARIOS = (
    "renewing a passport online",
    "applying for federal student aid",
    "filing a Freedom of Information Act request",
    "checking the status of a tax refund",
    "registering a small business for government contracting",
    "scheduling a visa interview",
    "applying for disaster assistance after a flood",
    "updating a mailing address for Social Security benefits",
    "submitting a public comment on a proposed rule",
    "requesting veterans' medical records",
    "applying for a federal job",
    "reporting a lost or stolen Social Security card",
    "enrolling in a health insurance marketplace plan",
    "booking a campsite at a national park",
    "applying for a small business loan",
    "uploading documents for an immigration case",
    "paying a student loan bill",
    "signing up for a government data API key",
    "registering to receive weather emergency notifications",
    "requesting a replacement Medicare card",
    "applying for a federal grant",
    "submitting a product safety complaint",
    "checking eligibility for food assistance benefits",
    "renewing a commercial fishing permit",
    "reserving a library research appointment at a national archive",
)

TEACHER_SYSTEM = """You write realistic example content for U.S. government websites that use the U.S. Web Design
System (USWDS). Write plainly, the way a federal agency's website would. Use fictional details only: no real
people, phone numbers, case numbers or web addresses."""


class GenerationError(RuntimeError):
    pass


def chat(
    client: httpx.Client,
    model: str,
    system: str,
    user: str,
    parse,
    seed: int,
    temperature: float,
    max_tokens: int,
    schema: dict | None = None,
    reasoning: bool = True,
    attempts: int = 3,
) -> tuple[dict, float, int]:
    """(answer, seconds, attempts used). A cut-off or unparsable answer is retried with the next seed."""
    body = {
        "model": model,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "temperature": temperature,
        "max_tokens": max_tokens,
        "stream": False,
    }
    if schema:
        body["response_format"] = {"type": "json_schema", "json_schema": {"name": "answer", "schema": schema}}
    if not reasoning:
        body["reasoning_effort"] = "none"  # LM Studio: answer directly, without a reasoning phase
    start = time.perf_counter()
    for attempt in range(attempts):
        response = client.post("/v1/chat/completions", json=body | {"seed": seed + attempt})
        response.raise_for_status()
        choice = response.json()["choices"][0]
        if choice.get("finish_reason") == "length":
            continue
        try:
            return parse(choice["message"]["content"]), round(time.perf_counter() - start, 2), attempt + 1
        except (ValueError, KeyError, TypeError):  # json.JSONDecodeError is a ValueError
            continue
    raise GenerationError(f"{model}: no valid answer in {attempts} attempts")
