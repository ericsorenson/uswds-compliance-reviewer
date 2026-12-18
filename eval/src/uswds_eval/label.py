"""Local labeling tool for real-world alerts (`alert-wrong-severity`, D19).

Historical (D19, D22): produced labels/alert-type.json. Not part of the current pipeline (docs/DEPLOYMENT.md).

Labeling is blind to the styled type: the labeler first sees the message as plain, unstyled content (classes,
inline styles and colors removed) with its page context, and picks the type the message *should* have, plus any
other types that would also be reasonable. Only after saving is the alert revealed as the site styled it. The
outcome is derived, not chosen, so the labeler is never anchored by the color or icon:

    styled type == best fit          -> correct     (clean: no finding expected)
    styled type in "also fits"       -> acceptable  (gray area: reporting it is neither rewarded nor penalized)
    styled type elsewhere            -> wrong       (expected finding: alert-wrong-severity)
    labeler marks "can't judge"      -> excluded    (e.g. an empty template, not a real message)
    alert has no type class          -> untyped     (out of scope for this issue)
    labeler marks "static content"   -> static-content (expected finding: alert-for-static-content; the type
                                        isn't scored, since a callout box has no right alert type)

Every judgment rests on the USWDS guidance (D23): the type on `alert/accessibility/2`, static content on
`alert/when-to-use/1` and `/2` (alerts are for system status and validation messages). Labels saved before
the static-content question existed are asked it in a separate pass (`--pass static`), recorded apart from
the type label, so answering it doesn't count as revising that label.

Time spent on each alert (while the tab is visible) is recorded, to size the labeling budget (O8).

Usage (from eval/):
    uv run label                  # label the test split at http://127.0.0.1:8765
    uv run label --split dev
    uv run label --split train --sample 40   # type-balanced sample, for checking teacher models
    uv run label --split test --pass static  # ask only the static-content question on labeled alerts
    uv run label --generated generated/alerts-batch1.json  # review generated examples blind (D21)
    uv run label --stats          # progress and timing only (never prints alert content or outcomes)
Labels are saved after every alert to labels/alert-type.json, so it's safe to stop and resume.
"""

import argparse
import hashlib
import html
import json
import mimetypes
import os
import statistics
import tempfile
import webbrowser
from datetime import UTC, datetime
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from .alerts import ALERTS_JSON, TYPES, _normalize
from .guidance import load_guidance
from .paths import EVAL_DIR, EXTENSION_DIR

LABELS_JSON = EVAL_DIR / "labels" / "alert-type.json"
UI_HTML = Path(__file__).with_name("label_ui.html")
GUIDANCE_IDS = ("alert/accessibility/2", "alert/accessibility/1")
ORDER_SEED = "uswds-label-2026-12-11"
# USWDS builds used to reveal an alert as the site styled it: 1.x for legacy markup, 3.x otherwise.
USWDS_DIST = {
    "v3": EXTENSION_DIR / "node_modules/@uswds/uswds/dist",
    "v1": EXTENSION_DIR / "node_modules/uswds-v1/dist",
}
OUTCOMES = ("correct", "acceptable", "wrong", "excluded", "untyped", "static-content")
STATIC_GUIDANCE_IDS = ("alert/when-to-use/1", "alert/when-to-use/2")


def outcome(styled: str | None, best: str | None, also: list[str], excluded: bool, static: bool = False) -> str:
    if static:
        return "static-content"
    if excluded:
        return "excluded"
    if styled not in TYPES:
        return "untyped"
    if styled == best:
        return "correct"
    return "acceptable" if styled in also else "wrong"


def _order(alert_id: str) -> str:
    return hashlib.sha256(f"{ORDER_SEED}:{alert_id}".encode()).hexdigest()


def load_alerts(split: str) -> list[dict]:
    alerts = json.loads(ALERTS_JSON.read_text())["alerts"]
    # A fixed shuffle, so neighbouring alerts from one site don't prime each other, and the order is reproducible.
    return sorted((a for a in alerts if a["split"] == split and a["usable"]), key=lambda a: _order(a["id"]))


def balanced_sample(alerts: list[dict], size: int) -> list[dict]:
    """A fixed, type-balanced sample: equal numbers of each styled type where available, duplicate text kept once.

    Used on the training split to check teacher models on the types real sites rarely show (error, success),
    which the info-heavy dev split can't test. The labeler still labels blind, so the balance reveals nothing
    about any one alert.
    """
    seen: set[str] = set()
    by_type: dict[str, list[dict]] = {t: [] for t in TYPES}
    for alert in alerts:  # already in the fixed shuffled order
        key = _normalize(alert["text"])
        if alert["type"] in by_type and key not in seen:
            seen.add(key)
            by_type[alert["type"]].append(alert)
    picked: list[dict] = []
    while len(picked) < size and any(by_type.values()):
        for pool in by_type.values():  # round robin, so a scarce type is used up before others dominate
            if pool and len(picked) < size:
                picked.append(pool.pop(0))
    return sorted(picked, key=lambda a: _order(a["id"]))


def load_labels(path: Path) -> dict:
    if path.exists():
        return json.loads(path.read_text())
    return {
        "description": "Human labels for alert-wrong-severity on real-world alerts. Written by `uv run label`; "
        "never by a model (D10).",
        "method": "Blind: the labeler picks the best-fitting type from unstyled content, then the styled type is "
        "revealed. Outcome is derived from the styled type and the label.",
        "guidance": list(GUIDANCE_IDS),
        "labels": {},
    }


def save_labels(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    data["labels"] = dict(sorted(data["labels"].items()))
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False, suffix=".tmp") as tmp:
        tmp.write(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    os.replace(tmp.name, path)


def _guidance(ids: tuple[str, ...] = GUIDANCE_IDS) -> list[dict]:
    """The labeling tool's alert guidance; defaults to the alert-type items."""
    return load_guidance(ids)


def generated_alerts(path: Path) -> list[dict]:
    """The review queue of a generated batch (`uv run alert-generate`), shaped like real alerts so the same
    blind labeling page can be used. The reviewer never sees the teacher's intended label."""
    items = json.loads(path.read_text())["items"]
    alerts = []
    for item in items:
        if not item.get("in_review"):
            continue
        text = item["text"]
        markup = (
            f'<div class="usa-alert usa-alert--{item["styled_type"]}"><div class="usa-alert__body">'
            f'<h4 class="usa-alert__heading">{html.escape(text["heading"])}</h4>'
            f'<p class="usa-alert__text">{html.escape(text["body"])}</p></div></div>'
        )
        alerts.append(
            {
                "id": item["id"],
                "site": "Generated example",
                "kind": "alert",
                "type": item["styled_type"],
                "legacy_markup": False,
                "hidden": False,
                "heading": text["heading"],
                "html": markup,
                "html_truncated": False,
                "page_title": text["page_title"],
                "preceding_heading": text["preceding_heading"],
                "pages": [],
            }
        )
    return sorted(alerts, key=lambda a: _order(a["id"]))


def make_handler(
    split: str,
    labels_path: Path,
    labeler: str,
    sample: int | None = None,
    mode: str = "label",
    alerts: list[dict] | None = None,
):
    alerts = alerts if alerts is not None else load_alerts(split)
    if sample:
        alerts = balanced_sample(alerts, sample)
    if mode == "static":  # only alerts that already have a type label
        labeled = load_labels(labels_path)["labels"]
        alerts = [a for a in alerts if a["id"] in labeled]
    by_id = {a["id"]: a for a in alerts}
    fields = (
        "id",
        "site",
        "kind",
        "type",
        "legacy_markup",
        "hidden",
        "heading",
        "html",
        "html_truncated",
        "page_title",
        "preceding_heading",
        "pages",
    )

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args) -> None:  # keep the terminal quiet
            pass

        def _send(self, status: int, body: bytes, content_type: str) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def _json(self, status: int, payload: object) -> None:
            self._send(status, json.dumps(payload, ensure_ascii=False).encode(), "application/json")

        def do_GET(self) -> None:
            path = self.path.split("?", 1)[0]
            if path == "/":
                self._send(HTTPStatus.OK, UI_HTML.read_bytes(), "text/html; charset=utf-8")
            elif path == "/api/session":
                labels = load_labels(labels_path)["labels"]
                self._json(
                    HTTPStatus.OK,
                    {
                        "split": split,
                        "mode": mode,
                        "labeler": labeler,
                        "types": TYPES,
                        "guidance": _guidance(),
                        "static_guidance": _guidance(STATIC_GUIDANCE_IDS),
                        "alerts": [{k: a[k] for k in fields} for a in alerts],
                        "labels": {k: v for k, v in labels.items() if k in by_id},
                    },
                )
            elif path.startswith("/uswds/"):
                self._static(path)
            else:
                self._send(HTTPStatus.NOT_FOUND, b"Not found", "text/plain")

        def _static(self, path: str) -> None:
            _, _, version, rest = path.split("/", 3) if path.count("/") >= 3 else ("", "", "", "")
            root = USWDS_DIST.get(version)
            target = (root / rest).resolve() if root else None
            if not target or not target.is_file() or not target.is_relative_to(root.resolve()):
                self._send(HTTPStatus.NOT_FOUND, b"Not found", "text/plain")
                return
            content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
            self._send(HTTPStatus.OK, target.read_bytes(), content_type)

        def do_POST(self) -> None:
            if self.path == "/api/static":
                self._static_pass()
                return
            if self.path != "/api/label":
                self._send(HTTPStatus.NOT_FOUND, b"Not found", "text/plain")
                return
            try:
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
                label = self._validate(body)
            except (ValueError, KeyError, TypeError) as error:
                self._json(HTTPStatus.BAD_REQUEST, {"error": str(error)})
                return
            data = load_labels(labels_path)
            previous = data["labels"].get(label["alert_id"])
            if previous:  # re-labeled after the styled type was revealed: no longer blind
                label["revised_after_reveal"] = True
                label["seconds"] = round(previous["seconds"] + label["seconds"], 1)
            data["labels"][label["alert_id"]] = label
            save_labels(labels_path, data)
            self._json(HTTPStatus.OK, label)

        def _static_pass(self) -> None:
            """Records only the static-content answer on an existing label (labels made before the question)."""
            try:
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
                alert_id = by_id[body["alert_id"]]["id"]
                static = bool(body["static_content"])
                seconds = round(float(body["seconds"]), 1)
            except (ValueError, KeyError, TypeError) as error:
                self._json(HTTPStatus.BAD_REQUEST, {"error": str(error)})
                return
            data = load_labels(labels_path)
            label = data["labels"].get(alert_id)
            if not label:
                self._json(HTTPStatus.BAD_REQUEST, {"error": "label the alert's type first"})
                return
            label.setdefault("type_outcome", label["outcome"])
            label["static_content"] = static
            label["outcome"] = "static-content" if static else label["type_outcome"]
            label["static_pass"] = {"seconds": seconds, "labeled_at": datetime.now(UTC).isoformat(timespec="seconds")}
            save_labels(labels_path, data)
            self._json(HTTPStatus.OK, label)

        def _validate(self, body: dict) -> dict:
            alert = by_id[body["alert_id"]]
            static = bool(body.get("static_content"))
            excluded = bool(body.get("excluded")) and not static
            best = None if excluded or static else body["best_type"]
            also = [] if excluded or static else sorted(set(body.get("also_fits") or []) - {best})
            if not excluded and not static and best not in TYPES:
                raise ValueError(f"best_type must be one of {TYPES}")
            if any(t not in TYPES for t in also):
                raise ValueError(f"also_fits must be drawn from {TYPES}")
            return {
                "alert_id": alert["id"],
                "split": split,
                "styled_type": alert["type"],
                "best_type": best,
                "also_fits": also,
                "excluded": excluded,
                "static_content": static,
                "type_outcome": None if static else outcome(alert["type"], best, also, excluded),
                "outcome": outcome(alert["type"], best, also, excluded, static),
                "note": str(body.get("note") or "").strip(),
                "seconds": round(float(body["seconds"]), 1),
                "labeler": labeler,
                "labeled_at": datetime.now(UTC).isoformat(timespec="seconds"),
                "revised_after_reveal": False,
            }

    return Handler


def stats(labels_path: Path) -> None:
    """Progress and timing per split. Outcomes and content are deliberately not printed."""
    labels = load_labels(labels_path)["labels"]
    for split in ("test", "dev", "train"):
        total = len(load_alerts(split))
        mine = [lab for lab in labels.values() if lab["split"] == split]
        if not mine:
            print(f"{split}: 0/{total} labeled")
            continue
        # Times recorded before the Dec 14 timer fix can include a sleeping laptop; those are flagged, not used.
        seconds = sorted(lab["seconds"] for lab in mine if "seconds_excluded" not in lab)
        revised = sum(lab["revised_after_reveal"] for lab in mine)
        stamps = sorted(datetime.fromisoformat(lab["labeled_at"]) for lab in mine)
        wall = (stamps[-1] - stamps[0]).total_seconds() / 60
        p90 = seconds[min(len(seconds) - 1, round(0.9 * (len(seconds) - 1)))]
        print(
            f"{split}: {len(mine)}/{total} labeled, median {statistics.median(seconds):.0f}s, p90 {p90:.0f}s, "
            f"active total {sum(seconds) / 60:.1f} min ({len(seconds)} timed), "
            f"first to last label {wall:.0f} min, revised after reveal: {revised}"
        )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--split", choices=("test", "dev", "train"), default="test")
    parser.add_argument(
        "--pass",
        dest="mode",
        choices=("label", "static"),
        default="label",
        help="static: ask only whether each already-labeled alert is static content",
    )
    parser.add_argument(
        "--generated",
        type=Path,
        help="Review a generated batch's queue blind, e.g. generated/alerts-batch1.json (labels go to labels/)",
    )
    parser.add_argument("--sample", type=int, help="Label a fixed, type-balanced sample of this size (train only)")
    parser.add_argument("--labels", type=Path, default=LABELS_JSON, help="Labels file (default: %(default)s)")
    parser.add_argument("--labeler", default="primary", help="Who is labeling (a name or role, not an email)")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-open", action="store_true", help="Don't open a browser")
    parser.add_argument("--stats", action="store_true", help="Print progress and timing, then exit")
    args = parser.parse_args()

    if args.stats:
        stats(args.labels)
        return
    if args.sample and args.split != "train":
        parser.error("--sample is only for the train split: test and dev are labeled in full")
    alerts = None
    if args.generated:
        alerts = generated_alerts(args.generated)
        args.split = "generated"
        if args.labels == LABELS_JSON:  # never mix reviews of generated examples into the real-alert labels
            args.labels = LABELS_JSON.with_name(f"generated-{args.generated.stem.removeprefix('alerts-')}.json")
    handler = make_handler(args.split, args.labels, args.labeler, args.sample, args.mode, alerts)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    url = f"http://127.0.0.1:{args.port}/"
    scope = (
        f"a balanced sample of {args.sample} from the {args.split} split" if args.sample else f"the {args.split} split"
    )
    if args.mode == "static":
        scope = f"the static-content question on {scope}"
    if args.generated:
        scope = f"the review queue of {args.generated}"
    print(f"Labeling {scope} at {url} (Ctrl+C to stop). Labels: {args.labels}", flush=True)
    if not args.no_open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
