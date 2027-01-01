"""Save the results for the web app: python export_web.py

The web app does its own planning sums. This script saves answers from the Python code in
web/tests, so the tests can prove that both agree.
"""
import json
from pathlib import Path

import numpy as np

from uplift.planning import people_needed, profit, with_zero

ROOT = Path(__file__).resolve().parent
BUILT, ONLINE = (ROOT / folder / "results.json" for folder in ("data", "online_data"))
OUT, TESTS = ROOT / "web" / "public" / "data", ROOT / "web" / "tests"


def save(path: Path, content) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, separators=(",", ":"), allow_nan=False), encoding="utf-8")


if __name__ == "__main__":
    results = json.loads((BUILT if BUILT.exists() else ONLINE).read_text(encoding="utf-8"))
    save(OUT / "results.json", results)
    chosen = results["chosen"]
    plans = []
    for people, value, cost in ((1_000_000, 20, 10), (250_000, 5, 12.5), (1_000_000, 0, 10), (40_000, 300, 0)):
        best = int(np.argmax(profit(with_zero(results["curves"]["valid"][chosen]), people, value, cost)))
        money = profit(with_zero(results["curves"]["test"][chosen]), people, value, cost)
        plans.append({"people": people, "value": value, "cost": cost, "best": best, "profit": float(money[best])})
    sizes = [{"base": b, "extra": e, "share": s, "people": people_needed(b / 1e4, e / 1e4, s)}
             for b, e, s in ((21.3, 8.7, 0.5), (500, 50, 0.85), (2, 0.5, 0.1))]
    save(TESTS / "expected.json", {"plans": plans, "sizes": sizes})
    print("Saved results.json")
