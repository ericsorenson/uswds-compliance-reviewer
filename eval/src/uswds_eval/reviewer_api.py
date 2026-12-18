"""The reviewer as a local HTTP API (D26): the same prompt, worked examples and answer schema the eval scores,
behind one endpoint the extension (or anything else) can call.

    uv run reviewer-api                                   # defaults below
    uv run reviewer-api --model ollama:qwen3.5:4b --examples
    uv run reviewer-api --model lmstudio:uswds-reviewer-qwen3-4b-lora

Then open http://127.0.0.1:8787/docs for the interactive API reference.

Endpoints:
    GET  /health           the model and settings in use
    GET  /checks           each component's checks with their USWDS guidance
    POST /review           review components: [{component, html, page_title, preceding_heading}] -> findings

The model runs in a local server (Ollama or LM Studio); this service adds the reviewer around it: retrieval of
the component's checks, guidance and worked examples, a JSON-schema-constrained answer, optional voting, and
findings with the USWDS guidance they rest on. It listens on 127.0.0.1 only: page markup never leaves the machine.
"""

import argparse
import time
from collections import Counter
from typing import Literal

from .component_generate import checks_by_component, review_prompt, reviewer_problems, reviewer_prompt, reviewer_schema
from .label import _guidance
from .rag_eval import Local, parse_answer
from .rag_examples import load_examples

COMPONENTS = ("button", "link", "alert", "card", "accordion", "modal")
MAX_COMPONENTS = 40
MAX_HTML = 6000


def build_app(model: str, ollama: str, lmstudio: str, examples: bool, temperature: float, votes: int):
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    from pydantic import BaseModel, Field

    by_component = checks_by_component()
    shots = load_examples() if examples else {}
    backend = Local(model, ollama, lmstudio, temperature=temperature)
    settings = {"model": model, "examples": examples, "temperature": temperature, "votes": votes}

    class Component(BaseModel):
        component: Literal[COMPONENTS]  # type: ignore[valid-type]
        html: str = Field(max_length=MAX_HTML, description="The component's outer HTML")
        page_title: str = Field("", description="The page's <title>")
        preceding_heading: str = Field("", description="The nearest heading above the component")

    class ReviewRequest(BaseModel):
        components: list[Component] = Field(max_length=MAX_COMPONENTS)

    class Guidance(BaseModel):
        id: str
        title: str

    class Finding(BaseModel):
        index: int = Field(description="Position of the component in the request")
        component: str
        check: str
        problem: str
        evidence: str = Field(description="What the model saw in the markup")
        guidance: list[Guidance]
        url: str

    class ComponentResult(BaseModel):
        index: int
        component: str
        problems: list[str]
        error: str | None
        seconds: float

    class ReviewResponse(BaseModel):
        findings: list[Finding]
        components: list[ComponentResult]
        settings: dict

    app = FastAPI(
        title="USWDS compliance reviewer",
        description="Flags USWDS component use that doesn't match the design system's guidance. Independent "
        "student project; not affiliated with GSA or the USWDS team.",
        version="0.1.0",
    )
    # The extension calls from its popup (a chrome-extension:// or moz-extension:// origin).
    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=r"^(chrome|moz)-extension://.*$",
        allow_methods=["GET", "POST"],
        allow_headers=["content-type"],
    )

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok", **settings}

    @app.get("/checks")
    def checks() -> dict:
        return {
            component: [{"id": c["id"], "problem": c["problem"], "guidance": _cited(c)} for c in component_checks]
            for component, component_checks in by_component.items()
        }

    @app.post("/review")
    def review(request: ReviewRequest) -> ReviewResponse:
        findings, results = [], []
        for index, item in enumerate(request.components):
            component_checks = by_component[item.component]
            start = time.perf_counter()
            answers, error = [], None
            for vote in range(votes):
                try:
                    raw = backend.ask(
                        reviewer_prompt(item.component, component_checks),
                        review_prompt(item.model_dump()),
                        reviewer_schema(component_checks),
                        shots.get(item.component, []),
                        seed=vote,
                    )
                    answers.append(parse_answer(raw, component_checks))
                except Exception as exc:  # a failed answer is a missing vote
                    error = f"{type(exc).__name__}: {exc}"[:300]
            if not answers:
                results.append(
                    ComponentResult(
                        index=index,
                        component=item.component,
                        problems=[],
                        error=error,
                        seconds=round(time.perf_counter() - start, 2),
                    )
                )
                continue
            allowed = {c["id"] for c in component_checks}
            counts = Counter(p for a in answers for p in set(reviewer_problems(a)) & allowed)
            problems = [c["id"] for c in component_checks if counts[c["id"]] > votes / 2]
            for check in (c for c in component_checks if c["id"] in problems):
                evidence = next(
                    (
                        a[check["id"]].get("evidence", "")
                        for a in answers
                        if isinstance(a.get(check["id"]), dict) and a[check["id"]].get("applies") is True
                    ),
                    "",
                )
                findings.append(
                    Finding(
                        index=index,
                        component=item.component,
                        check=check["id"],
                        problem=check["problem"],
                        evidence=evidence,
                        guidance=_cited(check),
                        url=f"https://designsystem.digital.gov/components/{item.component}/",
                    )
                )
            results.append(
                ComponentResult(
                    index=index,
                    component=item.component,
                    problems=problems,
                    error=None,
                    seconds=round(time.perf_counter() - start, 2),
                )
            )
        if results and all(r.error for r in results):
            raise HTTPException(502, f"No answers from the model server ({model}): {results[0].error}")
        return ReviewResponse(findings=findings, components=results, settings=settings)

    return app


def _cited(check: dict) -> list[dict]:
    return [{"id": g["id"], "title": g["title"]} for g in _guidance(tuple(check["guidance"]))]


def main() -> None:
    import uvicorn

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--model", default="ollama:qwen3.5:4b", help="ollama:<model> or lmstudio:<model>")
    parser.add_argument(
        "--examples",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Put the worked examples in the prompt (default on)",
    )
    parser.add_argument("--temperature", type=float, default=0.0)
    parser.add_argument("--votes", type=int, default=1, help="Ask N times and keep majority problems")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--ollama", default="http://localhost:11434")
    parser.add_argument("--lmstudio", default="http://localhost:1234")
    args = parser.parse_args()
    app = build_app(args.model, args.ollama, args.lmstudio, args.examples, args.temperature, args.votes)
    uvicorn.run(app, host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
