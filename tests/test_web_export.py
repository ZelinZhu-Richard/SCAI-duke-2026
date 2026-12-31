import json
import math
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from tests.fixtures import make_results

import equity_core as ec
import export_web_data as ew

ROOT = Path(__file__).resolve().parents[1]


class WordDiffTests(unittest.TestCase):
    def test_substitution(self):
        ops = ew.word_diff("his hands began to tremble", "His hands began to crumble.")
        self.assertEqual(ops, [["equal", "his hands began to", "his hands began to"],
                               ["replace", "tremble", "crumble"]])

    def test_missing_hypothesis_is_full_delete(self):
        self.assertEqual(ew.word_diff("pay my bill", None), [["delete", "pay my bill", ""]])

    def test_non_latin_tokens_are_kept(self):
        ops = ew.word_diff("the ladder", "決 ladder")
        self.assertEqual(ops, [["replace", "the", "決"], ["equal", "ladder", "ladder"]])

    def test_identical_is_single_equal(self):
        self.assertEqual(ew.word_diff("Hello, world", "hello world"),
                         [["equal", "hello world", "hello world"]])


class PayloadTests(unittest.TestCase):
    def setUp(self):
        self.df = make_results()
        self.payload = ew.build_payload(self.df)
        self.ev = ec.evaluate(self.df)

    def test_group_numbers_match_core(self):
        by_name = {g["name"]: g for g in self.payload["groups"]}
        for name, row in self.ev.groups.iterrows():
            g = by_name[name]
            self.assertAlmostEqual(g["cer_mean"], row["cer_mean"])
            self.assertAlmostEqual(g["cer_ci"][0], row["cer_ci_low"])
            self.assertAlmostEqual(g["cer_ci"][1], row["cer_ci_high"])
            self.assertEqual(g["n_known"], row["n_known"])
            self.assertEqual(g["color"], ec.group_color(name))

    def test_order_and_baseline(self):
        self.assertEqual([g["name"] for g in self.payload["groups"]], self.ev.order)
        self.assertTrue(self.payload["groups"][0]["is_baseline"])

    def test_no_labels_is_null_not_zero(self):
        canadian = next(g for g in self.payload["groups"] if g["name"] == "Canadian")
        self.assertIsNone(canadian["accuracy"])
        self.assertIsNone(canadian["disparity"])

    def test_kpis_and_samples(self):
        k = self.payload["kpis"]
        self.assertEqual(k["total_samples"], len(self.df))
        self.assertAlmostEqual(k["intent_coverage"], self.ev.metadata["intent_label_coverage"])
        self.assertEqual(len(self.payload["samples"]), len(self.df))
        cers = [s["cer"] for s in self.payload["samples"]]
        self.assertEqual(cers, sorted(cers, reverse=True))

    def test_json_serializable_without_nan(self):
        text = json.dumps(self.payload, allow_nan=False)
        self.assertIn('"baseline": "US"', text)


class CliTests(unittest.TestCase):
    def test_cli_writes_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, out = Path(tmp) / "in.csv", Path(tmp) / "web" / "data.json"
            make_results().to_csv(src, index=False)
            subprocess.run([sys.executable, str(ROOT / "scripts" / "export_web_data.py"),
                            "--input", str(src), "--output", str(out)], check=True,
                           capture_output=True)
            data = json.loads(out.read_text())
            self.assertEqual(data["kpis"]["accent_groups"], 3)
            self.assertFalse(any(isinstance(v, float) and math.isnan(v)
                                 for g in data["groups"] for v in g.values()
                                 if not isinstance(v, (list, str, bool, type(None)))))


if __name__ == "__main__":
    unittest.main()
