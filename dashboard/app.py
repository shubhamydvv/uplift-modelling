"""Ad targeting planner. Reads the saved results only."""
import sys
from pathlib import Path

import streamlit as st

HERE = Path(__file__).resolve().parent
sys.path[:0] = [p for p in (str(HERE), str(HERE.parent)) if p not in sys.path]
import data

st.set_page_config(page_title="Ad targeting planner", page_icon=":material/target:", layout="wide")
current = st.navigation([
    st.Page("views/planner.py", title="Campaign planner", icon=":material/target:", default=True),
    st.Page("views/people.py", title="Who responds", icon=":material/group:"),
    st.Page("views/trust.py", title="Can we trust it?", icon=":material/balance:"),
    st.Page("views/next_test.py", title="Plan a new test", icon=":material/science:"),
])
if not data.RESULTS.exists():
    st.error("There are no results yet. Run `python run.py`, then reload this page.")
    st.stop()
with st.sidebar:
    st.caption("Built on a public ad experiment by Criteo with 14 million people. Names and personal details were never included.")
current.run()
