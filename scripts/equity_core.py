"""
equity_core — the single statistical core shared by calculate_metrics.py and visualize.py.

Every number that appears in ``metrics.json`` and every number drawn on a chart comes
from :func:`evaluate`, so the two outputs cannot disagree.

Methodology (also recorded in the JSON ``evaluation_metadata`` block):

* **CER** — character-level Levenshtein distance / reference length, per utterance.
  Rows with a missing or empty reference are *unevaluable* (NaN) and excluded, not scored
  as 100% error. An empty prediction against a valid reference scores 1.0. Insertions may
  push CER above 1.0 and are preserved. Group CER is the utterance-level (macro) mean with
  a 95% percentile-bootstrap **confidence** interval. Corpus-level CER
  (Σ edits / Σ reference chars) is reported alongside.
* **Intent accuracy** — computed only on rows with a known ground-truth intent
  (``true_intent`` not missing and not ``"unknown"``), with Wilson 95% **confidence**
  intervals. Groups with no labeled rows report ``null`` — never a fallback population.
* **Disparity** — Jeffreys-smoothed error ratio vs. the reference group,
  ``((e_g + .5)/(n_g + 1)) / ((e_b + .5)/(n_b + 1))``, with a 95% **credible** interval from
  independent Beta(e + .5, n − e + .5) posterior draws. Unavailable (``null``) when either
  the group or the reference group has zero labeled rows.
* **Assumption** — utterances are treated as independent. If several recordings share a
  speaker, intervals are too narrow; a speaker-level cluster bootstrap is future work.
"""

from __future__ import annotations

import hashlib
import math
from dataclasses import dataclass, field
from typing import Any

import Levenshtein
import numpy as np
import pandas as pd

SCHEMA_VERSION = "1.1"
DEFAULT_SEED = 42
INTERVAL_LEVEL = 0.95
_Z = 1.959963984540054  # two-sided 95% normal quantile

# Fixed identity colors, keyed by group name, so a group looks the same in every chart and
# every subset. The reference group is marked with an outline, never with a different color.
GROUP_COLORS: dict[str, str] = {
    "US": "#2563EB",        # blue
    "Canadian": "#0D9488",  # teal
    "England": "#7C3AED",   # violet
    "India": "#C26A27",     # amber
    "African": "#BE185D",   # raspberry
}
_FALLBACK_COLORS = ("#0369A1", "#65A30D", "#B45309", "#4F46E5", "#0F766E", "#9D174D")


class MissingBaselineError(ValueError):
    """Raised when the requested reference group is absent from the data."""


# --------------------------------------------------------------------------- basic metrics

def _is_missing(value: Any) -> bool:
    return value is None or (isinstance(value, float) and math.isnan(value)) or value is pd.NA


def cer(reference: Any, hypothesis: Any) -> float:
    """Utterance CER. NaN when the reference is missing/empty (unevaluable)."""
    if _is_missing(reference):
        return float("nan")
    ref = str(reference).strip().lower()
    if not ref:
        return float("nan")
    hyp = "" if _is_missing(hypothesis) else str(hypothesis).strip().lower()
    return Levenshtein.distance(ref, hyp) / len(ref)


def add_cer(df: pd.DataFrame) -> pd.DataFrame:
    """Return a copy with ``cer`` and ``ref_chars`` columns (recomputed from transcripts)."""
    out = df.copy()
    refs = out["true_transcript"].tolist()
    hyps = out["transcribed_text"].tolist()
    out["cer"] = [cer(r, h) for r, h in zip(refs, hyps)]
    out["ref_chars"] = [
        np.nan if _is_missing(r) or not str(r).strip() else len(str(r).strip()) for r in refs
    ]
    return out


def corpus_cer(df: pd.DataFrame) -> float:
    valid = df.dropna(subset=["cer", "ref_chars"])
    chars = valid["ref_chars"].sum()
    return float((valid["cer"] * valid["ref_chars"]).sum() / chars) if chars else float("nan")


def coerce_bool(series: pd.Series) -> pd.Series:
    """Strict bool conversion for columns that may be bool, numeric or strings."""
    if pd.api.types.is_bool_dtype(series):
        return series
    lowered = series.astype(str).str.strip().str.lower()
    mapping = {"true": True, "1": True, "yes": True, "y": True,
               "false": False, "0": False, "no": False, "n": False}
    mapped = lowered.map(mapping)
    if mapped.isna().any():
        bad = sorted(set(lowered[mapped.isna()]))[:5]
        raise ValueError(f"Unrecognized boolean values: {bad}. Expected True/False, 1/0, yes/no.")
    return mapped.astype(bool)


def known_intent_mask(df: pd.DataFrame) -> pd.Series:
    if "true_intent" not in df.columns:
        return pd.Series(False, index=df.index)
    labels = df["true_intent"]
    blank = labels.astype(str).str.strip().str.lower().isin({"", "unknown", "nan"})
    return labels.notna() & ~blank


# --------------------------------------------------------------------------- intervals

def wilson_ci(k, n, z: float = _Z) -> tuple[np.ndarray, np.ndarray]:
    """Vectorized Wilson score interval for k successes out of n. NaN where n == 0."""
    k = np.asarray(k, dtype=float)
    n = np.asarray(n, dtype=float)
    with np.errstate(invalid="ignore", divide="ignore"):
        p = k / n
        denom = 1 + z**2 / n
        centre = (p + z**2 / (2 * n)) / denom
        half = z * np.sqrt(p * (1 - p) / n + z**2 / (4 * n**2)) / denom
        lo = np.where(n > 0, np.clip(centre - half, 0, 1), np.nan)
        hi = np.where(n > 0, np.clip(centre + half, 0, 1), np.nan)
    # Exact endpoints at the boundaries (avoid floating-point 0.9999… for p = 1).
    lo = np.where((n > 0) & (k == 0), 0.0, lo)
    hi = np.where((n > 0) & (k == n), 1.0, hi)
    return lo, hi


def bootstrap_mean_ci(values, n_boot: int = 2000, seed: int = DEFAULT_SEED) -> tuple[float, float]:
    """95% percentile-bootstrap CI for the mean (vectorized resampling)."""
    x = np.asarray(values, dtype=float)
    x = x[~np.isnan(x)]
    if x.size == 0:
        return float("nan"), float("nan")
    if x.size == 1:
        return float(x[0]), float(x[0])
    rng = np.random.default_rng(seed)
    means = x[rng.integers(0, x.size, size=(n_boot, x.size))].mean(axis=1)
    lo, hi = np.percentile(means, [2.5, 97.5])
    return float(lo), float(hi)


def jeffreys_error_rate(errors, n):
    """Jeffreys-smoothed error rate (e + .5)/(n + 1); NaN where n == 0."""
    errors = np.asarray(errors, dtype=float)
    n = np.asarray(n, dtype=float)
    return np.where(n > 0, (errors + 0.5) / (n + 1.0), np.nan)


def jeffreys_disparity(errors: int, n: int, base_errors: int, base_n: int,
                       draws: int = 20_000, seed: int = DEFAULT_SEED) -> tuple[float, float, float]:
    """Point estimate and 95% credible interval for the smoothed error-rate ratio.

    Returns (nan, nan, nan) if either side has no labeled rows: a prior-only posterior is
    not empirical evidence.
    """
    if n <= 0 or base_n <= 0:
        return float("nan"), float("nan"), float("nan")
    point = float(jeffreys_error_rate(errors, n) / jeffreys_error_rate(base_errors, base_n))
    rng = np.random.default_rng(seed)
    p_g = rng.beta(errors + 0.5, n - errors + 0.5, size=draws)
    p_b = rng.beta(base_errors + 0.5, base_n - base_errors + 0.5, size=draws)
    lo, hi = np.percentile(p_g / p_b, [2.5, 97.5])
    return point, float(lo), float(hi)


# --------------------------------------------------------------------------- colors / order

def group_color(group: str) -> str:
    if group in GROUP_COLORS:
        return GROUP_COLORS[group]
    digest = int(hashlib.md5(group.encode("utf-8")).hexdigest(), 16)
    return _FALLBACK_COLORS[digest % len(_FALLBACK_COLORS)]


def group_colors(groups) -> dict[str, str]:
    return {g: group_color(g) for g in groups}


# --------------------------------------------------------------------------- evaluation

@dataclass
class Evaluation:
    """Canonical evaluation result consumed by both CLIs."""

    groups: pd.DataFrame          # one row per accent group, ordered for display
    samples: pd.DataFrame         # per-utterance rows with cer / known_intent columns
    transitions: dict[str, int]   # paired before→after outcomes on known-intent rows
    metadata: dict[str, Any] = field(default_factory=dict)

    @property
    def order(self) -> list[str]:
        return list(self.groups.index)


def _transitions(known: pd.DataFrame) -> dict[str, int]:
    if "intent_correct_after" not in known.columns or known.empty:
        return {"incorrect_to_correct": 0, "correct_to_incorrect": 0,
                "correct_to_correct": 0, "incorrect_to_incorrect": 0, "n": int(len(known)),
                "available": "intent_correct_after" in known.columns}
    b = known["intent_correct"].to_numpy(bool)
    a = known["intent_correct_after"].to_numpy(bool)
    return {
        "incorrect_to_correct": int((~b & a).sum()),
        "correct_to_incorrect": int((b & ~a).sum()),
        "correct_to_correct": int((b & a).sum()),
        "incorrect_to_incorrect": int((~b & ~a).sum()),
        "n": int(len(known)),
        "available": True,
    }


def evaluate(df: pd.DataFrame, baseline: str = "US", seed: int = DEFAULT_SEED,
             n_boot: int = 2000, draws: int = 20_000) -> Evaluation:
    """Compute every reported statistic from a results DataFrame (``intents.csv``)."""
    required = {"accent_group", "true_transcript", "transcribed_text", "intent_correct"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Input is missing required columns: {sorted(missing)}")

    data = add_cer(df)
    data["accent_group"] = data["accent_group"].astype(str)
    data["intent_correct"] = coerce_bool(data["intent_correct"])
    has_after = "intent_correct_after" in data.columns
    if has_after:
        data["intent_correct_after"] = coerce_bool(data["intent_correct_after"])
    data["known_intent"] = known_intent_mask(data)

    present = sorted(data["accent_group"].unique())
    if baseline not in present:
        raise MissingBaselineError(
            f"Reference group '{baseline}' not found. Available groups: {', '.join(present)}"
        )

    known = data[data["known_intent"]]
    rows = []
    for g, grp in data.groupby("accent_group", sort=True):
        cers = grp["cer"].dropna()
        lo, hi = bootstrap_mean_ci(cers, n_boot=n_boot, seed=seed)
        kg = known[known["accent_group"] == g]
        n_known = int(len(kg))
        correct = int(kg["intent_correct"].sum())
        rows.append({
            "group": g,
            "n": int(len(grp)),
            "cer_n": int(cers.size),
            "cer_mean": float(cers.mean()) if cers.size else np.nan,
            "cer_ci_low": lo,
            "cer_ci_high": hi,
            "cer_std": float(cers.std()) if cers.size > 1 else np.nan,
            "cer_min": float(cers.min()) if cers.size else np.nan,
            "cer_max": float(cers.max()) if cers.size else np.nan,
            "corpus_cer": corpus_cer(grp),
            "n_known": n_known,
            "correct_known": correct,
            "errors_known": n_known - correct,
            "correct_known_after": int(kg["intent_correct_after"].sum()) if has_after else np.nan,
        })
    g = pd.DataFrame(rows).set_index("group")

    # Intent accuracy and Wilson CI (known-intent population only).
    with np.errstate(invalid="ignore", divide="ignore"):
        acc = np.where(g["n_known"] > 0, g["correct_known"] / g["n_known"], np.nan)
    a_lo, a_hi = wilson_ci(g["correct_known"], g["n_known"])
    e_lo, e_hi = wilson_ci(g["errors_known"], g["n_known"])
    g["accuracy"] = acc
    g["accuracy_ci_low"], g["accuracy_ci_high"] = a_lo, a_hi
    g["error_rate"] = 1 - acc
    g["error_rate_ci_low"], g["error_rate_ci_high"] = e_lo, e_hi
    g["smoothed_error_rate"] = jeffreys_error_rate(g["errors_known"], g["n_known"])
    if has_after:
        g["accuracy_after"] = g["correct_known_after"] / g["n_known"].replace(0, np.nan)

    # Disparity vs. reference group (Jeffreys posterior credible interval).
    be, bn = int(g.at[baseline, "errors_known"]), int(g.at[baseline, "n_known"])
    disp = []
    for i, (grp_name, r) in enumerate(g.iterrows()):
        if grp_name == baseline:
            disp.append((1.0, np.nan, np.nan) if bn > 0 else (np.nan, np.nan, np.nan))
        else:
            disp.append(jeffreys_disparity(int(r["errors_known"]), int(r["n_known"]), be, bn,
                                           draws=draws, seed=seed + i + 1))
    g["disparity"], g["disparity_cri_low"], g["disparity_cri_high"] = zip(*disp)

    # Display order: reference group first, then ascending mean CER (stable on ties).
    others = g.drop(index=baseline).sort_values(["cer_mean"], kind="mergesort").index.tolist()
    g = g.loc[[baseline] + others]
    g["is_baseline"] = g.index == baseline

    transitions = _transitions(known)
    total, n_known_total = int(len(data)), int(data["known_intent"].sum())
    evaluable = data["cer"].notna()
    metadata = {
        "schema_version": SCHEMA_VERSION,
        "baseline": baseline,
        "baseline_has_labeled_intents": bn > 0,
        "total_samples": total,
        "cer_evaluable_samples": int(evaluable.sum()),
        "cer_unevaluable_samples": int((~evaluable).sum()),
        "known_intent_samples": n_known_total,
        "intent_label_coverage": n_known_total / total if total else float("nan"),
        "accent_groups": len(present),
        "random_seed": seed,
        "interval_level": INTERVAL_LEVEL,
        "cer_aggregation": "utterance_macro_mean",
        "cer_interval": f"percentile_bootstrap_confidence_interval(n_boot={n_boot})",
        "rate_interval": "wilson_score_confidence_interval",
        "disparity_estimator": "jeffreys_smoothed_error_ratio",
        "disparity_interval": f"jeffreys_beta_posterior_credible_interval(draws={draws})",
        "intent_population": "known_intent_only (true_intent not missing and not 'unknown')",
        "overall_cer_macro": float(data["cer"].mean()),
        "overall_cer_corpus": corpus_cer(data),
        "assumptions": [
            "Utterances are treated as independent; same-speaker clustering would make intervals too narrow.",
            "Intent results cover only labeled rows and are exploratory when coverage is low.",
            "The highest observed disparity is selected post hoc; its interval is per-group, not for the maximum.",
        ],
        "legacy_fields_note": (
            "accuracy_by_group / disparity_index keep their original full-population meaning, where "
            "'unknown'→'unknown' counts as correct. Prefer known_* fields and ci95."
        ),
    }
    return Evaluation(groups=g, samples=data, transitions=transitions, metadata=metadata)


# --------------------------------------------------------------------------- JSON helpers

def to_jsonable(obj: Any) -> Any:
    """Recursively convert numpy/pandas scalars to JSON types, NaN → None."""
    if isinstance(obj, dict):
        return {str(k): to_jsonable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [to_jsonable(v) for v in obj]
    if isinstance(obj, (np.bool_, bool)):
        return bool(obj)
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (float, np.floating)):
        return None if math.isnan(obj) or math.isinf(obj) else float(obj)
    if obj is pd.NA or obj is None:
        return None
    return obj


def ci95_block(ev: Evaluation) -> dict[str, Any]:
    """Per-group interval estimates for metrics.json (rates as fractions 0–1)."""
    cols = [
        "n", "cer_n", "cer_mean", "cer_ci_low", "cer_ci_high", "corpus_cer",
        "n_known", "errors_known", "accuracy", "accuracy_ci_low", "accuracy_ci_high",
        "error_rate", "error_rate_ci_low", "error_rate_ci_high", "smoothed_error_rate",
        "disparity", "disparity_cri_low", "disparity_cri_high",
    ]
    if "accuracy_after" in ev.groups.columns:
        cols.append("accuracy_after")
    return {grp: {c: row[c] for c in cols} for grp, row in ev.groups.iterrows()}
