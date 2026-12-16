"""Export the final datasets fed to each model (features, labels, train/test split) for inspection.

Usage (from backend/):  python -m scripts.export_model_datasets
Writes docs/results/model_datasets/. Needs data/real/ downloaded (scripts.fetch_real_data).
"""

from __future__ import annotations

import csv
import gzip
import json
import os
from collections import Counter
from pathlib import Path

from app.restructuring import classifier as clf
from app.restructuring import competition as comp
from app.restructuring.taxonomy import CAPABILITY_KEYS

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "docs" / "results" / "model_datasets"
LABELLED = REPO / "data" / "annotations" / "india_wb_notice_lines.csv"


def export_classifier() -> dict:
    cpv_texts, cpv_labels, cpv_codes = clf.load_cpv()
    gold_texts, gold_labels = clf.load_gold()
    weight = float(os.environ.get("TS_GOLD_WEIGHT", "8"))
    with open(OUT / "classifier_train.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["source", "cpv_code", "raw_text", "model_input_text", "label", "sample_weight"])
        for t, l, c in zip(cpv_texts, cpv_labels, cpv_codes):
            w.writerow(["CPV 2008", c, t, clf.model_text(t), l, 1.0])
        for t, l in zip(gold_texts, gold_labels):
            w.writerow(["Indian notice line (hand-labelled, train half)", "", t, clf.model_text(t), l, weight])

    rows = [r for r in csv.DictReader(open(LABELLED, encoding="utf-8")) if r["split"] == "test"]
    scope = [r for r in rows if r["label"] != "NOT_SCOPE"]
    preds = clf.classify([r["text"] for r in scope])
    with open(OUT / "classifier_test.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["notice_id", "text", "true_label", "predicted_label", "confidence", "correct"])
        for r, (p, conf, _, _) in zip(scope, preds):
            w.writerow([r["notice_id"], r["text"], r["label"], p, round(conf, 3), int(p == r["label"])])

    model = clf.load_model()
    feats = dict(model.named_steps["features"].transformer_list)
    n_word, n_char = len(feats["word"].vocabulary_), len(feats["char"].vocabulary_)
    return {
        "model": "capability classifier: TF-IDF (word 1-2-grams + char_wb 3-5-grams) -> multinomial logistic regression (C=8, balanced)",
        "input": "one text line (lead-in phrases like 'Providing and installation of' stripped)",
        "output": f"one of {len(CAPABILITY_KEYS)} capability classes",
        "features": {"word_ngram_tfidf": n_word, "char_ngram_tfidf": n_char, "total": n_word + n_char},
        "train_rows": {"cpv": len(cpv_texts), "indian_labelled": len(gold_texts), "indian_sample_weight": weight},
        "test_rows": {"indian_scope_lines": len(scope), "notices": len({r['notice_id'] for r in rows})},
        "train_label_counts": dict(Counter(cpv_labels + gold_labels)),
        "test_label_counts": dict(Counter(r["label"] for r in scope)),
        "test_accuracy": round(sum(p[0] == r["label"] for p, r in zip(preds, scope)) / len(scope), 3),
    }


def export_competition() -> dict:
    lots = comp.load_lots()
    path = OUT / "competition_dataset.csv.gz"
    header = ["year", "split", "value_inr_cr", "log10_value_inr_cr", "capability", "target_n_bids"] + [f"cap_{k}" for k in CAPABILITY_KEYS]
    preview = []
    with gzip.open(path, "wt", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(header)
        for r in lots:
            split = "train" if r["year"] <= 2021 else "test"
            row = [r["year"], split, round(10 ** r["log_v"], 6), round(r["log_v"], 5), r["cap"], int(r["n"])] + \
                  [int(r["cap"] == k) for k in CAPABILITY_KEYS]
            w.writerow(row)
            if len(preview) < 300 and (split == "test") == (len(preview) >= 150):
                preview.append(row)
    with open(OUT / "competition_dataset_preview.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(header)
        w.writerows(preview)
    tr = [r for r in lots if r["year"] <= 2021]
    te = [r for r in lots if r["year"] >= 2022]
    return {
        "model": "competition model: HistGradientBoostingRegressor, Poisson loss (max_iter 300, lr 0.06, 31 leaves, min 80 per leaf)",
        "input_features": 1 + len(CAPABILITY_KEYS),
        "feature_columns": ["log10_value_inr_cr"] + [f"cap_{k}" for k in CAPABILITY_KEYS],
        "target": "number of bids received on the lot",
        "rows": len(lots), "train_rows": len(tr), "test_rows": len(te),
        "split": "by time: train = lots from 2019-2021, test = lots from 2022 onwards",
        "mean_bids": {"train": round(sum(r["n"] for r in tr) / len(tr), 3), "test": round(sum(r["n"] for r in te) / len(te), 3)},
        "years": dict(sorted(Counter(r["year"] for r in lots).items())),
        "metrics": (comp.model_card() or {}).get("metrics"),
    }


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    summary = {"capability_classifier": export_classifier(), "competition_model": export_competition()}
    (OUT / "SUMMARY.json").write_text(json.dumps(summary, indent=1))
    print(json.dumps(summary, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
