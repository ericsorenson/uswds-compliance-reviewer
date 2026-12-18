"""Worked examples for the reviewer's prompt (D24): per component, one clean example and one per check, from the
train split, each with a per-check answer.

The answers are written by the judge model (a larger model than the reviewer, never the system under test) with
the reviewer's own prompt and schema, and kept only when they match the example's known label exactly: the
planted check applies and nothing else does, or nothing applies on a clean example. Train shares no scenario with
dev or test, so the examples don't leak into the scores.

    uv run rag-examples                 # build eval/guidance/rag-examples.json
    uv run rag-export                   # copy them into rag-prompts.json for the extension

Retrieval is by component: the reviewer gets the examples for the component it is looking at.
"""

import argparse
import json

import httpx

from .alert_generate import GENERATED_DIR, JUDGE, GenerationError, chat
from .paths import EVAL_DIR

EXAMPLES_JSON = EVAL_DIR / "guidance" / "rag-examples.json"
# Every answer the writer gave, saved as it goes, so a stopped run loses nothing and a rerun asks only for new ones.
ANSWERS_JSON = GENERATED_DIR / "rag-examples-answers.json"


def load_examples() -> dict[str, list[dict]]:
    """{component: [{user, assistant}, ...]}, or {} if the examples haven't been built."""
    if not EXAMPLES_JSON.exists():
        return {}
    data = json.loads(EXAMPLES_JSON.read_text())
    return {c: [{"user": e["user"], "assistant": e["assistant"]} for e in ex] for c, ex in data["components"].items()}


def main() -> None:
    from .component_generate import (
        checks_by_component,
        review_prompt,
        reviewer_problems,
        reviewer_prompt,
        reviewer_schema,
    )

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--writer", default=JUDGE, help="LM Studio model that writes the answers")
    parser.add_argument("--host", default="http://localhost:1234")
    args = parser.parse_args()

    items = [i for i in json.loads((GENERATED_DIR / "components-train.json").read_text())["items"] if i["valid"]]
    by_component = checks_by_component()
    wanted = {(c, k["id"]) for c, checks in by_component.items() for k in checks} | {(c, None) for c in by_component}
    chosen: dict[tuple, dict] = {}
    cache = json.loads(ANSWERS_JSON.read_text()) if ANSWERS_JSON.exists() else {}
    if not cache and EXAMPLES_JSON.exists():  # seed from the examples already kept
        kept = json.loads(EXAMPLES_JSON.read_text())
        if kept.get("writer") == args.writer:
            cache = {
                f"{args.writer}|{e['id']}": json.loads(e["assistant"]) for ex in kept["components"].values() for e in ex
            }
    with httpx.Client(base_url=args.host, timeout=900) as client:
        for item in items:
            slot = (item["component"], item["check"])
            if slot not in wanted or slot in chosen:
                continue
            checks = by_component[item["component"]]
            key = f"{args.writer}|{item['id']}"
            try:
                if key in cache:
                    if cache[key] is None:
                        raise GenerationError("no valid answer on an earlier run")
                    answer = cache[key]
                else:
                    answer, _, _ = chat(
                        client,
                        args.writer,
                        reviewer_prompt(item["component"], checks),
                        review_prompt(item),
                        json.loads,
                        0,
                        temperature=0,
                        max_tokens=12000,
                        schema=reviewer_schema(checks),
                    )
                    cache[key] = answer
                    ANSWERS_JSON.write_text(json.dumps(cache, indent=2, ensure_ascii=False) + "\n")
            except GenerationError as error:
                cache[key] = None
                ANSWERS_JSON.write_text(json.dumps(cache, indent=2, ensure_ascii=False) + "\n")
                print(f"  {item['component']:<9} {item['check'] or 'clean':<34} dropped ({error})", flush=True)
                continue
            # The judge answers reasoning first, so its JSON can carry extra keys; keep the reviewer's shape only.
            answer = {c["id"]: answer[c["id"]] for c in checks if c["id"] in answer}
            got = sorted(reviewer_problems(answer))
            expected = [item["check"]] if item["check"] else []
            ok = got == expected and len(answer) == len(checks)
            print(
                f"  {item['component']:<9} {item['check'] or 'clean':<34} {'kept' if ok else 'dropped'} {got}",
                flush=True,
            )
            if ok:
                chosen[slot] = {
                    "id": item["id"],
                    "check": item["check"],
                    "user": review_prompt(item),
                    "assistant": json.dumps(answer, ensure_ascii=False),
                }

    components: dict[str, list[dict]] = {}
    for component, checks in by_component.items():
        order = [None] + [c["id"] for c in checks]  # clean first, then the checks in the prompt's order
        components[component] = [chosen[(component, k)] for k in order if (component, k) in chosen]
    missing = sorted(f"{c}/{k or 'clean'}" for c, k in wanted - chosen.keys())
    EXAMPLES_JSON.write_text(
        json.dumps(
            {
                "description": "Worked examples for the reviewer's prompt, built by `uv run rag-examples` from the "
                "train split; answers by the judge model, kept only when they match the known label (D24).",
                "writer": args.writer,
                "missing": missing,
                "components": components,
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n"
    )
    print(f"Wrote {EXAMPLES_JSON}; {len(chosen)} examples, missing: {missing or 'none'}")


if __name__ == "__main__":
    main()
