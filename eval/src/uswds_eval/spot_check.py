"""The owner's blind spot-check of generated component examples (D24): how often does the judge, and the planted
answer, agree with a person?

A fixed random sample (10 per component by default) is shown one at a time: the rendered component, its source,
the page title and nearest heading, and the component's checks with their USWDS guidance. The owner ticks the
problems they see (none ticked means none). The planted answer and the judge's answer are never shown.

Usage (from eval/):
    uv run spot-check --split test            # opens the page; answers go to labels/spot-check-test.json
    uv run spot-check --split test --score    # judge and planted answers against the owner's
"""

import argparse
import contextlib
import json
import random
import webbrowser
from collections import defaultdict
from datetime import UTC, datetime
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from .component_generate import checks_by_component, expected_problems
from .guidance import load_guidance
from .label import USWDS_DIST
from .paths import EVAL_DIR, GENERATED_DIR

UI_HTML = Path(__file__).with_name("spot_check_ui.html")
SEED = "uswds-spot-check-2026-12-16"
PER_COMPONENT = 10
SHOWN = ("id", "component", "page_title", "preceding_heading", "html")


def labels_path(split: str) -> Path:
    return EVAL_DIR / "labels" / f"spot-check-{split}.json"


def load_items(split: str) -> list[dict]:
    return json.loads((GENERATED_DIR / f"components-{split}.json").read_text())["items"]


def sample(items: list[dict], per_component: int = PER_COMPONENT) -> list[dict]:
    """A fixed random sample per component, valid and invalid alike, in a shuffled order. Seeded by example id,
    so examples added later don't change which ones were already picked."""
    by_component = defaultdict(list)
    for item in sorted(items, key=lambda i: i["id"]):
        by_component[item["component"]].append(item)
    picked = []
    for component, mine in sorted(by_component.items()):
        picked += random.Random(f"{SEED}-{component}").sample(mine, min(per_component, len(mine)))
    random.Random(SEED).shuffle(picked)
    return picked


def load_labels(path: Path) -> dict:
    return json.loads(path.read_text()) if path.exists() else {"labels": {}}


def make_handler(split: str, path: Path, labeler: str, per_component: int):
    shown = sample(load_items(split), per_component)
    by_id = {i["id"]: i for i in shown}
    checks = {
        component: [{"id": c["id"], "problem": c["problem"], "guidance": load_guidance(c["guidance"])} for c in mine]
        for component, mine in checks_by_component().items()
    }

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args) -> None:
            pass

        def _send(self, status: int, body: bytes, content_type: str) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self) -> None:
            route = self.path.split("?", 1)[0]
            if route == "/":
                self._send(HTTPStatus.OK, UI_HTML.read_bytes(), "text/html; charset=utf-8")
            elif route == "/api/session":
                session = {
                    "split": split,
                    "checks": checks,
                    "items": [{k: i[k] for k in SHOWN} for i in shown],
                    "labels": {k: v for k, v in load_labels(path)["labels"].items() if k in by_id},
                }
                self._send(HTTPStatus.OK, json.dumps(session, ensure_ascii=False).encode(), "application/json")
            elif route.startswith("/uswds/v3/"):
                root = USWDS_DIST["v3"].resolve()
                target = (root / route.removeprefix("/uswds/v3/")).resolve()
                if target.is_file() and target.is_relative_to(root):
                    kind = "text/css" if target.suffix == ".css" else "application/octet-stream"
                    self._send(HTTPStatus.OK, target.read_bytes(), kind)
                else:
                    self._send(HTTPStatus.NOT_FOUND, b"Not found", "text/plain")
            else:
                self._send(HTTPStatus.NOT_FOUND, b"Not found", "text/plain")

        def do_POST(self) -> None:
            if self.path != "/api/label":
                self._send(HTTPStatus.NOT_FOUND, b"Not found", "text/plain")
                return
            try:
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
                item = by_id[body["id"]]
                allowed = {c["id"] for c in checks[item["component"]]}
                problems = sorted(set(body["problems"]))
                if not set(problems) <= allowed:
                    raise ValueError("unknown check")
                label = {
                    "problems": problems,
                    "note": str(body.get("note", ""))[:500],
                    "seconds": round(float(body.get("seconds", 0)), 1),
                    "labeler": labeler,
                    "labeled_at": datetime.now(UTC).isoformat(timespec="seconds"),
                }
            except (ValueError, KeyError, TypeError) as error:
                self._send(HTTPStatus.BAD_REQUEST, json.dumps({"error": str(error)}).encode(), "application/json")
                return
            data = load_labels(path)
            data["labels"][item["id"]] = label
            path.parent.mkdir(exist_ok=True)
            path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
            self._send(HTTPStatus.OK, json.dumps(label).encode(), "application/json")

    return Handler


def score(split: str) -> None:
    items = {i["id"]: i for i in load_items(split)}
    labels = load_labels(labels_path(split))["labels"]
    # An example the judge never answered (it failed every attempt) can't be compared; none are in test.
    rows = [(items[k], v["problems"]) for k, v in labels.items() if k in items and items[k]["judge"]]
    if not rows:
        print("No spot-check answers yet.")
        return

    def agree(found: list[str], owner: list[str], item: dict) -> bool:
        # The question that matters for scoring: is the planted problem there (or, if clean, is nothing there)?
        if item["check"]:
            return (item["check"] in found) == (item["check"] in owner)
        return (not found) == (not owner)

    judge = sum(agree(i["judge"]["problems"], owner, i) for i, owner in rows)
    exact = sum(set(i["judge"]["problems"]) == set(owner) for i, owner in rows)
    planted = sum(agree(expected_problems(i), owner, i) for i, owner in rows)
    scored = [(i, o) for i, o in rows if i["valid"]]
    scored_ok = sum(agree(expected_problems(i), o, i) for i, o in scored)
    print(f"Spot-check of {split}: {len(rows)} examples answered by the owner")
    print(f"  Judge agrees with the owner on the planted question: {judge}/{len(rows)} (exact same set: {exact})")
    print(f"  Planted answer agrees with the owner: {planted}/{len(rows)}")
    print(f"  Among examples used in scoring (judge-confirmed): owner agrees on {scored_ok}/{len(scored)}")
    by_component = defaultdict(lambda: [0, 0])
    for i, owner in rows:
        by_component[i["component"]][0] += agree(i["judge"]["problems"], owner, i)
        by_component[i["component"]][1] += 1
    for component, (ok, n) in sorted(by_component.items()):
        print(f"    {component:<10} judge agrees {ok}/{n}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--split", choices=("test", "dev"), default="test")
    parser.add_argument("--labeler", default="owner")
    parser.add_argument("--per-component", type=int, default=PER_COMPONENT)
    parser.add_argument("--port", type=int, default=8798)
    parser.add_argument("--no-open", action="store_true")
    parser.add_argument("--score", action="store_true")
    args = parser.parse_args()
    if args.score:
        score(args.split)
        return
    path = labels_path(args.split)
    server = ThreadingHTTPServer(
        ("127.0.0.1", args.port), make_handler(args.split, path, args.labeler, args.per_component)
    )
    url = f"http://127.0.0.1:{args.port}/"
    print(f"Spot-checking the {args.split} examples at {url} (Ctrl+C to stop). Answers: {path}", flush=True)
    if not args.no_open:
        webbrowser.open(url)
    with contextlib.suppress(KeyboardInterrupt):
        server.serve_forever()


if __name__ == "__main__":
    main()
