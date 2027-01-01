"""Download the Criteo uplift data, check it is the right file, and save it in a fast format."""
import hashlib
import urllib.request
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RAW = DATA / "criteo-research-uplift-v2.1.csv.gz"
TABLE = DATA / "criteo.parquet"
URL = "https://huggingface.co/datasets/criteo/criteo-uplift/resolve/main/criteo-research-uplift-v2.1.csv.gz"
SHA256 = "2716e1bf0fd157a93b5bf86924d9088419dfbac2022c6cd90030220634f616dc"

FEATURES = [f"f{i}" for i in range(12)]
OUTCOMES = ["treatment", "conversion", "visit", "exposure"]


def fingerprint(source, copy_to=None) -> str:
    """SHA-256 of a stream, optionally saving the same bytes while reading them."""
    digest = hashlib.sha256()
    while chunk := source.read(1 << 20):
        digest.update(chunk)
        if copy_to:
            copy_to.write(chunk)
    return digest.hexdigest()


def download(url: str = URL, target: Path = RAW, expected: str = SHA256) -> None:
    """Keep the file only if it matches the fingerprint published by Hugging Face."""
    target.parent.mkdir(exist_ok=True)
    if target.exists():
        for _ in range(3):  # a rare one-off read error should not condemn a good file
            with target.open("rb") as file:
                found = fingerprint(file)
            if found == expected:
                break
    else:
        partial = target.with_suffix(".part")
        with urllib.request.urlopen(url, timeout=60) as source, partial.open("wb") as file:
            found = fingerprint(source, file)
        if found == expected:
            partial.replace(target)
    if found != expected:
        raise ValueError(f"{target.name} is damaged or has changed. Remove it and run again.")

def convert() -> None:
    types = {name: "FLOAT" for name in FEATURES} | {name: "TINYINT" for name in OUTCOMES}
    partial = TABLE.with_name("unfinished.parquet")
    with duckdb.connect() as con:
        # Naming every column and type makes a changed or broken file fail instead of loading wrongly.
        con.execute(f"""copy (select * from read_csv('{RAW.as_posix()}', header = true, columns = {types}))
                        to '{partial.as_posix()}' (format parquet)""")
        missing = " or ".join(f"{c} is null" for c in FEATURES + OUTCOMES)
        if con.execute(f"select count(*) from '{partial.as_posix()}' where {missing}").fetchone()[0]:
            raise ValueError("The data has missing values, which was not expected.")
    partial.replace(TABLE)

def prepare() -> None:
    if not TABLE.exists():
        download()
        convert()
