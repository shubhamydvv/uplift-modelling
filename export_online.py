"""Save the results that the online dashboard uses: python export_online.py"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent

if __name__ == "__main__":
    (ROOT / "online_data").mkdir(exist_ok=True)
    shutil.copy(ROOT / "data" / "results.json", ROOT / "online_data")
