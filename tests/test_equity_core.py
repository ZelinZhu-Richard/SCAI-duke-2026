import math
import unittest

import numpy as np
import pandas as pd

from tests.fixtures import make_results

import equity_core as ec


class CerTests(unittest.TestCase):
    def test_identical_is_zero(self):
        self.assertEqual(ec.cer("Hello World", "hello world"), 0.0)

    def test_empty_prediction_is_one(self):
        self.assertEqual(ec.cer("abc", ""), 1.0)
        self.assertEqual(ec.cer("abc", None), 1.0)
        self.assertEqual(ec.cer("abc", float("nan")), 1.0)

    def test_missing_or_empty_reference_is_unevaluable(self):
        self.assertTrue(math.isnan(ec.cer(None, "abc")))
        self.assertTrue(math.isnan(ec.cer(float("nan"), "abc")))
        self.assertTrue(math.isnan(ec.cer("   ", "abc")))

    def test_insertions_can_exceed_one(self):
        self.assertAlmostEqual(ec.cer("ab", "ab cdef"), 2.5)

    def test_non_string_input(self):
        self.assertEqual(ec.cer(123, 123), 0.0)

    def test_corpus_vs_macro(self):
        df = ec.add_cer(pd.DataFrame({"true_transcript": ["a", "abcdefghij"],
                                      "transcribed_text": ["b", "abcdefghij"]}))
        self.assertAlmostEqual(df["cer"].mean(), 0.5)
        self.assertAlmostEqual(ec.corpus_cer(df), 1 / 11)


class IntervalTests(unittest.TestCase):
    def test_wilson_bounds(self):
        k = np.array([0, 1, 5, 10])
        n = np.array([10, 10, 10, 10])
        lo, hi = ec.wilson_ci(k, n)
        self.assertTrue(np.all(lo >= 0) and np.all(hi <= 1) and np.all(lo <= k / n) and np.all(hi >= k / n))

    def test_wilson_n_zero_is_nan(self):
        lo, hi = ec.wilson_ci([0], [0])
        self.assertTrue(np.isnan(lo[0]) and np.isnan(hi[0]))

    def test_bootstrap_deterministic(self):
        x = np.linspace(0, 1, 30)
        self.assertEqual(ec.bootstrap_mean_ci(x, seed=7), ec.bootstrap_mean_ci(x, seed=7))
        lo, hi = ec.bootstrap_mean_ci(x)
        self.assertLess(lo, x.mean())
        self.assertGreater(hi, x.mean())

    def test_bootstrap_single_value(self):
        self.assertEqual(ec.bootstrap_mean_ci([0.3]), (0.3, 0.3))


class DisparityTests(unittest.TestCase):
    def test_zero_baseline_errors_finite(self):
        point, lo, hi = ec.jeffreys_disparity(1, 2, 0, 2)
        self.assertAlmostEqual(point, (1.5 / 3) / (0.5 / 3))
        self.assertTrue(all(np.isfinite([point, lo, hi])) and lo < point < hi)

    def test_no_labeled_rows_is_nan(self):
        self.assertTrue(all(math.isnan(v) for v in ec.jeffreys_disparity(0, 0, 0, 5)))
        self.assertTrue(all(math.isnan(v) for v in ec.jeffreys_disparity(1, 3, 0, 0)))

    def test_deterministic(self):
        self.assertEqual(ec.jeffreys_disparity(1, 4, 0, 4, seed=3), ec.jeffreys_disparity(1, 4, 0, 4, seed=3))

    def test_single_sample_group(self):
        point, lo, hi = ec.jeffreys_disparity(1, 1, 0, 1)
        self.assertAlmostEqual(point, 3.0)
        self.assertTrue(lo < hi)


class EvaluateTests(unittest.TestCase):
    def setUp(self):
        self.df = make_results()

    def test_baseline_is_one_and_first(self):
        ev = ec.evaluate(self.df, "US")
        self.assertEqual(ev.order[0], "US")
        self.assertEqual(ev.groups.at["US", "disparity"], 1.0)

    def test_missing_baseline_raises(self):
        with self.assertRaises(ec.MissingBaselineError):
            ec.evaluate(self.df, "Mars")

    def test_known_intent_population_only(self):
        ev = ec.evaluate(self.df, "US")
        self.assertEqual(ev.metadata["known_intent_samples"], 6)
        self.assertEqual(ev.groups.at["US", "n_known"], 3)
        self.assertAlmostEqual(ev.groups.at["US", "accuracy"], 2 / 3)

    def test_group_without_labels_is_null_not_fallback(self):
        ev = ec.evaluate(self.df, "US")
        row = ev.groups.loc["Canadian"]
        self.assertEqual(row["n_known"], 0)
        for col in ("accuracy", "error_rate", "disparity", "disparity_cri_low", "disparity_cri_high"):
            self.assertTrue(np.isnan(row[col]), col)
        self.assertFalse(np.isnan(row["cer_mean"]))

    def test_baseline_without_labels_keeps_cer(self):
        ev = ec.evaluate(self.df, "Canadian")
        self.assertFalse(ev.metadata["baseline_has_labeled_intents"])
        self.assertTrue(ev.groups["disparity"].isna().all())
        self.assertTrue(ev.groups["cer_mean"].notna().all())

    def test_all_unknown_labels(self):
        ev = ec.evaluate(make_results(true_intent="unknown"), "US")
        self.assertEqual(ev.metadata["known_intent_samples"], 0)
        self.assertTrue(ev.groups["accuracy"].isna().all())
        self.assertEqual(ev.transitions["n"], 0)

    def test_missing_labels_are_not_known(self):
        df = self.df.copy()
        df.loc[0, "true_intent"] = None
        self.assertEqual(ec.evaluate(df, "US").metadata["known_intent_samples"], 5)

    def test_missing_after_column(self):
        ev = ec.evaluate(self.df.drop(columns=["intent_correct_after"]), "US")
        self.assertFalse(ev.transitions["available"])
        self.assertNotIn("accuracy_after", ev.groups.columns)

    def test_paired_transitions(self):
        t = ec.evaluate(self.df, "US").transitions
        self.assertEqual((t["incorrect_to_correct"], t["correct_to_incorrect"],
                          t["correct_to_correct"], t["incorrect_to_incorrect"]), (2, 0, 3, 1))

    def test_string_booleans(self):
        df = self.df.copy()
        df["intent_correct"] = df["intent_correct"].map({True: "True", False: "False"})
        self.assertEqual(ec.evaluate(df, "US").groups.at["US", "correct_known"], 2)

    def test_deterministic(self):
        a = ec.evaluate(self.df, "US").groups
        b = ec.evaluate(self.df.sample(frac=1, random_state=1), "US").groups
        pd.testing.assert_frame_equal(a, b)


class MiscTests(unittest.TestCase):
    def test_coerce_bool(self):
        out = ec.coerce_bool(pd.Series(["yes", "0", "TRUE", "n"]))
        self.assertEqual(out.tolist(), [True, False, True, False])
        with self.assertRaises(ValueError):
            ec.coerce_bool(pd.Series(["maybe"]))

    def test_group_colors_stable(self):
        a = ec.group_colors(["US", "India", "Klingon"])
        b = ec.group_colors(["Klingon", "India"])
        self.assertEqual(a["India"], b["India"])
        self.assertEqual(a["Klingon"], b["Klingon"])
        self.assertEqual(len(set(ec.GROUP_COLORS.values())), len(ec.GROUP_COLORS))

    def test_to_jsonable_nan_is_none(self):
        self.assertEqual(ec.to_jsonable({"a": np.float64("nan"), "b": np.int64(2)}), {"a": None, "b": 2})


if __name__ == "__main__":
    unittest.main()
