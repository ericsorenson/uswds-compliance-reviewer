"""Generates the eval (and later training) examples for the RAG reviewer (D24): component markup with one planted
problem from the USWDS guidance, or none, checked by an independent judge model.

Each example comes from a fixed spec: a component, a government-service scenario, and either one check from
guidance/checks.json to violate or none ("clean"). The expected answer is known by construction. The teacher
(Gemma 4 31B, reasoning off) writes the markup and page context; the judge (Qwen3.8 27B, reasoning on) is shown
the component's full list of checks, not the planted one, and says which problems it sees. An example is valid
when the judge finds the planted problem (or, for a clean example, none). Invalid examples are kept in the file
but left out of scoring; the student spot-checks a sample of both (D24).

Splits are by scenario, so test examples never share a scenario with training examples.

Usage (from eval/; needs LM Studio's server with both models available):
    uv run component-generate --split test
    uv run component-generate --split dev --component alert --per-check 1 --clean 2
    uv run component-generate --split test --write-only   # teacher only; a later run without it judges
Writes generated/components-<split>.json, saving after every example; a rerun skips finished examples.
"""

import argparse
import hashlib
import json
import random
import re
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

import httpx

from .generation import JUDGE, SCENARIOS, TEACHER, TEACHER_SYSTEM, GenerationError, chat
from .guidance import load_guidance
from .paths import EVAL_DIR, GENERATED_DIR
from .taxonomy import issues

CHECKS_JSON = EVAL_DIR / "guidance" / "checks.json"
SEED = "uswds-components-2026-12-16"
SPLIT_SIZES = {"test": 10, "dev": 5, "train": 10}  # scenarios per split
DEFAULTS = {"test": (4, 6), "dev": (1, 3), "train": (6, 10)}  # (examples per check, clean examples per component)

# Minimal USWDS 3 markup for the teacher to build on, so examples use real class names.
SKELETONS = {
    "button": '<button type="button" class="usa-button">…</button> or <a class="usa-button" href="…">…</a>, '
    "optionally with usa-button--outline or usa-button--secondary, inside a short paragraph or usa-button-group",
    "link": '<p>… <a class="usa-link" href="…">…</a> …</p> (a paragraph or short list of links)',
    "alert": '<div class="usa-alert usa-alert--info|warning|error|success|emergency"><div class="usa-alert__body">'
    '<h4 class="usa-alert__heading">…</h4><p class="usa-alert__text">…</p></div></div>',
    "card": '<ul class="usa-card-group"><li class="usa-card tablet:grid-col-4"><div class="usa-card__container">'
    '<div class="usa-card__header"><h3 class="usa-card__heading">…</h3></div><div class="usa-card__body"><p>…</p>'
    '</div><div class="usa-card__footer">…</div></div></li>…</ul>',
    "accordion": '<div class="usa-accordion"><h4 class="usa-accordion__heading"><button type="button" '
    'class="usa-accordion__button" aria-expanded="false" aria-controls="a1">…</button></h4>'
    '<div id="a1" class="usa-accordion__content usa-prose" hidden><p>…</p></div>…</div>',
    "modal": '<div class="usa-modal" id="m1" aria-labelledby="m1-heading" aria-describedby="m1-desc">'
    '<div class="usa-modal__content"><div class="usa-modal__main"><h2 class="usa-modal__heading" id="m1-heading">…'
    '</h2><div class="usa-prose"><p id="m1-desc">…</p></div><div class="usa-modal__footer"><ul '
    'class="usa-button-group"><li class="usa-button-group__item"><button type="button" class="usa-button">…</button>'
    "</li></ul></div></div></div></div>",
}
CLASS_FOR = {c: f"usa-{c}" for c in SKELETONS}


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


def split_scenarios() -> dict[str, list[str]]:
    scenarios = list(SCENARIOS)
    random.Random(SEED).shuffle(scenarios)
    out, start = {}, 0
    for split, size in SPLIT_SIZES.items():
        out[split] = scenarios[start : start + size]
        start += size
    return out


def plan(split: str, per_check: int, clean: int, components: list[str] | None = None) -> list[dict]:
    rng = random.Random(f"{SEED}-{split}")
    scenarios = split_scenarios()[split]
    specs = []
    for component, checks in checks_by_component().items():
        if components and component not in components:
            continue
        wanted = [(c, i) for c in checks for i in range(per_check)] + [(None, i) for i in range(clean)]
        for check, i in wanted:
            spec = {
                "split": split,
                "component": component,
                "check": check["id"] if check else None,
                "plant": i % len(check["plants"]) if check else None,  # the plants are used in turn
                # Train draws each scenario from its own seed, so a small train run (worked examples for the
                # reviewer's prompt) is the start of a bigger one (LoRA data). Dev and test keep the shared
                # sequence they were generated with, so their ids don't change.
                "scenario": (
                    random.Random(f"{SEED}-train-{component}-{check['id'] if check else 'clean'}-{i}").choice(scenarios)
                    if split == "train"
                    else rng.choice(scenarios)
                ),
            }
            key = json.dumps(spec | {"position": i}, sort_keys=True)
            spec["id"] = "cmp-" + hashlib.sha1(key.encode()).hexdigest()[:10]
            specs.append(spec)
    return specs


def _guidance_lines(check: dict) -> str:
    return " ".join(f"{g['title']}: {g['text']}".strip() for g in load_guidance(check["guidance"]))


def teacher_prompt(spec: dict, checks: list[dict]) -> str:
    component = spec["component"]
    if spec["check"]:
        check = next(c for c in checks if c["id"] == spec["check"])
        task = (
            f"Write the HTML for a USWDS {component} that has exactly one problem: {check['plants'][spec['plant']]}. "
            "Otherwise follow USWDS guidance. Make the problem realistic, the kind a busy web team might ship, "
            "and don't point it out: no comments, no notes."
        )
    else:
        avoid = "\n".join(f"- {c['problem']}" for c in checks)
        task = (
            f"Write the HTML for a USWDS {component} that follows USWDS guidance well. In particular it must not "
            f"have any of these problems:\n{avoid}"
        )
    return f"""The page is about {spec["scenario"]}.
{task}

Build on this USWDS markup: {SKELETONS[component]}
Keep it short: only the component itself, with at most a sentence of surrounding text. No <html>, <head>,
<script> or <style>. Also give a plausible page title and the nearest heading above the component.

Answer in exactly this format, nothing else:
Page title: ...
Nearest heading: ...
```html
...
```"""


_FENCE = re.compile(r"```(?:html)?\s*\n(.*?)```", re.DOTALL)


def parse_teacher(content: str, component: str) -> dict:
    """Two labeled lines and a fenced HTML block. Rejected (and retried) if the markup lacks the component."""
    fields = {}
    for line in content.splitlines():
        name, sep, value = line.partition(":")
        key = {"page title": "page_title", "nearest heading": "preceding_heading"}.get(name.strip(" *").lower())
        if sep and key and value.strip():
            fields[key] = value.strip()
    match = _FENCE.search(content)
    if not match or len(fields) != 2:
        raise ValueError("missing page title, heading or HTML block")
    html = re.sub(r"<!--.*?-->", "", match.group(1), flags=re.DOTALL).strip()
    if CLASS_FOR[component] not in html or re.search(r"<(script|style|html|head)\b", html, re.IGNORECASE):
        raise ValueError(f"markup lacks {CLASS_FOR[component]} or has disallowed elements")
    return fields | {"html": html}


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


REVIEW_TEMPLATE = review_prompt(
    {"page_title": "{page_title}", "preceding_heading": "{preceding_heading}", "html": "{html}"}
)
PROMPTS_JSON = EVAL_DIR / "guidance" / "rag-prompts.json"


def export_prompts() -> None:
    """Writes the reviewer's exact prompts and schemas per component for the extension (copied in by its
    `npm run generate:guidance`), so the extension asks Gemini Nano exactly what the eval measured."""
    from .rag_examples import load_examples  # here, not at the top: rag_examples imports this module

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


def is_valid(spec: dict, problems: list[str]) -> bool:
    """Whether the judge confirms the example: it finds the planted problem (extra ones are allowed), or, for a clean
    example, finds nothing."""
    return spec["check"] in problems if spec["check"] else not problems


def _save(path: Path, meta: dict, items: list[dict], failed: list[dict]) -> None:
    path.write_text(json.dumps(meta | {"failed": failed, "items": items}, indent=2, ensure_ascii=False) + "\n")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--split", choices=list(SPLIT_SIZES), required=True)
    parser.add_argument("--component", action="append", choices=list(SKELETONS), help="Repeatable; default all")
    parser.add_argument("--per-check", type=int, help="Examples per check (default depends on the split)")
    parser.add_argument("--clean", type=int, help="Clean examples per component (default depends on the split)")
    parser.add_argument("--teacher", default=TEACHER)
    parser.add_argument("--judge", default=JUDGE)
    parser.add_argument("--host", default="http://localhost:1234")
    parser.add_argument("--out", type=Path, help="Default generated/components-<split>.json")
    parser.add_argument("--write-only", action="store_true", help="Only run the teacher (judge later, in one go)")
    args = parser.parse_args()

    per_check, clean = DEFAULTS[args.split]
    specs = plan(
        args.split,
        args.per_check if args.per_check is not None else per_check,
        args.clean if args.clean is not None else clean,
        args.component,
    )
    by_component = checks_by_component()
    out_path = args.out or GENERATED_DIR / f"components-{args.split}.json"
    out_path.parent.mkdir(exist_ok=True)
    previous = json.loads(out_path.read_text()) if out_path.exists() else {}
    items = previous.get("items", [])
    failed = []
    meta = {
        "description": "Generated component examples for the RAG reviewer (D24). Markup by the teacher with one "
        "planted problem (check) or none; checked by an independent judge shown all of the component's checks.",
        "created": previous.get("created", datetime.now(UTC).isoformat(timespec="seconds")),
        "teacher": args.teacher,
        "judge": args.judge,
        "seed": SEED,
        "scenarios": split_scenarios()[args.split],
    }

    # Two phases, so each model loads once: LM Studio keeps one model in memory and swapping per example
    # dominated the run time. An item is saved after the teacher writes it (judge None) and again once judged.
    by_id = {i["id"]: i for i in items}
    todo = [s for s in specs if s["id"] not in by_id]
    print(f"{len(specs)} examples planned for {args.split}, {len(todo)} to write", flush=True)
    with httpx.Client(base_url=args.host, timeout=900) as client:
        for n, spec in enumerate(todo, 1):
            seed = int(spec["id"][4:12], 16) % 100_000
            try:
                written, teacher_s, teacher_tries = chat(
                    client,
                    args.teacher,
                    TEACHER_SYSTEM,
                    teacher_prompt(spec, by_component[spec["component"]]),
                    lambda content, c=spec["component"]: parse_teacher(content, c),
                    seed,
                    temperature=0.6,
                    max_tokens=1200,
                    reasoning=False,
                )
            except (GenerationError, httpx.HTTPError) as error:
                print(f"[write {n}/{len(todo)}] {spec['component']:<9} {spec['check'] or 'clean'}: skipped ({error})")
                failed.append(spec | {"error": str(error)})
                continue
            item = spec | written | {"judge": None, "valid": None, "seconds": {"teacher": teacher_s}}
            item["attempts"] = {"teacher": teacher_tries}
            items.append(item)
            _save(out_path, meta, items, failed)
            print(f"[write {n}/{len(todo)}] {spec['component']:<9} {spec['check'] or 'clean'}", flush=True)

        unjudged = [] if args.write_only else [i for i in items if i["judge"] is None]
        for n, item in enumerate(unjudged, 1):
            checks = by_component[item["component"]]
            try:
                judged, judge_s, judge_tries = chat(
                    client,
                    args.judge,
                    checks_prompt(item["component"], checks),
                    review_prompt(item),
                    json.loads,
                    0,
                    temperature=0,
                    max_tokens=6000,
                    schema=answer_schema(checks),
                )
            except (GenerationError, httpx.HTTPError) as error:
                print(f"[judge {n}/{len(unjudged)}] {item['component']:<9}: not judged ({error}); rerun to retry")
                continue
            item["judge"] = judged
            item["valid"] = is_valid(item, judged["problems"])
            item["seconds"]["judge"] = judge_s
            item["attempts"]["judge"] = judge_tries
            _save(out_path, meta, items, failed)
            print(
                f"[judge {n}/{len(unjudged)}] {item['component']:<9} {item['check'] or 'clean':<34} "
                f"valid={item['valid']} judge={judged['problems']}",
                flush=True,
            )
    _save(out_path, meta, items, failed)

    print("\nValid (judge agrees with the planted answer), by component:")
    totals = Counter()
    for item in items:
        if item["judge"] is not None:
            totals[(item["component"], item["valid"])] += 1
    for component in by_component:
        good, bad = totals[(component, True)], totals[(component, False)]
        if good or bad:
            print(f"  {component:<10} {good}/{good + bad}")
    print(f"Failed to generate: {len(failed)}. Wrote {out_path}")


if __name__ == "__main__":
    main()
