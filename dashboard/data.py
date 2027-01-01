"""Loads the saved results."""
import json
from pathlib import Path

import streamlit as st

from uplift.planning import with_zero

RESULTS = Path(__file__).resolve().parents[1] / "data" / "results.json"


@st.cache_data
def _load(modified: float) -> dict:
    return json.loads(RESULTS.read_text(encoding="utf-8"))


def results() -> dict:
    return _load(RESULTS.stat().st_mtime)


def curve(model: str, part: str = "test"):
    return with_zero(results()["curves"][part][model])


def pounds(value: float) -> str:
    return f"{'-' if round(value) < 0 else ''}£{abs(value):,.0f}"
