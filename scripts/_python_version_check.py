"""
Shared Python version gate for this project.
Requires Python 3.12.x (any patch release).
"""

import sys

REQUIRED = (3, 12)


def ensure_python_3_12_12():
    """Exit unless running on Python 3.12.x. (Name kept for import compatibility.)"""
    current = sys.version_info[:2]
    if current != REQUIRED:
        current_str = ".".join(map(str, sys.version_info[:3]))
        raise SystemExit(
            f"❌ Python 3.12.x is required. You are running {current_str}.\n"
            "   Please create your venv with python3.12."
        )
