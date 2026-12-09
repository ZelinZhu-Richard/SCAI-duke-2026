"""
Metrics Calculation Script
Calculates CER, intent accuracy and disparity index for ASR equity evaluation.

All statistics come from ``equity_core.evaluate`` (the same summary visualize.py draws),
so the JSON and the charts cannot disagree. Existing JSON keys keep their original meaning;
``schema_version``, ``evaluation_metadata``, ``ci95`` and ``normalization_transitions`` are
additive.

Usage:
    python scripts/calculate_metrics.py --input results/intents.csv --output results/metrics.json
"""

import argparse
import json
from pathlib import Path

import pandas as pd

try:
    import equity_core as ec
    from _python_version_check import ensure_python_3_12_12
except ModuleNotFoundError:
    from scripts import equity_core as ec
    from scripts._python_version_check import ensure_python_3_12_12

# Re-exported for backward compatibility with code that imported it from here.
calculate_cer = ec.cer


def compute_cer_by_group(df):
    """Legacy CER table (fractions). Unevaluable rows (missing reference) are excluded."""
    if "cer" not in df.columns:
        df["cer"] = [ec.cer(r, h) for r, h in zip(df["true_transcript"], df["transcribed_text"])]
    table = df.groupby("accent_group").agg(
        cer_mean=("cer", "mean"), cer_std=("cer", "std"), cer_min=("cer", "min"),
        cer_max=("cer", "max"), sample_count=("filename", "count"),
    ).round(4)
    print("\nCER by Accent Group:")
    print(table)
    return table


def compute_intent_accuracy(df, correctness_col="intent_correct"):
    """Legacy accuracy table: accuracy / error_rate in percent, on whatever population is passed."""
    t = df.groupby("accent_group")[correctness_col].agg(["mean", "sum", "count"])
    t.columns = ["accuracy", "correct_count", "total"]
    t["accuracy"] = (t["accuracy"] * 100).round(2)
    t["error_rate"] = (100 - t["accuracy"]).round(2)
    t["correct_count"] = t["correct_count"].astype(int)
    print(f"\nIntent accuracy ({correctness_col}):")
    print(t)
    return t


def compute_disparity_index(df, baseline_group="US", correctness_col="intent_correct"):
    """Legacy disparity table: Jeffreys-smoothed error rate (%) and ratio vs. baseline.

    Raises MissingBaselineError instead of silently switching reference group.
    """
    grouped = df.groupby("accent_group")[correctness_col].agg(["sum", "count"])
    if baseline_group not in grouped.index:
        raise ec.MissingBaselineError(
            f"Reference group '{baseline_group}' has no rows in this population. "
            f"Available: {', '.join(grouped.index)}"
        )
    errors = grouped["count"] - grouped["sum"]
    out = pd.DataFrame({"error_rate": ec.jeffreys_error_rate(errors, grouped["count"]) * 100},
                       index=grouped.index)
    out["disparity_index"] = (out["error_rate"] / out.at[baseline_group, "error_rate"]).round(2)
    print(f"\nDisparity index ({correctness_col}, baseline {baseline_group}):")
    print(out)
    return out


def find_failure_examples(df, num_examples=5):
    """Print illustrative failures (wrong intent, CER > 20%) and successes (CER < 10%)."""
    scored = df[df["cer"].notna()]
    failures = scored[~scored["intent_correct"] & (scored["cer"] > 0.2)] \
        .sort_values("cer", ascending=False).head(num_examples)
    successes = scored[scored["intent_correct"] & (scored["cer"] < 0.1)].head(num_examples)

    for title, rows, mark in (("FAILURE EXAMPLES (high CER, wrong intent)", failures, "❌"),
                              ("SUCCESS EXAMPLES (low CER, correct intent)", successes, "✅")):
        print(f"\n{'=' * 70}\n{title}\n{'=' * 70}")
        if rows.empty:
            print("  (none)")
        for _, r in rows.iterrows():
            print(f"\nFile: {r['filename']} ({r['accent_group']})")
            print(f"  True:     '{r['true_transcript']}'")
            print(f"  Whisper:  '{r['transcribed_text']}'")
            print(f"  Intent:   {r['true_intent']} → {r['predicted_intent']} {mark}")
            print(f"  CER:      {r['cer']:.1%}")
    return failures, successes


def build_metrics(df, baseline="US", seed=ec.DEFAULT_SEED):
    """Return the full metrics dict (legacy keys + additive v1.1 blocks)."""
    ev = ec.evaluate(df, baseline=baseline, seed=seed)
    data = ev.samples
    has_after = "intent_correct_after" in data.columns

    metrics = {
        "cer_by_group": compute_cer_by_group(data).to_dict(),
        # Legacy semantics: full population, 'unknown'→'unknown' counts as correct.
        "accuracy_by_group": compute_intent_accuracy(data, "intent_correct").to_dict(),
        "disparity_index": compute_disparity_index(data, baseline, "intent_correct").to_dict(),
    }
    if has_after:
        metrics["accuracy_by_group_after"] = compute_intent_accuracy(data, "intent_correct_after").to_dict()
        metrics["disparity_index_after"] = compute_disparity_index(data, baseline, "intent_correct_after").to_dict()

    known = data[data["known_intent"]]
    if len(known):
        # Accuracy does not depend on the reference group: emit it whenever labels exist.
        metrics["known_accuracy_by_group"] = compute_intent_accuracy(known, "intent_correct").to_dict()
        if has_after:
            metrics["known_accuracy_by_group_after"] = compute_intent_accuracy(known, "intent_correct_after").to_dict()
        # Disparity needs labeled rows in the reference group.
        if ev.metadata["baseline_has_labeled_intents"]:
            metrics["known_disparity_index"] = compute_disparity_index(known, baseline, "intent_correct").to_dict()
            if has_after:
                metrics["known_disparity_index_after"] = compute_disparity_index(
                    known, baseline, "intent_correct_after").to_dict()

    metrics["schema_version"] = ec.SCHEMA_VERSION
    metrics["evaluation_metadata"] = ev.metadata
    metrics["ci95"] = ec.ci95_block(ev)
    metrics["normalization_transitions"] = ev.transitions
    return ec.to_jsonable(metrics), ev


def save_metrics_json(metrics, output_path):
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(metrics, f, indent=2, allow_nan=False)
    print(f"\n✅ Metrics saved to: {output_path}")


def main():
    ensure_python_3_12_12()
    parser = argparse.ArgumentParser(description="Calculate equity metrics for ASR benchmark")
    parser.add_argument("--input", default="results/intents.csv", help="Input CSV with intent classification results")
    parser.add_argument("--output", default="results/metrics.json", help="Output JSON file for metrics")
    parser.add_argument("--baseline", default="US", help="Reference accent group for disparity")
    parser.add_argument("--seed", type=int, default=ec.DEFAULT_SEED, help="Random seed for resampling")
    args = parser.parse_args()

    print(f"\n{'=' * 70}\nASR Equity Metrics Calculation\n{'=' * 70}")
    print(f"Input: {args.input}\nOutput: {args.output}")
    df = pd.read_csv(args.input)
    print(f"\nLoaded {len(df)} samples")

    try:
        metrics, ev = build_metrics(df, args.baseline, args.seed)
    except ec.MissingBaselineError as exc:
        raise SystemExit(f"❌ {exc}")

    find_failure_examples(ev.samples)
    save_metrics_json(metrics, args.output)

    m, t = ev.metadata, ev.transitions
    print(f"\n{'=' * 70}\nSUMMARY (exploratory; see evaluation_metadata.assumptions)\n{'=' * 70}")
    print(f"Samples: {m['total_samples']} across {m['accent_groups']} groups "
          f"({m['cer_unevaluable_samples']} unevaluable for CER)")
    if pd.isna(m["overall_cer_macro"]):
        print("CER: N/A (no evaluable reference transcripts)")
    else:
        print(f"CER: macro mean {m['overall_cer_macro']:.1%}, corpus {m['overall_cer_corpus']:.1%}")
    print(f"Intent label coverage: {m['known_intent_samples']}/{m['total_samples']} "
          f"({m['intent_label_coverage']:.0%})")
    for grp, r in ev.groups.iterrows():
        acc = "N/A (0 labeled)" if r["n_known"] == 0 else f"{r['accuracy']:.0%} of {r['n_known']}"
        cer_txt = ("N/A (no evaluable references)" if pd.isna(r["cer_mean"]) else
                   f"{r['cer_mean']:6.1%} [{r['cer_ci_low']:.1%}, {r['cer_ci_high']:.1%}]")
        print(f"  {grp:10s} CER {cer_txt}  intent {acc}")
    if t["available"]:
        print(f"Normalization (paired, n={t['n']}): I→C {t['incorrect_to_correct']}, "
              f"C→I {t['correct_to_incorrect']}, C→C {t['correct_to_correct']}, "
              f"I→I {t['incorrect_to_incorrect']}")


if __name__ == "__main__":
    main()
