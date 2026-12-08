"""End-to-end: both CLIs on a synthetic fixture; JSON, charts and plotted values agree."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import matplotlib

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
