"""Small synthetic results table shaped like results/intents.csv."""

import sys
from pathlib import Path

import pandas as pd

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))


def make_results(**overrides) -> pd.DataFrame:
    rows = []
    spec = {
        # group: list of (true_intent, intent_correct, intent_correct_after, ref, hyp)
        "US": [("pay_bill", True, True, "pay my bill", "pay my bill"),
               ("reset_password", True, True, "reset password", "reset password"),
               ("unknown", True, True, "hello there", "hello there"),
               ("pay_bill", False, True, "pay the bill now", "play the bell now")],
        "India": [("pay_bill", False, False, "pay my bill", "bay my pill"),
                  ("report_outage", False, True, "internet is down", "inter net is dawn"),
                  ("unknown", True, True, "good morning", "good mourning"),
                  ("account_info", True, True, "check account", "check account")],
        "Canadian": [("unknown", True, True, "nice day", "nice day"),
                     ("unknown", True, True, "see you", "see ya")],
    }
    for group, items in spec.items():
        for i, (intent, ok, ok_after, ref, hyp) in enumerate(items):
            rows.append({
                "filename": f"{group.lower()}_{i:03d}.mp3", "transcribed_text": hyp,
                "accent_group": group, "true_transcript": ref, "true_intent": intent,
                "predicted_intent": intent if ok else "unknown",
                "intent_correct": ok, "intent_correct_after": ok_after,
            })
    df = pd.DataFrame(rows)
    for k, v in overrides.items():
        df[k] = v
    return df
