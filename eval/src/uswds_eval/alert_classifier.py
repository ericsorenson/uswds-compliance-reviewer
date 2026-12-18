"""Baseline for `alert-wrong-severity` with no LLM: a text classifier that predicts an alert's type (D21, option 5).

Historical (D21): produced baselines/alert-classifier-dev.json. Not part of the current pipeline
(docs/DEPLOYMENT.md).

Trained on real alerts from training-split sites, using the type each site gave the alert as the label. Those
labels are noisy (some real alerts have the wrong type, which is the point of the issue), but most are right.
Sister-site copies of the same text are kept once.

The classifier flags an alert as `alert-wrong-severity` when it gives the styled type a probability below a
threshold. Scored against the student's labels: a flag on an alert labeled "wrong" is a hit, a flag on one
labeled "correct" is a false positive, and "acceptable" alerts count either way (EXPECTATIONS.md).

Usage (from eval/):
    uv run alert-classifier          # cross-validate on train, then score on dev
Writes baselines/alert-classifier-dev.json. Scores the dev split only.
"""

import json
import re
from collections import Counter
from html.parser import HTMLParser

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold, cross_val_predict
from sklearn.pipeline import make_pipeline

from .alerts import ALERTS_JSON, TYPES, _normalize
from .label import LABELS_JSON, load_labels
from .paths import BASELINES_DIR, EVAL_DIR

THRESHOLDS = (0.1, 0.2, 0.3, 0.4, 0.5)
_SKIP = {"script", "style", "svg", "noscript"}


class _Text(HTMLParser):
    """Visible words only: icon markup (SVG titles) and scripts are skipped, since they can name the type."""

    def __init__(self) -> None:
        super().__init__()
        self.words: list[str] = []
        self.depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in _SKIP:
            self.depth += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in _SKIP and self.depth:
            self.depth -= 1

    def handle_data(self, data: str) -> None:
        if not self.depth:
            self.words.append(data)


def alert_text(alert: dict) -> str:
    parser = _Text()
    parser.feed(alert["html"])
    body = re.sub(r"\s+", " ", " ".join(parser.words)).strip()
    return f"{alert['heading'] or ''} {body}".strip()


def training_set(alerts: list[dict]) -> list[dict]:
    seen: set[str] = set()
    rows = []
    for alert in alerts:
        if alert["split"] != "train" or not alert["usable"] or alert["type"] not in TYPES:
            continue
        key = _normalize(alert_text(alert))
        if key and key not in seen:
            seen.add(key)
            rows.append(alert)
    return rows


def make_model():
    return make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1),
        LogisticRegression(max_iter=2000, class_weight="balanced"),
    )


def main() -> None:
    alerts = json.loads(ALERTS_JSON.read_text())["alerts"]
    train = training_set(alerts)
    texts = [alert_text(a) for a in train]
    y = np.array([a["type"] for a in train])
    sites = [a["site"] for a in train]
    print(f"Training alerts: {len(train)} (after removing duplicate text), types {dict(Counter(y.tolist()))}")

    # Sanity check on train: cross-validation grouped by site, so a site's alerts never train and test together.
    folds = min(5, len(set(sites)))
    predicted = cross_val_predict(make_model(), texts, y, groups=sites, cv=GroupKFold(folds))
    majority = Counter(y).most_common(1)[0]
    print(
        f"Train cross-validation ({folds} folds by site): agrees with the site's type on "
        f"{(predicted == y).mean():.0%}; always guessing '{majority[0]}' would get {majority[1] / len(y):.0%}"
    )

    model = make_model().fit(texts, y)
    classes = list(model.classes_)
    labels = {k: v for k, v in load_labels(LABELS_JSON)["labels"].items() if v["split"] == "dev"}
    by_id = {a["id"]: a for a in alerts}
    rows = []
    for alert_id, label in sorted(labels.items()):
        alert = by_id[alert_id]
        probs = dict(zip(classes, model.predict_proba([alert_text(alert)])[0], strict=True))
        rows.append(
            {
                "alert_id": alert_id,
                "styled_type": alert["type"],
                "human_best": label["best_type"],
                "human_also": label["also_fits"],
                "human_outcome": label["outcome"],
                "predicted": max(probs, key=probs.get),
                "p_styled": round(float(probs.get(alert["type"], 0.0)), 3),
                "probs": {k: round(float(v), 3) for k, v in probs.items()},
            }
        )

    scorable = [r for r in rows if r["human_outcome"] in {"correct", "acceptable", "wrong"}]
    judged = [r for r in scorable if r["human_best"]]
    best_match = sum(r["predicted"] == r["human_best"] for r in judged)
    within = sum(r["predicted"] in {r["human_best"], *r["human_also"]} for r in judged)
    print(f"\nDev: {len(scorable)} scorable alerts, outcomes {dict(Counter(r['human_outcome'] for r in scorable))}")
    print(
        f"Predicted type = student's best fit: {best_match}/{len(judged)}; "
        f"within best or also-fits: {within}/{len(judged)}"
    )

    sweep = []
    wrong = [r for r in scorable if r["human_outcome"] == "wrong"]
    correct = [r for r in scorable if r["human_outcome"] == "correct"]
    print("\nFlag when P(styled type) < threshold:")
    print("| Threshold | Wrong caught | Correct flagged (false positives) |")
    print("|---|---|---|")
    for t in THRESHOLDS:
        hits = sum(r["p_styled"] < t for r in wrong)
        false_pos = sum(r["p_styled"] < t for r in correct)
        sweep.append(
            {
                "threshold": t,
                "wrong_caught": hits,
                "wrong": len(wrong),
                "false_positives": false_pos,
                "correct": len(correct),
            }
        )
        print(f"| {t} | {hits}/{len(wrong)} | {false_pos}/{len(correct)} |")

    BASELINES_DIR.mkdir(exist_ok=True)
    out = BASELINES_DIR / "alert-classifier-dev.json"
    out.write_text(
        json.dumps(
            {
                "system": "TF-IDF (1-2 grams) + logistic regression, trained on train-split alerts' styled types",
                "training_alerts": len(train),
                "training_types": dict(Counter(y.tolist())),
                "train_cv_agreement": round(float((predicted == y).mean()), 3),
                "dev_threshold_sweep": sweep,
                "dev_rows": rows,
            },
            indent=2,
        )
        + "\n"
    )
    print(f"\nWrote {out.relative_to(EVAL_DIR)}")


if __name__ == "__main__":
    main()
