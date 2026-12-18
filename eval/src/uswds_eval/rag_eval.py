"""Scores the RAG reviewer (D24) on the generated component examples: Gemini Nano in real Chrome, and local models
with the same prompt for comparison.

Every system gets the same instructions: the component's checks with their USWDS guidance, looked up by component
(`component_generate.checks_body`), and a JSON answer schema. The default `--prompt per-check` is the deployed
reviewer's (`reviewer_prompt`, `reviewer_schema`); `list` and `reason-first` are the earlier variants (O10). Only
judge-confirmed examples are scored.

    recall           planted examples where the system flagged the planted issue, per check
    clean accuracy   clean examples where the system flagged nothing, per component
    (Extra findings on a planted example are counted but not scored as false positives: D24.)

Systems:
    nano                       Gemini Nano through Chrome's Prompt API. Starts your installed Chrome with its own
                               profile (eval/.chrome-nano), connects over the DevTools protocol, and calls the API
                               from a local page. The first run downloads the model into that profile.
    ollama:<model>             e.g. ollama:qwen3.5:4b (the shipped reviewer model, D26)
    lmstudio:<model>           e.g. lmstudio:google/gemma-4-31b

Usage (from eval/):
    uv run rag-eval --split dev --systems nano ollama:qwen3.5:4b
    uv run rag-eval --probe        # just check that Chrome's model is available (and download it if needed)
Writes eval/baselines/rag-<split>-<system><settings>.json, where <settings> names the prompt, examples,
temperature and votes when they aren't the defaults (e.g. -per-check-examples-t0.7-vote5).
"""

import argparse
import json
import re
import subprocess
import threading
import time
from collections import defaultdict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import httpx

from .component_generate import (
    answer_schema,
    checks_body,
    checks_by_component,
    checks_prompt,
    majority,
    review_prompt,
    reviewer_prompt,
    reviewer_schema,
)
from .paths import BASELINES_DIR, EVAL_DIR, GENERATED_DIR
from .rag_examples import load_examples

CHROME = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
PROFILE = EVAL_DIR / ".chrome-nano"
CDP_PORT = 9333
PAGE_PORT = 8796
MODEL_DOWNLOAD_LIMIT = 60 * 60  # seconds; the first download is a few GB

# The page Chrome loads. The Prompt API works on ordinary web pages from Chrome 148 (extensions from 138); one
# base session per component (its checks as the system prompt), cloned per example so examples don't share
# context.
NANO_PAGE = Path(__file__).with_name("rag_eval_page.html")


class Nano:
    """Gemini Nano in the user's installed Chrome, driven over the DevTools protocol."""

    name = "nano"

    def __enter__(self):
        from playwright.sync_api import sync_playwright

        class Page(BaseHTTPRequestHandler):
            def log_message(self, *args) -> None:
                pass

            def do_GET(self) -> None:
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(NANO_PAGE.read_bytes())

        self.server = ThreadingHTTPServer(("127.0.0.1", PAGE_PORT), Page)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.chrome = self.playwright = None
        try:
            return self._start(sync_playwright)
        except BaseException:  # don't leave Chrome and the page server running (the next run needs the port)
            self.__exit__()
            raise

    def _start(self, sync_playwright):
        # Our own Chrome launch, not Playwright's: Playwright's defaults turn off component updates and background
        # networking, which the on-device model download needs.
        self.chrome = subprocess.Popen(
            [
                str(CHROME),
                f"--user-data-dir={PROFILE}",
                f"--remote-debugging-port={CDP_PORT}",
                "--no-first-run",
                "--no-default-browser-check",
                f"http://127.0.0.1:{PAGE_PORT}/",
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        self.playwright = sync_playwright().start()
        for _ in range(60):
            try:
                self.browser = self.playwright.chromium.connect_over_cdp(f"http://127.0.0.1:{CDP_PORT}")
                break
            except Exception:  # Chrome still starting
                time.sleep(0.5)
        else:
            raise RuntimeError("Could not connect to Chrome")
        context = self.browser.contexts[0]
        pages = [p for p in context.pages if p.url.startswith(f"http://127.0.0.1:{PAGE_PORT}")]
        self.page = pages[0] if pages else context.new_page()
        if not pages:
            self.page.goto(f"http://127.0.0.1:{PAGE_PORT}/")
        self.page.wait_for_load_state()
        self.ensure_model()
        return self

    def ensure_model(self) -> None:
        state = self.page.evaluate("window.availability()")
        print(f"Chrome's model: {state}", flush=True)
        if state in ("unsupported", "unavailable"):
            raise RuntimeError(f"Gemini Nano is {state} in this Chrome (see chrome://on-device-internals)")
        if state != "available":
            self.page.click("#start")  # a real click: the download needs user activation
            last = -1
            deadline = time.monotonic() + MODEL_DOWNLOAD_LIMIT
            while self.page.evaluate("window.availability()") != "available":
                if time.monotonic() > deadline:
                    raise RuntimeError(
                        f"Chrome's model didn't finish downloading in {MODEL_DOWNLOAD_LIMIT // 60} minutes"
                    )
                progress = self.page.evaluate("window.progress")
                if progress is not None and int(progress * 100) != last:
                    last = int(progress * 100)
                    print(f"  downloading the model: {last}%", flush=True)
                time.sleep(2)
            print("Chrome's model: available", flush=True)

    def ask(self, system: str, user: str, schema: dict, examples: list[dict] = (), seed: int = 0) -> str:
        # Chrome's Prompt API can't be seeded: `seed` is accepted (and ignored) so every system is called alike.
        return self.page.evaluate("([s, u, j, e]) => window.review(s, u, j, e)", [system, user, schema, list(examples)])

    @property
    def sampling(self) -> str | None:
        return self.page.evaluate("window.sampling || null")

    def __exit__(self, *exc) -> None:
        if self.playwright:
            self.playwright.stop()
        if self.chrome:
            self.chrome.terminate()
        self.server.shutdown()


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


def _variant_list(component: str, checks: list[dict]) -> tuple[str, dict]:
    return checks_prompt(component, checks), answer_schema(checks)


def _variant_reason_first(component: str, checks: list[dict]) -> tuple[str, dict]:
    ending = (
        f"First describe in one or two sentences what this {component} actually says and does, then give the ids of"
        " the problems the markup clearly shows (an empty list if none). Most components have no problem."
    )
    schema = answer_schema(checks)
    schema["properties"] = {"reason": schema["properties"]["reason"], "problems": schema["properties"]["problems"]}
    schema["required"] = ["reason", "problems"]
    return checks_body(component, checks) + ending, schema


def _variant_per_check(component: str, checks: list[dict]) -> tuple[str, dict]:
    return reviewer_prompt(component, checks), reviewer_schema(checks)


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


VARIANTS = {"list": _variant_list, "reason-first": _variant_reason_first, "per-check": _variant_per_check}


def run(
    system, items: list[dict], variant: str = "per-check", votes: int = 1, examples: dict | None = None
) -> list[dict]:
    """Asks each example `votes` times; with more than one, a problem counts only if most answers report it
    (self-consistency, which turns Gemini Nano's unseeded sampling into a vote)."""
    by_component = checks_by_component()
    results = []
    for n, item in enumerate(items, 1):
        checks = by_component[item["component"]]
        start = time.perf_counter()
        instructions, schema = VARIANTS[variant](item["component"], checks)
        answers, errors = [], []
        for vote in range(votes):
            try:
                shots = (examples or {}).get(item["component"], [])
                raw = system.ask(instructions, review_prompt(item), schema, shots, seed=vote)
                answers.append(parse_answer(raw, checks))
            except Exception as exc:  # a failed answer is a missing vote; all failed is scored as a miss
                errors.append(f"{type(exc).__name__}: {exc}"[:300])
        error = errors[0] if errors and not answers else None
        problems = majority(answers, checks, votes) if answers else None
        seconds = round(time.perf_counter() - start, 2)
        results.append(
            {
                "id": item["id"],
                "problems": problems,
                "error": error,
                "failed_votes": len(errors),
                "seconds": seconds,
                "answers": answers,
            }
        )
        mark = "ERR" if error else ("hit " if item["check"] in (problems or []) else "    ")
        print(
            f"  [{n}/{len(items)}] {seconds:6.1f}s {item['component']:<9} {item['check'] or 'clean':<34} {mark}"
            f" {problems if problems is not None else error}",
            flush=True,
        )
    return results


def score(items: list[dict], results: list[dict]) -> dict:
    by_id = {r["id"]: r for r in results}
    recall = defaultdict(lambda: [0, 0])
    clean = defaultdict(lambda: [0, 0])
    extra = 0
    for item in items:
        found = by_id[item["id"]]["problems"] or []
        if item["check"]:
            key = f"{item['component']}/{item['check']}"
            recall[key][0] += item["check"] in found
            recall[key][1] += 1
            extra += bool(set(found) - {item["check"]})
        else:
            clean[item["component"]][0] += not found and not by_id[item["id"]]["error"]
            clean[item["component"]][1] += 1
    hits, planted = sum(v[0] for v in recall.values()), sum(v[1] for v in recall.values())
    ok, cleans = sum(v[0] for v in clean.values()), sum(v[1] for v in clean.values())
    seconds = sorted(r["seconds"] for r in results)
    return {
        "recall": f"{hits}/{planted}",
        "clean_accuracy": f"{ok}/{cleans}",
        "planted_with_extra_findings": extra,
        "errors": sum(bool(r["error"]) for r in results),
        "median_seconds": seconds[len(seconds) // 2] if seconds else None,
        "recall_by_check": {k: f"{a}/{b}" for k, (a, b) in sorted(recall.items())},
        "clean_by_component": {k: f"{a}/{b}" for k, (a, b) in sorted(clean.items())},
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--split", choices=("test", "dev"), default="dev")
    parser.add_argument("--systems", nargs="+", default=["nano"])
    parser.add_argument("--limit", type=int, help="Only the first N scored examples (for a quick look)")
    parser.add_argument("--probe", action="store_true", help="Only check (and download) Chrome's model")
    parser.add_argument("--prompt", choices=tuple(VARIANTS), default="per-check", help="How the answer is asked for")
    parser.add_argument(
        "--examples",
        action="store_true",
        help="Put the worked examples (eval/guidance/rag-examples.json) in the prompt",
    )
    parser.add_argument("--temperature", type=float, default=0.0, help="Local models only (Nano's can't be set)")
    parser.add_argument("--no-schema", action="store_true", help="Don't constrain the answer to the JSON schema")
    parser.add_argument("--votes", type=int, default=1, help="Ask each example N times and keep majority problems")
    parser.add_argument("--ollama", default="http://localhost:11434")
    parser.add_argument("--lmstudio", default="http://localhost:1234")
    args = parser.parse_args()
    if args.probe:
        with Nano():
            return

    items = [
        i for i in json.loads((GENERATED_DIR / f"components-{args.split}.json").read_text())["items"] if i["valid"]
    ]
    items = items[: args.limit] if args.limit else items
    BASELINES_DIR.mkdir(exist_ok=True)
    for name in args.systems:
        print(f"\n{name} ({args.prompt}) on {len(items)} judge-confirmed {args.split} examples", flush=True)
        system = (
            Nano()
            if name == "nano"
            else Local(
                name if ":" in name else f"ollama:{name}",
                args.ollama,
                args.lmstudio,
                temperature=args.temperature,
                constrained=not args.no_schema,
            )
        )
        with system as running:
            examples = load_examples() if args.examples else None
            results = run(running, items, args.prompt, args.votes, examples)
            sampling = running.sampling
        summary = score(items, results)
        print(f"Sampling: {sampling}")
        print(json.dumps(summary, indent=2))
        slug = re.sub(r"[^a-z0-9.]+", "-", name.lower()).strip("-")
        suffix = (
            f"-{args.prompt}"
            + ("-examples" if args.examples else "")
            + (f"-t{args.temperature:g}" if args.temperature else "")
            + ("-noschema" if args.no_schema else "")
            + (f"-vote{args.votes}" if args.votes > 1 else "")
        )
        out = BASELINES_DIR / f"rag-{args.split}-{slug}{suffix}.json"
        out.write_text(
            json.dumps(
                {
                    "system": name,
                    "split": args.split,
                    "prompt": args.prompt,
                    "votes": args.votes,
                    "examples": args.examples,
                    "sampling": sampling,
                    "summary": summary,
                    "results": results,
                },
                indent=2,
            )
            + "\n"
        )
        print(f"Wrote {out}")


if __name__ == "__main__":
    main()
