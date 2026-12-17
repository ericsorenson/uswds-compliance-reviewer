"""Generates training examples for the alert slice with a local teacher, checked by a second local model (D21, D23).

Each example comes from a fixed spec: a government-service scenario plus one of three kinds.

    message     a status or validation message of an intended type, styled with that type (no finding)
    mis-styled  the same kind of message, styled with a different, clearly wrong type (alert-wrong-severity)
    static      static page content (a tip, an FAQ answer, instructions) put in an alert (alert-for-static-content)

The teacher writes only the text, from the USWDS definition of the intended type (or of static content); the
styled type is assigned in code, so every example's expected findings are known by construction. A second,
independent model then answers the two questions the student answers when labeling (is this a status or
validation message, and which types fit), without seeing the intended label. Where it disagrees, the example
goes to the student's review queue, along with a random sample of agreements (D21 guardrail 3, revised Dec 16).

Most examples are correct, so the model doesn't learn that every alert is wrong (D21 guardrail 4).

The teacher writes with reasoning off (fast, about 15 s an example with Gemma 4 31B); the judge reasons first.

Usage (from eval/; needs LM Studio's server with both models available):
    uv run alert-generate --count 60
    uv run label --generated generated/alerts-batch1.json   # the student reviews the queue, blind
    uv run alert-generate --batch batch1 --score            # teacher error rate from that review
Writes generated/alerts-<batch>.json.
"""

import argparse
import hashlib
import json
import random
import time
from collections import Counter
from datetime import UTC, datetime

import httpx

from .alerts import TYPES
from .label import STATIC_GUIDANCE_IDS, _guidance
from .paths import EVAL_DIR

GENERATED_DIR = EVAL_DIR / "generated"
SEED = "uswds-generate-2026-12-16"
TEACHER = "google/gemma-4-31b"
JUDGE = "qwen/qwen3.8-27b"
SHARES = {"message": 0.5, "mis-styled": 0.25, "static": 0.25}
REVIEW_AGREEMENTS = 15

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
STATIC_FORMS = (
    "a helpful tip",
    "an answer to a frequently asked question",
    "step-by-step instructions",
    "a description of what the program offers",
    "background information about a policy",
    "contact information for getting help",
)
# A mis-styled message gets a type that clearly doesn't fit, not a neighbouring judgment call.
WRONG_FOR = {
    "info": ("error", "success"),
    "warning": ("success", "info"),
    "error": ("success", "info"),
    "success": ("error", "warning"),
    "emergency": ("success", "info"),
}


def _type_definitions() -> dict[str, str]:
    names = {
        "Informative": "info",
        "Warning": "warning",
        "Success": "success",
        "Error": "error",
        "Emergency": "emergency",
    }
    out = {}
    for line in _guidance()[0]["text"].split("\n"):
        name, _, text = line.strip().lstrip("- ").partition(":")
        if name.strip() in names:
            out[names[name.strip()]] = text.strip()
    return out


def plan(count: int) -> list[dict]:
    rng = random.Random(SEED)
    specs = []
    for kind, share in SHARES.items():
        for i in range(round(count * share)):
            spec = {"kind": kind, "scenario": rng.choice(SCENARIOS)}
            if kind == "static":
                spec["form"] = rng.choice(STATIC_FORMS)
                spec["styled_type"] = rng.choice(("info", "warning", "success", "error"))
            else:
                spec["intended_type"] = TYPES[i % len(TYPES)]
                spec["styled_type"] = (
                    spec["intended_type"] if kind == "message" else rng.choice(WRONG_FOR[spec["intended_type"]])
                )
            # The position is part of the id: the plan can draw the same scenario and type twice.
            key = json.dumps(spec | {"position": f"{kind}-{i}"}, sort_keys=True)
            spec["id"] = "gen-" + hashlib.sha1(key.encode()).hexdigest()[:10]
            specs.append(spec)
    rng.shuffle(specs)
    return specs


def expected_findings(spec: dict) -> list[str]:
    if spec["kind"] == "static":
        return ["alert-for-static-content"]
    return ["alert-wrong-severity"] if spec["kind"] == "mis-styled" else []


TEACHER_SYSTEM = """You write realistic example content for U.S. government websites that use the U.S. Web Design
System (USWDS). Write plainly, the way a federal agency's website would. Use fictional details only: no real
people, phone numbers, case numbers or web addresses."""


def teacher_prompt(spec: dict, definitions: dict[str, str], static_text: str) -> str:
    context = f"The page is about {spec['scenario']}."
    if spec["kind"] == "static":
        task = (
            f"Write {spec['form']} that would normally sit in the page's body text. It is not a system status "
            f"or validation message. (For contrast, USWDS says: {static_text})"
        )
    else:
        task = (
            f"Write the text of one USWDS alert of the '{spec['intended_type']}' type. USWDS defines it as: "
            f"{definitions[spec['intended_type']]} Make the message clearly fit that type."
        )
    return (
        f"{context}\n{task}\n\nAlso give a plausible page title and the nearest heading above the content. "
        "Keep the heading to one line and the body to one to three sentences."
    )


TEACHER_FORMAT = """

Answer in exactly four lines, nothing else:
Page title: ...
Nearest heading: ...
Heading: ...
Body: ..."""
_TEACHER_FIELDS = {
    "page title": "page_title",
    "nearest heading": "preceding_heading",
    "heading": "heading",
    "body": "body",
}


def parse_teacher(content: str) -> dict:
    """The teacher writes four labeled lines. Plain text instead of a JSON schema: under a schema, Gemma 4 31B
    sometimes fell into a repetition loop until it hit the token limit."""
    out = {}
    for line in content.strip().splitlines():
        name, sep, value = line.partition(":")
        key = _TEACHER_FIELDS.get(name.strip().strip("*").lower())
        if sep and key and value.strip():
            out[key] = value.strip()
    if set(out) != set(_TEACHER_FIELDS.values()):
        raise ValueError(f"missing {sorted(set(_TEACHER_FIELDS.values()) - set(out))}")
    return out


JUDGE_SYSTEM = """You review alerts on U.S. government websites that use the U.S. Web Design System (USWDS).
Judge only against this USWDS guidance.

When to use an alert:
{static}

Alert types:
{types}

For the alert you are given, answer:
- status_message: true if it is a system status or validation message, false if it is static page content
  (tips, FAQ answers, instructions, descriptions) that doesn't belong in an alert.
- best_type: the alert type that suits the message best (answer even if status_message is false).
- also_fits: other types that would also be reasonable (often none).
- reason: one short sentence."""

JUDGE_SCHEMA = {
    "type": "object",
    "properties": {
        "status_message": {"type": "boolean"},
        "best_type": {"type": "string", "enum": list(TYPES)},
        "also_fits": {"type": "array", "items": {"type": "string", "enum": list(TYPES)}},
        "reason": {"type": "string"},
    },
    "required": ["status_message", "best_type", "also_fits", "reason"],
}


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


def agrees(spec: dict, judged: dict) -> bool:
    if spec["kind"] == "static":
        return not judged["status_message"]
    return judged["status_message"] and spec["intended_type"] in {judged["best_type"], *judged["also_fits"]}


def teacher_right(item: dict, label: dict) -> bool | None:
    """Does the student's blind label support the label the example was built with? None if not judgeable."""
    if label.get("excluded"):
        return None
    if item["kind"] == "static":
        return bool(label.get("static_content"))
    return not label.get("static_content") and item["intended_type"] in {label["best_type"], *label["also_fits"]}


def score(batch: str) -> None:
    """Teacher error rate from the student's blind review: every disagreement plus a random sample of agreements."""
    data = json.loads((GENERATED_DIR / f"alerts-{batch}.json").read_text())
    labels = json.loads((EVAL_DIR / "labels" / f"generated-{batch}.json").read_text())["labels"]
    items = data["items"]
    reviewed = [(i, labels[i["id"]]) for i in items if i["id"] in labels]
    verdicts = [(i, teacher_right(i, lab)) for i, lab in reviewed]
    judged = [(i, v) for i, v in verdicts if v is not None]
    dis = [(i, v) for i, v in judged if not i["agree"]]
    agr = [(i, v) for i, v in judged if i["agree"]]
    total_agree = sum(i["agree"] for i in items)
    total_dis = len(items) - total_agree
    dis_errors = sum(not v for _, v in dis)
    agr_rate = sum(not v for _, v in agr) / len(agr) if agr else 0.0
    estimate = (dis_errors / max(len(dis), 1) * total_dis + agr_rate * total_agree) / len(items)
    print(f"Batch {batch}: {len(items)} examples, {len(reviewed)} reviewed ({len(reviewed) - len(judged)} excluded)")
    print(f"  Disagreements: teacher wrong on {dis_errors}/{len(dis)} (the judge was right on those)")
    print(f"  Sampled agreements: teacher wrong on {sum(not v for _, v in agr)}/{len(agr)}")
    print(f"  Estimated teacher error rate over the batch: {estimate:.0%}")
    for kind in SHARES:
        mine = [v for i, v in judged if i["kind"] == kind]
        if mine:
            print(f"    {kind}: teacher right on {sum(mine)}/{len(mine)} reviewed")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--count", type=int, default=60)
    parser.add_argument("--batch", default="batch1")
    parser.add_argument("--teacher", default=TEACHER)
    parser.add_argument("--judge", default=JUDGE)
    parser.add_argument("--host", default="http://localhost:1234")
    parser.add_argument("--score", action="store_true", help="Score the student's review of --batch, then exit")
    args = parser.parse_args()
    if args.score:
        score(args.batch)
        return

    definitions = _type_definitions()
    static_guidance = _guidance(STATIC_GUIDANCE_IDS)
    static_text = " ".join(g["text"] for g in static_guidance)
    judge_system = JUDGE_SYSTEM.format(
        static="\n".join(f"- {g['title']}: {g['text']}" for g in static_guidance),
        types="\n".join(f"- {t}: {d}" for t, d in definitions.items()),
    )
    out_path = GENERATED_DIR / f"alerts-{args.batch}.json"
    GENERATED_DIR.mkdir(exist_ok=True)
    items = []
    failed: list[str] = []
    with httpx.Client(base_url=args.host, timeout=600) as client:
        for n, spec in enumerate(plan(args.count), start=1):
            seed = int(spec["id"][4:], 16) % 2**31
            try:
                text, teacher_s, teacher_tries = chat(
                    client,
                    args.teacher,
                    TEACHER_SYSTEM,
                    teacher_prompt(spec, definitions, static_text) + TEACHER_FORMAT,
                    parse_teacher,
                    seed,
                    temperature=0.6,
                    max_tokens=400,  # four short lines; a runaway loop fails fast
                    reasoning=False,  # with reasoning on, Gemma 4 31B took about 100 s per example
                )
            except GenerationError as error:
                print(f"[{n}/{args.count}] {spec['kind']:<10} skipped: {error}", flush=True)
                failed.append(spec["id"])
                continue
            shown = (
                f"Page title: {text['page_title']}\nNearest heading above the alert: {text['preceding_heading']}\n\n"
                f"Text of the alert:\n{text['heading']}\n{text['body']}"
            )
            try:
                judged, judge_s, judge_tries = chat(
                    client,
                    args.judge,
                    judge_system,
                    shown,
                    json.loads,
                    0,
                    temperature=0,
                    max_tokens=4096,  # the judge reasons first: its accuracy matters more than its speed
                    schema=JUDGE_SCHEMA,
                )
            except GenerationError as error:
                print(f"[{n}/{args.count}] {spec['kind']:<10} skipped: {error}", flush=True)
                failed.append(spec["id"])
                continue
            judged["also_fits"] = sorted(set(judged["also_fits"]) - {judged["best_type"]})
            items.append(
                spec
                | {
                    "text": text,
                    "expected": expected_findings(spec),
                    "judge": judged,
                    "agree": agrees(spec, judged),
                    "seconds": {"teacher": teacher_s, "judge": judge_s},
                    "attempts": {"teacher": teacher_tries, "judge": judge_tries},
                }
            )
            print(f"[{n}/{args.count}] {spec['kind']:<10} agree={items[-1]['agree']}", flush=True)

    rng = random.Random(SEED + args.batch)
    agreed = [i["id"] for i in items if i["agree"]]
    review = {i["id"] for i in items if not i["agree"]} | set(rng.sample(agreed, min(REVIEW_AGREEMENTS, len(agreed))))
    for item in items:
        item["in_review"] = item["id"] in review
    out_path.write_text(
        json.dumps(
            {
                "description": "Generated alert examples (D21). Text by the teacher; styled type and expected "
                "findings by construction; checked by an independent judge model.",
                "created": datetime.now(UTC).isoformat(timespec="seconds"),
                "teacher": args.teacher,
                "judge": args.judge,
                "seed": SEED,
                "failed": failed,
                "items": items,
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n"
    )
    by_kind = Counter((i["kind"], i["agree"]) for i in items)
    agreement = {k: f"{by_kind[(k, True)]}/{by_kind[(k, True)] + by_kind[(k, False)]}" for k in SHARES}
    disagreements = len(items) - len(agreed)
    print(f"\nJudge agrees with the intended label, by kind: {agreement}")
    print(
        f"Review queue: {len(review)} ({disagreements} disagreements"
        f" + {len(review) - disagreements} sampled agreements)"
    )
    print(f"Wrote {out_path.relative_to(EVAL_DIR)}")


if __name__ == "__main__":
    main()
