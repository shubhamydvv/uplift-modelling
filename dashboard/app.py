"""Who should see the ad? Reads the saved results only."""
import json
from pathlib import Path

import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

RESULTS = Path(__file__).resolve().parents[1] / "data" / "results.json"
BLUE, ORANGE, GREY, GRID, INK = "#257de0", "#f47230", "#666666", "#e7e7e7", "#191919"

st.set_page_config(page_title="Ad targeting", layout="wide")
st.title("Who should see the ad?")
if not RESULTS.exists():
    st.error("No results yet. Run `python run.py` first.")
    st.stop()

r = json.loads(RESULTS.read_text())
chosen, other = r["chosen"], r["uplift_model"] if r["uplift_model"] != r["chosen"] else r["baseline"]
share = np.arange(0, 101)
with_zero = lambda curve: np.concatenate([[0.0], curve])
test = {k: with_zero(r["curves"]["test"][k]) for k in (chosen, other)}
valid = with_zero(r["curves"]["valid"][chosen])
effect = r["ad_effect"]
st.caption(f"Ad experiment with {r['people']:,} people from Criteo. "
           f"Results use {r['test_people']:,} people the models never saw, corrected for small "
           "differences between the group chosen for the ad and the group that was not.")

st.sidebar.header("Your business")
value = st.sidebar.number_input("Profit from one extra buyer (£)", 0.0, 10_000.0, 20.0, 1.0)
cost = st.sidebar.number_input("Cost to target 1,000 people (£)", 0.0, 10_000.0, 10.0, 1.0)
st.sidebar.caption("These two numbers are examples, not from the data. Change them to fit a real campaign.")

spend = share / 100 * 10_000 * cost / 1_000
best = int(np.argmax(valid * value - spend))  # chosen on validation data, reported on test data
profit = test[chosen] * value - spend

tiles = st.columns(4)
tiles[0].metric("Extra buyers per 10,000", f"{effect['value']:.1f}",
                help=f"95% interval: {effect['low']:.1f} to {effect['high']:.1f}")
tiles[1].metric("Buyers without the ad", f"{r['buyers_without_ad']['value']:.1f} per 10,000")
tiles[2].metric("Extra buyers from the top 20%", f"{r['models'][chosen]['gain_share']['20']:.0%}")
tiles[3].metric("Most profitable plan", f"Top {best}%" if 0 < best < 100 else "Everyone" if best else "Nobody",
                help="Uses the two numbers in the sidebar")


def style(fig, x_title, y_title):
    fig.update_layout(height=400, margin=dict(l=8, r=16, t=32, b=8), plot_bgcolor="#ffffff", hovermode="x unified",
                      font=dict(family='system-ui, "Segoe UI", sans-serif', color=GREY, size=13),
                      legend=dict(orientation="h", y=1.12, x=0))
    fig.update_xaxes(title=x_title, showgrid=False, zeroline=False, automargin=True)
    fig.update_yaxes(title=y_title, gridcolor=GRID, zeroline=True, zerolinecolor="#c2c2c2", automargin=True)
    return fig


left, right = st.columns(2, gap="large")
with left:
    st.subheader("A small group brings most of the extra buyers")
    band = np.vstack([[0, 0], r["curve_interval"]])
    fig = go.Figure()
    fig.add_scatter(x=np.r_[share, share[::-1]], y=np.r_[band[:, 1], band[::-1, 0]], fill="toself",
                    fillcolor="rgba(37,125,224,0.15)", line=dict(width=0), hoverinfo="skip", name="95% interval")
    fig.add_scatter(x=share, y=share / 100 * test[chosen][-1], line=dict(color="#9c9c9c", width=2),
                    name="Random choice", hovertemplate="%{y:.1f}")
    fig.add_scatter(x=share, y=test[other], line=dict(color=ORANGE, width=2), name=other, hovertemplate="%{y:.1f}")
    fig.add_scatter(x=share, y=test[chosen], line=dict(color=BLUE, width=2), name=f"{chosen} (chosen)",
                    hovertemplate="%{y:.1f}")
    fig.update_xaxes(ticksuffix="%")
    st.plotly_chart(style(fig, "Share of people shown the ad", "Extra buyers per 10,000 people"), width="stretch")
with right:
    st.subheader("The ad barely changes anyone else")
    names = [f"{i * 10}-{i * 10 + 10}%" for i in range(10)]
    fig = go.Figure(go.Bar(x=names, y=r["groups"]["uplift"], width=0.6, marker=dict(color=BLUE, cornerradius=4),
                           error_y=dict(array=r["groups"]["error"], color=INK, thickness=1, width=3),
                           hovertemplate="%{y:.1f} extra buyers<extra></extra>"))
    st.plotly_chart(style(fig, "People ranked by the model, best first", "Extra buyers per 10,000 in the group"),
                    width="stretch")

st.subheader("Profit per 10,000 people")
plans = pd.DataFrame({"Plan": [f"Best plan for these numbers (top {best}%)", "Show everyone", "Show nobody"],
                      "People shown the ad": [best * 100, 10_000, 0],
                      "Extra buyers": [test[chosen][best], test[chosen][-1], 0.0],
                      "Profit": [profit[best], profit[-1], 0.0]})
st.dataframe(plans, hide_index=True, width="stretch", column_config={
    "People shown the ad": st.column_config.NumberColumn(format="localized"),
    "Extra buyers": st.column_config.NumberColumn(format="%.1f"),
    "Profit": st.column_config.NumberColumn(format="£%.0f")})

st.subheader("Comparing the methods")
rows = [{"Method": k + (" (chosen)" if k == chosen else ""), "Score (Qini)": m["qini"],
         "95% interval": "{:.2f} to {:.2f}".format(*m["qini_interval"]),
         "Extra buyers from top 20%": m["gain_share"]["20"] * 100} for k, m in r["models"].items()]
st.dataframe(pd.DataFrame(rows), hide_index=True, width="stretch", column_config={
    "Score (Qini)": st.column_config.NumberColumn(format="%.2f", help="Higher is better. 0 means no better than random."),
    "Extra buyers from top 20%": st.column_config.NumberColumn(format="%.0f%%")})
gap = r["uplift_model_minus_baseline"]
st.caption("Best uplift model minus likely buyers: {:.2f}, 95% interval {:.2f} to {:.2f}. "
           .format(gap["value"], *gap["interval"])
           + ("The interval includes 0, so neither is clearly better."
              if gap["interval"][0] < 0 < gap["interval"][1] else "The interval does not include 0."))
