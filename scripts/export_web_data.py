"""
Export the data behind the EqualVoice web scorecard (web/index.html).

Every number comes from ``equity_core.evaluate`` — the same function that writes
``metrics.json`` and draws the matplotlib charts — so the web page cannot disagree with them.

Usage:
    python scripts/export_web_data.py --input results/intents.csv --output web/data.json
"""

from __future__ import annotations

import argparse
import difflib
import json
import re
from pathlib import Path

import pandas as pd

try:
    import equity_core as ec
except ModuleNotFoundError:
    from scripts import equity_core as ec

_TOKEN = re.compile(r"[\w']+")


def tokens(text) -> list[str]:
    """Lowercase word tokens with punctuation removed (display-level normalization)."""
    if ec._is_missing(text):
        return []
    return _TOKEN.findall(str(text).lower().replace("’", "'"))


def word_diff(reference, hypothesis) -> list[list[str]]:
    """Word-level alignment of reference vs. what the ASR heard.

    Returns a list of ``[op, ref_text, hyp_text]`` where ``op`` is one of
    ``equal``, ``replace``, ``delete`` (in reference only) or ``insert`` (heard only).
    """
    ref, hyp = tokens(reference), tokens(hypothesis)
    ops = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(a=ref, b=hyp, autojunk=False).get_opcodes():
        ops.append([op, " ".join(ref[i1:i2]), " ".join(hyp[j1:j2])])
    return ops


def build_payload(df: pd.DataFrame, baseline: str = "US", seed: int = ec.DEFAULT_SEED) -> dict:
    ev = ec.evaluate(df, baseline=baseline, seed=seed)
    meta = ev.metadata
    groups = []
    for name, row in ev.groups.iterrows():
        groups.append({
            "name": name,
            "color": ec.group_color(name),
            "is_baseline": bool(row["is_baseline"]),
            "n": row["n"],
            "cer_mean": row["cer_mean"],
            "cer_ci": [row["cer_ci_low"], row["cer_ci_high"]],
            "corpus_cer": row["corpus_cer"],
            "n_known": row["n_known"],
            "accuracy": row["accuracy"],
            "accuracy_ci": [row["accuracy_ci_low"], row["accuracy_ci_high"]],
            "disparity": row["disparity"],
            "disparity_cri": [row["disparity_cri_low"], row["disparity_cri_high"]],
        })

    overall_lo, overall_hi = ec.bootstrap_mean_ci(ev.samples["cer"], seed=seed)
    samples = []
    for _, r in ev.samples.iterrows():
        samples.append({
            "file": r.get("filename"),
            "group": r["accent_group"],
            "reference": None if ec._is_missing(r["true_transcript"]) else str(r["true_transcript"]),
            "heard": None if ec._is_missing(r["transcribed_text"]) else str(r["transcribed_text"]),
            "cer": r["cer"],
            "known_intent": bool(r["known_intent"]),
            "true_intent": None if ec._is_missing(r.get("true_intent")) else r.get("true_intent"),
            "predicted_intent": None if ec._is_missing(r.get("predicted_intent")) else r.get("predicted_intent"),
            "diff": word_diff(r["true_transcript"], r["transcribed_text"]),
        })
    samples.sort(key=lambda s: (-(s["cer"] if s["cer"] == s["cer"] else -1), s["file"] or ""))

    highest = ev.groups["cer_mean"].idxmax()
    return ec.to_jsonable({
        "schema_version": ec.SCHEMA_VERSION,
        "baseline": baseline,
        "kpis": {
            "total_samples": meta["total_samples"],
            "cer_unevaluable": meta["cer_unevaluable_samples"],
            "accent_groups": meta["accent_groups"],
            "samples_per_group": sorted({int(n) for n in ev.groups["n"]}),
            "overall_cer": meta["overall_cer_macro"],
            "overall_cer_ci": [overall_lo, overall_hi],
            "overall_cer_corpus": meta["overall_cer_corpus"],
            "known_intent": meta["known_intent_samples"],
            "intent_coverage": meta["intent_label_coverage"],
        },
        "highest_cer_group": highest,
        "groups": groups,
        "transitions": ev.transitions,
        "samples": samples,
        "methodology": {
            "cer_interval": meta["cer_interval"],
            "rate_interval": meta["rate_interval"],
            "disparity_interval": meta["disparity_interval"],
            "seed": seed,
            "assumptions": meta["assumptions"],
        },
    })


def main() -> None:
    parser = argparse.ArgumentParser(description="Export EqualVoice web scorecard data")
    parser.add_argument("--input", default="results/intents.csv")
    parser.add_argument("--output", default="web/data.json")
    parser.add_argument("--baseline", default="US")
    parser.add_argument("--seed", type=int, default=ec.DEFAULT_SEED)
    args = parser.parse_args()

    payload = build_payload(pd.read_csv(args.input), baseline=args.baseline, seed=args.seed)
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {out} ({len(payload['samples'])} samples, {len(payload['groups'])} groups)")


if __name__ == "__main__":
    main()
