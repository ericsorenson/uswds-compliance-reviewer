"""Runs the feasibility test: every system on every case, then writes per-system results and a summary.

Historical (D8): the feasibility run, with browser, cases, llm, score and systems. Its results in
feasibility/results/ are cited in docs/DECISIONS.md. Not part of the current pipeline (docs/DEPLOYMENT.md).

Usage (from eval/):
    uv run feasibility --systems axe,rules,ollama:qwen3.5:4b,bedrock:anthropic.claude-opus-5-5
"""

import argparse
import dataclasses
import json
import re
from datetime import datetime
from pathlib import Path

from .browser import AxeSystem, ExtensionRulesSystem, chromium
from .cases import load_cases
from .llm import BedrockClaudeSystem, OllamaSystem, system_prompt
from .paths import EVAL_DIR
from .score import per_case_table, score, summary_table
from .systems import Result, System

FEASIBILITY_DIR = EVAL_DIR / "feasibility"


def _slug(name: str) -> str:
    return re.sub(r"[^a-zA-Z0-9.-]+", "_", name).strip("_")


def _write_results(out_dir: Path, system: System, results: list[Result]) -> None:
    rows = [dataclasses.asdict(r) | {"detected": sorted(r.detected)} for r in results]
    (out_dir / f"{_slug(system.name)}.json").write_text(json.dumps({"system": system.name, "results": rows}, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument(
        "--systems",
        default="axe,rules",
        help="Comma-separated: axe, rules, ollama:<model>, bedrock:<model id>",
    )
    parser.add_argument("--aws-profile", default="ClaudeCodeAccess-FlexionLLM")
    parser.add_argument("--aws-region", default="us-east-2")
    parser.add_argument("--effort", default="high", help="Effort level for Claude")
    parser.add_argument("--cases", type=Path, default=FEASIBILITY_DIR / "cases.json")
    args = parser.parse_args()

    cases = load_cases(args.cases)
    out_dir = FEASIBILITY_DIR / "results" / datetime.now().strftime("%Y-%m-%dT%H%M%S")
    out_dir.mkdir(parents=True)
    (out_dir / "system-prompt.txt").write_text(system_prompt())

    all_results: dict[str, list[Result]] = {}
    scores = []
    with chromium() as browser:
        for spec in args.systems.split(","):
            kind, _, model = spec.partition(":")
            system: System
            if kind == "axe":
                system = AxeSystem(browser)
            elif kind == "rules":
                system = ExtensionRulesSystem(browser)
            elif kind == "ollama":
                system = OllamaSystem(model)
            elif kind == "bedrock":
                system = BedrockClaudeSystem(model, args.aws_profile, args.aws_region, args.effort)
            else:
                parser.error(f"unknown system: {spec}")
            print(f"Running {system.name} on {len(cases)} cases…", flush=True)
            results = [system.run(case) for case in cases]
            for r in results:
                if r.error:
                    print(f"  {r.case_id}: {r.error}")
            _write_results(out_dir, system, results)
            all_results[system.name] = results
            scores.append(score(system.name, cases, results))

    summary = "\n\n".join(
        [
            f"# Feasibility results ({out_dir.name})",
            summary_table(scores),
            "## Per case",
            "✓ caught the labeled issue · ✗ missed it · +id reported an issue that wasn't labeled",
            per_case_table(cases, all_results),
        ]
    )
    (out_dir / "summary.md").write_text(summary + "\n")
    print()
    print(summary_table(scores))
    print(f"\nFull results: {out_dir}")


if __name__ == "__main__":
    main()
