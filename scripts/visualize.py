"""
Visualization Script
Renders the EqualVoice Equity Scorecard and detailed charts from the shared evaluation.

Every value drawn here comes from ``equity_core.evaluate`` — the same summary that
calculate_metrics.py writes to metrics.json.

Usage:
    python scripts/visualize.py --input results/intents.csv --output visualizations/ [--formats png,svg]
"""

import argparse
import math
import os
import tempfile
from pathlib import Path

import pandas as pd

# Writable cache dirs in restricted / headless environments.
if not os.access(Path.home(), os.W_OK):
    os.environ.setdefault("MPLCONFIGDIR", os.path.join(tempfile.gettempdir(), "mplconfig"))

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch  # noqa: E402
from matplotlib.ticker import FuncFormatter, PercentFormatter  # noqa: E402

try:
    import equity_core as ec
    from _python_version_check import ensure_python_3_12_12
except ModuleNotFoundError:
    from scripts import equity_core as ec
    from scripts._python_version_check import ensure_python_3_12_12

# Backward-compatible re-exports.
calculate_cer = ec.cer
coerce_bool = ec.coerce_bool

# ----------------------------------------------------------------------------- design tokens
BG = "#F7F8FA"
CARD = "#FFFFFF"
INK = "#142438"
MUTED = "#5B6B7F"
FAINT = "#94A3B8"
GRID = "#E3E7ED"
BORDER = "#DDE2EA"
SHADE = "#C26A27"   # muted amber for "above reference" regions (never red/green)
DPI = 300


def apply_theme():
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "font.size": 10,
        "text.color": INK,
        "axes.labelcolor": MUTED,
        "axes.edgecolor": BORDER,
        "axes.facecolor": CARD,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.spines.left": False,
        "axes.grid": False,
        "xtick.color": MUTED,
        "ytick.color": INK,
        "xtick.labelsize": 9,
        "ytick.labelsize": 10,
        "ytick.major.size": 0,
        "figure.facecolor": BG,
        "savefig.facecolor": BG,
        "legend.frameon": False,
    })


def _xgrid(ax):
    ax.grid(axis="x", color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)


def _ypos(ev):
    """Reference group on top; same order in every panel."""
    return {g: i for i, g in enumerate(ev.order)}


def _ylabels(ax, ev, extra=None):
    pos = _ypos(ev)
    ax.set_yticks(list(pos.values()))
    labels = []
    for g in ev.order:
        lab = f"{g}  (ref)" if ev.groups.at[g, "is_baseline"] else g
        if extra:
            lab += extra(g)
        labels.append(lab)
    ax.set_yticklabels(labels)
    ax.set_ylim(len(pos) - 0.5, -0.6)


def _marker_edge(ev, g):
    return (INK, 1.8) if ev.groups.at[g, "is_baseline"] else ("white", 1.2)


# ----------------------------------------------------------------------------- panels

def plot_cer_forest(ev, ax, show_samples=False):
    """Mean utterance CER per group with 95% bootstrap CI (optionally the per-sample strip)."""
    pos, gdf, colors = _ypos(ev), ev.groups, ec.group_colors(ev.order)
    _ylabels(ax, ev, extra=lambda g: f"\nn = {int(gdf.at[g, 'cer_n'])}")
    ax.xaxis.set_major_formatter(PercentFormatter(1.0, decimals=0))
    ax.set_xlabel("Character error rate (lower is better)")
    _xgrid(ax)
    if gdf["cer_mean"].isna().all():
        ax.set_xlim(0, 1)
        ax.text(0.5, 0.5, "CER unavailable — no evaluable reference transcripts",
                transform=ax.transAxes, ha="center", va="center", fontsize=11, color=MUTED, style="italic")
        return
    worst = gdf["cer_mean"].idxmax()
    rng = np.random.default_rng(ec.DEFAULT_SEED)
    for g in ev.order:
        y, r, c = pos[g], gdf.loc[g], colors[g]
        if np.isnan(r["cer_mean"]):
            ax.text(0.02, y, "N/A — no evaluable references", va="center", fontsize=9, color=MUTED,
                    style="italic", transform=ax.get_yaxis_transform())
            continue
        if show_samples:
            vals = ev.samples.loc[ev.samples["accent_group"] == g, "cer"].dropna().to_numpy()
            ax.scatter(vals, y + rng.uniform(-0.18, 0.18, vals.size), s=12, color=c,
                       alpha=0.28, linewidths=0, zorder=2)
        ax.plot([r["cer_ci_low"], r["cer_ci_high"]], [y, y], color=c, lw=3.2,
                solid_capstyle="round", alpha=0.55, zorder=3)
        ec_, lw = _marker_edge(ev, g)
        ax.scatter([r["cer_mean"]], [y], s=110, color=c, edgecolor=ec_, linewidth=lw, zorder=4)
        if g == worst:
            ax.scatter([r["cer_mean"]], [y], s=330, facecolor="none", edgecolor=INK,
                       linewidth=1.0, zorder=4)
        if show_samples:  # value column in the right margin, clear of the sample strip
            tr = ax.get_yaxis_transform()
            ax.text(1.02, y, f"{r['cer_mean']:.1%}", transform=tr, va="center", fontsize=10.5,
                    fontweight="bold")
            ax.text(1.02, y + 0.28, f"[{r['cer_ci_low']:.1%}, {r['cer_ci_high']:.1%}]", transform=tr,
                    va="center", fontsize=8.5, color=MUTED)
        else:
            ax.annotate(f"{r['cer_mean']:.1%}", (r["cer_ci_high"], y), xytext=(8, 0),
                        textcoords="offset points", va="center", fontsize=10, fontweight="bold")
            ax.annotate(f"[{r['cer_ci_low']:.1%}, {r['cer_ci_high']:.1%}]", (r["cer_ci_high"], y),
                        xytext=(50, 0), textcoords="offset points", va="center", fontsize=8.5, color=MUTED)
    ref = gdf.loc[ev.metadata["baseline"], "cer_mean"]
    if not np.isnan(ref):
        ax.axvline(ref, color=FAINT, lw=1, ls=(0, (4, 3)), zorder=1)
        ax.annotate("reference mean", (ref, -0.6), xytext=(4, -2), textcoords="offset points",
                    fontsize=8, color=MUTED, va="top")
    ax.annotate("highest mean CER", (gdf.loc[worst, "cer_mean"], pos[worst]), xytext=(0, -16),
                textcoords="offset points", ha="center", fontsize=8, color=INK, style="italic")
    hi = gdf["cer_ci_high"].max()
    if show_samples:
        hi = max(hi, ev.samples["cer"].max())
    ax.set_xlim(0, max(hi, 0.01) * (1.05 if show_samples else 1.32))


def plot_coverage(ev, ax):
    """Known-intent labels per group (k / n)."""
    pos, gdf, colors = _ypos(ev), ev.groups, ec.group_colors(ev.order)
    for g in ev.order:
        y, n, k = pos[g], int(gdf.at[g, "n"]), int(gdf.at[g, "n_known"])
        ax.barh(y, n, height=0.52, color=GRID, zorder=1)
        if k:
            ax.barh(y, k, height=0.52, color=colors[g], zorder=2)
        ax.annotate(f"{k}/{n}", (n, y), xytext=(6, 0), textcoords="offset points",
                    va="center", fontsize=9.5, fontweight="bold" if k else "normal",
                    color=INK if k else MUTED)
    ax.set_xlim(0, gdf["n"].max() * 1.18)
    ax.set_xticks([])
    ax.spines["bottom"].set_visible(False)
    _ylabels(ax, ev)


def plot_intent_errors(ev, ax):
    """Known-intent misclassification rate with Wilson 95% CI; N/A where nothing is labeled."""
    pos, gdf, colors = _ypos(ev), ev.groups, ec.group_colors(ev.order)
    for g in ev.order:
        y, r, c = pos[g], gdf.loc[g], colors[g]
        if r["n_known"] == 0:
            ax.text(0.02, y, "N/A — 0 labeled samples", va="center", fontsize=9, color=MUTED,
                    style="italic", transform=ax.get_yaxis_transform())
            continue
        ax.plot([r["error_rate_ci_low"], r["error_rate_ci_high"]], [y, y], color=c, lw=3.2,
                alpha=0.55, solid_capstyle="round", zorder=3)
        ec_, lw = _marker_edge(ev, g)
        ax.scatter([r["error_rate"]], [y], s=110, color=c, edgecolor=ec_, linewidth=lw, zorder=4)
        ax.annotate(f"{int(r['errors_known'])}/{int(r['n_known'])} misrouted",
                    (1.0, y), xytext=(8, 0), textcoords="offset points", va="center",
                    fontsize=9, color=INK, annotation_clip=False)
    ax.set_xlim(-0.03, 1)
    ax.xaxis.set_major_formatter(PercentFormatter(1.0, decimals=0))
    ax.set_xlabel("Intent misclassification rate, known-intent rows only (Wilson 95% CI)")
    _ylabels(ax, ev)
    _xgrid(ax)


def plot_disparity(ev, ax, clip=32.0):
    """Jeffreys-smoothed error ratio vs. reference group, log2 axis, 95% credible interval."""
    pos, gdf, colors = _ypos(ev), ev.groups, ec.group_colors(ev.order)
    # Widen the symmetric log2 axis (in powers of 2) so every point estimate stays in view;
    # only credible-interval ends may be clipped, and those get ◀ ▶ markers.
    pts = gdf["disparity"].to_numpy(dtype=float)
    pts = pts[np.isfinite(pts) & (pts > 0)]
    extent = max([clip] + [2.0 * max(p, 1 / p) for p in pts])
    span = 2.0 ** math.ceil(math.log2(extent))
    lo_lim, hi_lim = 1 / span, span
    ax.set_xscale("log", base=2)
    ax.axvspan(1, hi_lim, color=SHADE, alpha=0.06, zorder=0)
    ax.axvline(1, color=FAINT, lw=1.2, zorder=1)
    clipped = False
    for g in ev.order:
        y, r, c = pos[g], gdf.loc[g], colors[g]
        if r["is_baseline"]:
            label = "reference (1×)" if not np.isnan(r["disparity"]) else "reference has 0 labeled rows"
            ax.scatter([1], [y], s=110, color=c, edgecolor=INK, linewidth=1.8, zorder=4)
            ax.annotate(label, (1, y), xytext=(10, 0), textcoords="offset points", va="center",
                        fontsize=9, color=MUTED)
            continue
        if np.isnan(r["disparity"]):
            if r["n_known"] == 0:
                why = "N/A — 0 labeled samples"
            elif not ev.metadata["baseline_has_labeled_intents"]:
                why = f"N/A — reference group has 0 labeled samples ({int(r['n_known'])} labeled here)"
            else:
                why = "N/A"
            ax.text(0.02, y, why, va="center", fontsize=9, color=MUTED,
                    style="italic", transform=ax.get_yaxis_transform())
            continue
        lo, hi = r["disparity_cri_low"], r["disparity_cri_high"]
        lo_c, hi_c = max(lo, lo_lim), min(hi, hi_lim)
        ax.plot([lo_c, hi_c], [y, y], color=c, lw=3.2, alpha=0.55, solid_capstyle="round", zorder=2)
        for edge, orig, marker in ((lo_c, lo, "<"), (hi_c, hi, ">")):
            if orig != edge:
                clipped = True
                ax.scatter([edge], [y], marker=marker, s=40, color=c, zorder=3)
        ax.plot([1, r["disparity"]], [y, y], color=c, lw=1, zorder=2)
        ax.scatter([r["disparity"]], [y], s=110, color=c, edgecolor="white", linewidth=1.2, zorder=4)
        ax.annotate(f"{r['disparity']:.1f}×", (r["disparity"], y), xytext=(0, 10),
                    textcoords="offset points", ha="center", fontsize=9, fontweight="bold")
    ax.set_xlim(lo_lim, hi_lim)
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:g}×" if v >= 1 else f"1/{1 / v:g}×"))
    note = "  ·  ◀ ▶ interval continues beyond axis" if clipped else ""
    ax.set_xlabel(f"Error-rate ratio vs. reference (log scale; shaded = above reference){note}")
    _ylabels(ax, ev)
    _xgrid(ax)


def plot_exploratory_intent(ev, ax):
    """Panel 03: paired before/after normalization outcomes, stated descriptively."""
    ax.set_axis_off()
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    t = ev.transitions
    if not t["available"] or t["n"] == 0:
        ax.text(0, 0.6, "No labeled intents available for paired comparison.", fontsize=11, color=MUTED)
        return
    lift = (t["incorrect_to_correct"] - t["correct_to_incorrect"]) / t["n"] * 100
    ax.text(0.0, 0.80, f"{lift:+.0f} pp" if round(lift) else "0 pp", fontsize=30, fontweight="bold", va="center")
    ax.text(0.40, 0.86, "Observed accuracy change after\ntranscript normalization",
            fontsize=9.5, va="center", color=INK)
    ax.text(0.40, 0.72, f"paired, n = {t['n']} labeled samples", fontsize=9, va="center", color=MUTED)
    tiles = [("Incorrect → correct", t["incorrect_to_correct"]),
             ("Correct → incorrect", t["correct_to_incorrect"]),
             ("Correct → correct", t["correct_to_correct"]),
             ("Incorrect → incorrect", t["incorrect_to_incorrect"])]
    for i, (label, val) in enumerate(tiles):
        x = 0.0 + i * 0.25
        ax.add_patch(FancyBboxPatch((x + 0.005, 0.26), 0.225, 0.30, boxstyle="round,pad=0,rounding_size=0.02",
                                    facecolor=BG, edgecolor=BORDER, linewidth=0.8))
        ax.text(x + 0.117, 0.45, str(val), ha="center", va="center", fontsize=17, fontweight="bold")
        ax.text(x + 0.117, 0.32, label, ha="center", va="center", fontsize=7.6, color=MUTED)
    ax.text(0.0, 0.08, "Insufficient evidence for intent-disparity or mitigation conclusions.",
            fontsize=9.5, color=INK, style="italic")


# ----------------------------------------------------------------------------- layout helpers

def _pct(v):
    return "N/A" if v is None or not np.isfinite(v) else f"{v:.1%}"


def _card(fig, x, y, w, h):
    fig.patches.append(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.008",
                                      transform=fig.transFigure, facecolor=CARD, edgecolor=BORDER,
                                      linewidth=0.9, zorder=-10))


def _panel_title(fig, x, y, number, title, subtitle):
    fig.text(x, y, f"{number}", fontsize=10, fontweight="bold", color=FAINT, va="top")
    fig.text(x + 0.022, y, title, fontsize=12.5, fontweight="bold", va="top")
    fig.text(x + 0.022, y - 0.028, subtitle, fontsize=9, color=MUTED, va="top")


def _footer(fig, ev, y=0.03, x=0.04, wrap=False):
    m = ev.metadata
    sep = "\n" if wrap else " · "
    fig.text(x, y,
             f"EqualVoice · Whisper ASR · reference group: {m['baseline']} · seed {m['random_seed']} · "
             f"CER: 95% percentile bootstrap CI · rates: Wilson 95% CI{sep}disparity: Jeffreys 95% credible interval · "
             "utterances assumed independent (speaker clustering not modelled)",
             fontsize=7.5, color=MUTED, va="bottom", linespacing=1.5)


def _single_chart(ev, plot_fn, title, subtitle, size=(11, 6.2), **kw):
    fig = plt.figure(figsize=size)
    fig.text(0.05, 0.95, title, fontsize=16, fontweight="bold", va="top")
    fig.text(0.05, 0.895, subtitle, fontsize=10, color=MUTED, va="top")
    ax = fig.add_axes([0.17, 0.17, 0.66, 0.64])
    ax.set_facecolor(BG)
    plot_fn(ev, ax, **kw)
    _footer(fig, ev, x=0.05, y=0.025, wrap=True)
    return fig


def _save(fig, out_dir, stem, formats):
    paths = []
    for fmt in formats:
        p = Path(out_dir) / f"{stem}.{fmt}"
        fig.savefig(p, dpi=DPI if fmt == "png" else None)
        paths.append(p)
    plt.close(fig)
    for p in paths:
        print(f"  ✅ Saved: {p}")
    return paths


# ----------------------------------------------------------------------------- figures

def create_scorecard(ev):
    """The Equity Scorecard (16:9). Aggregates only — no per-sample observations."""
    m, gdf = ev.metadata, ev.groups
    fig = plt.figure(figsize=(16, 9))

    fig.text(0.04, 0.955, "EqualVoice", fontsize=26, fontweight="bold", va="top")
    fig.text(0.04, 0.905, "Speech recognition equity  ·  Evaluation scorecard", fontsize=12.5,
             color=MUTED, va="top")
    fig.patches.append(FancyBboxPatch((0.825, 0.918), 0.135, 0.036, boxstyle="round,pad=0,rounding_size=0.018",
                                      transform=fig.transFigure, facecolor="#FDF3EA", edgecolor=SHADE,
                                      linewidth=0.9))
    fig.text(0.8925, 0.936, "Exploratory benchmark", fontsize=10, color=SHADE, fontweight="bold",
             ha="center", va="center")

    sizes = gdf["n"].astype(int)
    per_group = f"{sizes.min()}" if sizes.min() == sizes.max() else f"{sizes.min()}–{sizes.max()}"
    all_lo, all_hi = ec.bootstrap_mean_ci(ev.samples["cer"])
    kpis = [
        (f"{m['total_samples']}", "Audio samples", f"{m['cer_unevaluable_samples']} unevaluable for CER"),
        (f"{m['accent_groups']}", "Accent groups", f"reference: {m['baseline']}"),
        (per_group, "Samples per group", "balanced design" if sizes.min() == sizes.max() else "unbalanced"),
        (_pct(m["overall_cer_macro"]), "Mean CER, all groups",
         f"95% CI {all_lo:.1%} – {all_hi:.1%}" if np.isfinite(all_lo) else "no evaluable references"),
        (f"{m['intent_label_coverage']:.0%}", "Intent label coverage",
         f"{m['known_intent_samples']} of {m['total_samples']} labeled"),
    ]
    x0, gap = 0.04, 0.0125
    w = (0.92 - 4 * gap) / 5
    for i, (val, label, sub) in enumerate(kpis):
        x = x0 + i * (w + gap)
        _card(fig, x, 0.735, w, 0.135)
        fig.text(x + 0.014, 0.848, label, fontsize=9.5, color=MUTED, va="top")
        fig.text(x + 0.014, 0.795, val, fontsize=26, fontweight="bold", va="center")
        fig.text(x + 0.014, 0.752, sub, fontsize=8.5, color=MUTED, va="bottom")

    # Panel 01 — primary outcome.
    _card(fig, 0.04, 0.085, 0.555, 0.625)
    _panel_title(fig, 0.055, 0.69, "01", "Transcription error by accent",
                 "Primary evaluable outcome  ·  utterance-level mean CER  ·  95% bootstrap CI  ·  ring = highest observed mean")
    ax1 = fig.add_axes([0.135, 0.16, 0.44, 0.45])
    ax1.set_facecolor("none")
    ax1.set_zorder(5)
    plot_cer_forest(ev, ax1, show_samples=False)

    # Panel 02 — label coverage.
    _card(fig, 0.6075, 0.415, 0.3525, 0.295)
    _panel_title(fig, 0.6225, 0.69, "02", "Intent label coverage",
                 "Rows with a known ground-truth intent, per group")
    ax2 = fig.add_axes([0.69, 0.44, 0.25, 0.185])
    ax2.set_facecolor("none")
    ax2.set_zorder(5)
    plot_coverage(ev, ax2)
    for lab in ax2.get_yticklabels():
        lab.set_fontsize(9)

    # Panel 03 — exploratory downstream intent.
    _card(fig, 0.6075, 0.085, 0.3525, 0.315)
    _panel_title(fig, 0.6225, 0.38, "03", "Downstream intent evaluation",
                 "Exploratory only  ·  detail in intent_errors.png / disparity_heatmap.png")
    ax3 = fig.add_axes([0.6225, 0.1, 0.325, 0.215])
    ax3.set_facecolor("none")
    ax3.set_zorder(5)
    plot_exploratory_intent(ev, ax3)

    _footer(fig, ev, y=0.035)
    return fig


def create_pipeline_diagram():
    stages = [("Audio", "Common Voice clips"), ("Whisper ASR", "transcription"),
              ("Transcripts", "CSV"), ("Intent", "keyword classifier"), ("Evaluation", "CER · CI · disparity")]
    fig = plt.figure(figsize=(13, 3.4))
    fig.text(0.04, 0.9, "EqualVoice pipeline", fontsize=15, fontweight="bold", va="top")
    ax = fig.add_axes([0.02, 0.05, 0.96, 0.7])
    ax.set_axis_off()
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    w, gap = 0.16, 0.04
    for i, (name, sub) in enumerate(stages):
        x = 0.02 + i * (w + gap)
        ax.add_patch(FancyBboxPatch((x, 0.25), w, 0.5, boxstyle="round,pad=0,rounding_size=0.03",
                                    facecolor=CARD, edgecolor=BORDER, linewidth=1.2))
        ax.add_patch(FancyBboxPatch((x, 0.71), w, 0.04, boxstyle="square,pad=0",
                                    facecolor=INK if i == len(stages) - 1 else FAINT, edgecolor="none"))
        ax.text(x + w / 2, 0.52, name, ha="center", va="center", fontsize=12, fontweight="bold")
        ax.text(x + w / 2, 0.37, sub, ha="center", va="center", fontsize=9, color=MUTED)
        if i < len(stages) - 1:
            ax.add_patch(FancyArrowPatch((x + w + 0.004, 0.5), (x + w + gap - 0.004, 0.5),
                                         arrowstyle="-|>", mutation_scale=14, color=FAINT, linewidth=1.4))
    return fig


def render_all(ev, out_dir, formats=("png",)):
    os.makedirs(out_dir, exist_ok=True)
    m = ev.metadata
    print("\nRendering charts...")
    _save(create_scorecard(ev), out_dir, "summary_dashboard", formats)
    _save(_single_chart(ev, plot_cer_forest, "Transcription error by accent group",
                        f"Mean utterance CER with 95% bootstrap CI; dots are individual utterances "
                        f"(n = {m['cer_evaluable_samples']}). Primary evaluable outcome; results are exploratory.",
                        show_samples=True),
          out_dir, "cer_by_accent", formats)
    _save(_single_chart(ev, plot_intent_errors, "Intent misclassification by accent group",
                        f"Known-intent rows only ({m['known_intent_samples']} of {m['total_samples']}). "
                        "Wide intervals reflect very small labeled samples."),
          out_dir, "intent_errors", formats)
    _save(_single_chart(ev, plot_disparity, "Error-rate disparity vs. reference group",
                        "Jeffreys-smoothed ratio with 95% credible interval. A point estimate above 1× "
                        "is not proof of disparity."),
          out_dir, "disparity_heatmap", formats)
    _save(create_pipeline_diagram(), out_dir, "uml_diagram", formats)


def main():
    ensure_python_3_12_12()
    parser = argparse.ArgumentParser(description="Create visualizations for ASR equity benchmark")
    parser.add_argument("--input", default="results/intents.csv", help="Input CSV with all results")
    parser.add_argument("--output", default="visualizations", help="Output directory for charts")
    parser.add_argument("--baseline", default="US", help="Reference accent group")
    parser.add_argument("--formats", default="png", help="Comma-separated: png,svg")
    parser.add_argument("--seed", type=int, default=ec.DEFAULT_SEED, help="Random seed for resampling")
    args = parser.parse_args()

    formats = tuple(f.strip().lower() for f in args.formats.split(",") if f.strip())
    if not set(formats) <= {"png", "svg", "pdf"}:
        raise SystemExit(f"❌ Unsupported format(s): {formats}")

    apply_theme()
    df = pd.read_csv(args.input)
    print(f"Loaded {len(df)} samples from {df['accent_group'].nunique()} accent groups")
    try:
        ev = ec.evaluate(df, baseline=args.baseline, seed=args.seed)
    except ec.MissingBaselineError as exc:
        raise SystemExit(f"❌ {exc}")
    except ValueError as exc:
        raise SystemExit(f"❌ {exc}  (run classify_intent.py first)")
    render_all(ev, args.output, formats)
    print(f"\n✅ All visualizations written to {args.output}/")


if __name__ == "__main__":
    main()
