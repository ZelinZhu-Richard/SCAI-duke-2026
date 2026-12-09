"""End-to-end: both CLIs on a synthetic fixture; JSON, charts and plotted values agree."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import matplotlib
import numpy as np
import pandas as pd

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

from tests.fixtures import make_results  # noqa: E402

import equity_core as ec  # noqa: E402
import visualize  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
LEGACY_KEYS = {
    "cer_by_group": {"cer_mean", "cer_std", "cer_min", "cer_max", "sample_count"},
    "accuracy_by_group": {"accuracy", "correct_count", "total", "error_rate"},
    "disparity_index": {"error_rate", "disparity_index"},
    "accuracy_by_group_after": {"accuracy", "correct_count", "total", "error_rate"},
    "disparity_index_after": {"error_rate", "disparity_index"},
    "known_accuracy_by_group": {"accuracy", "correct_count", "total", "error_rate"},
    "known_disparity_index": {"error_rate", "disparity_index"},
}


class CliTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        tmp = Path(cls.tmp.name)
        cls.csv, cls.json_path, cls.out = tmp / "intents.csv", tmp / "metrics.json", tmp / "viz"
        cls.df = make_results()
        cls.df.to_csv(cls.csv, index=False)
        for script, args in (("calculate_metrics.py", ["--output", str(cls.json_path)]),
                             ("visualize.py", ["--output", str(cls.out), "--formats", "png,svg"])):
            subprocess.run([sys.executable, str(ROOT / "scripts" / script), "--input", str(cls.csv),
                            "--baseline", "US", *args], check=True, capture_output=True, cwd=ROOT)
        cls.metrics = json.loads(cls.json_path.read_text())

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_legacy_schema_and_semantics(self):
        m = self.metrics
        for key, cols in LEGACY_KEYS.items():
            self.assertEqual(set(m[key]), cols, key)
        # Legacy accuracy is percent on the FULL population ('unknown'→'unknown' counts).
        self.assertEqual(m["accuracy_by_group"]["total"]["US"], 4)
        self.assertEqual(m["accuracy_by_group"]["accuracy"]["US"], 75.0)
        # Known-intent legacy table uses only labeled rows.
        self.assertEqual(m["known_accuracy_by_group"]["total"]["US"], 3)
        self.assertIsInstance(m["cer_by_group"]["sample_count"]["US"], int)

    def test_additive_blocks_and_nulls(self):
        m = self.metrics
        self.assertEqual(m["schema_version"], ec.SCHEMA_VERSION)
        meta = m["evaluation_metadata"]
        self.assertEqual(meta["rate_interval"], "wilson_score_confidence_interval")
        self.assertIn("credible", meta["disparity_interval"])
        self.assertIsNone(m["ci95"]["Canadian"]["accuracy"])
        self.assertIsNone(m["ci95"]["Canadian"]["disparity"])
        self.assertEqual(m["ci95"]["US"]["disparity"], 1.0)
        self.assertNotIn("NaN", self.json_path.read_text())

    def test_outputs_exist(self):
        for stem in ("summary_dashboard", "cer_by_accent", "intent_errors", "disparity_heatmap", "uml_diagram"):
            for ext in ("png", "svg"):
                self.assertTrue((self.out / f"{stem}.{ext}").stat().st_size > 1000, stem)

    def test_plotted_values_match_json(self):
        ev = ec.evaluate(self.df, "US")
        fig, ax = plt.subplots()
        visualize.plot_cer_forest(ev, ax)
        means = sorted(float(c.get_offsets()[0][0]) for c in ax.collections
                       if len(c.get_offsets()) == 1 and c.get_sizes()[0] == 110)
        plt.close(fig)
        expected = sorted(self.metrics["ci95"][g]["cer_mean"] for g in ev.order)
        for got, want in zip(means, expected):
            self.assertAlmostEqual(got, want, places=9)

    def test_missing_baseline_exits_nonzero(self):
        res = subprocess.run([sys.executable, str(ROOT / "scripts" / "calculate_metrics.py"),
                              "--input", str(self.csv), "--output", str(self.json_path) + ".x",
                              "--baseline", "Mars"], capture_output=True, text=True, cwd=ROOT)
        self.assertNotEqual(res.returncode, 0)
        self.assertIn("Mars", res.stderr)


if __name__ == "__main__":
    unittest.main()


class RenderEdgeCaseTests(unittest.TestCase):
    """Regression tests for review findings on PR #1."""

    def _render(self, df, baseline="US"):
        ev = ec.evaluate(df, baseline)
        with tempfile.TemporaryDirectory() as tmp:
            visualize.render_all(ev, tmp, ("png",))
            names = sorted(p.name for p in Path(tmp).iterdir())
        return ev, names

    def test_no_evaluable_cer_still_renders_everything(self):
        ev, names = self._render(make_results(true_transcript=""))
        self.assertTrue(ev.groups["cer_mean"].isna().all())
        self.assertEqual(len(names), 5)
        fig, ax = plt.subplots()
        visualize.plot_cer_forest(ev, ax, show_samples=True)
        texts = [t.get_text() for t in ax.texts]
        plt.close(fig)
        self.assertTrue(any("CER unavailable" in t for t in texts))

    def test_one_group_without_references(self):
        df = make_results()
        df.loc[df["accent_group"] == "Canadian", "true_transcript"] = None
        ev, names = self._render(df)
        self.assertTrue(np.isnan(ev.groups.at["Canadian", "cer_mean"]))
        self.assertEqual(len(names), 5)

    def test_out_of_range_disparity_point_stays_visible(self):
        # 100 labeled rows each; reference has 0 errors, India has 100 → smoothed ratio 201×.
        rows = []
        for g, ok in (("US", True), ("India", False)):
            for i in range(100):
                rows.append({"filename": f"{g}_{i}", "accent_group": g, "true_transcript": "pay bill",
                             "transcribed_text": "pay bill", "true_intent": "pay_bill", "intent_correct": ok})
        ev = ec.evaluate(pd.DataFrame(rows), "US")
        self.assertAlmostEqual(ev.groups.at["India", "disparity"], 201.0)
        fig, ax = plt.subplots()
        visualize.plot_disparity(ev, ax)
        lo, hi = ax.get_xlim()
        labels = [t.get_text() for t in ax.texts]
        plt.close(fig)
        self.assertLess(lo, 1 / 201.0)
        self.assertGreater(hi, 201.0)
        self.assertIn("201.0×", labels)


class KnownAccuracyBaselineTests(unittest.TestCase):
    def test_known_accuracy_emitted_when_reference_has_no_labels(self):
        import calculate_metrics
        metrics, _ = calculate_metrics.build_metrics(make_results(), baseline="Canadian")
        self.assertIn("known_accuracy_by_group", metrics)
        self.assertIn("known_accuracy_by_group_after", metrics)
        self.assertEqual(metrics["known_accuracy_by_group"]["total"]["US"], 3)
        self.assertNotIn("known_disparity_index", metrics)
        self.assertNotIn("known_disparity_index_after", metrics)
        self.assertIsNone(metrics["ci95"]["US"]["disparity"])


class DisparityLabelTests(unittest.TestCase):
    def test_missing_reference_labels_not_reported_as_group_coverage(self):
        ev = ec.evaluate(make_results(), "Canadian")
        fig, ax = plt.subplots()
        visualize.plot_disparity(ev, ax)
        texts = [t.get_text() for t in ax.texts]
        plt.close(fig)
        self.assertNotIn("N/A — 0 labeled samples", texts)
        self.assertIn("N/A — reference group has 0 labeled samples (3 labeled here)", texts)
        self.assertIn("reference has 0 labeled rows", texts)
