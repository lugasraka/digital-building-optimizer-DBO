"""Regenerates golden snapshots. Review diffs before committing."""
import subprocess
import sys
from pathlib import Path

GOLDEN_DIR = Path("backend/tests/golden")


if __name__ == "__main__":
    for f in GOLDEN_DIR.glob("*.json"):
        f.unlink()

    # The test creates one missing golden and fails by design. Loop until all
    # snapshots exist, but stop if a run creates nothing new (a real failure).
    before = set(GOLDEN_DIR.glob("*.json"))
    code = 1
    for _ in range(10):
        code = subprocess.call([sys.executable, "-m", "pytest",
                                "tests/test_baseline.py::test_golden_snapshots"],
                               cwd="backend")
        after = set(GOLDEN_DIR.glob("*.json"))
        if code == 0 or after == before:
            break
        before = after
    raise SystemExit(code)
