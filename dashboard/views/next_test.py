import numpy as np
import plotly.graph_objects as go
import streamlit as st

import data
from ui import CONTRAST, INK, PRIMARY, chart, page, section, stats
from uplift.planning import people_needed

r = data.results()
head = st.container()
a, b, c = st.columns(3, gap="large")
base = a.number_input("Buyers without the ad, per 10,000", 0.1, 5_000.0, round(r["buyers_without_ad"]["value"], 1), 1.0)
extra = b.number_input("Smallest gain worth finding, per 10,000", 0.1, 4_000.0, round(r["ad_effect"]["value"], 1), 0.5)
share = c.slider("Share of people who get the ad", 10, 90, 50, 5, format="%d%%")
need = lambda gain: people_needed(base / 1e4, gain / 1e4, share / 100)
total = need(extra)
with head:
    page(f"You need about {float(f'{total:.2g}'):,.0f} people",
         "Small gains hide in random noise, so a test that is too small often misses them. "
         "This size finds the gain 80% of the time, and raises a false alarm 5% of the time.")
stats([
    ("Get the ad", f"{total * share / 100:,.0f}", "people"),
    ("Do not get the ad", f"{total * (1 - share / 100):,.0f}", "people, for comparison"),
    ("To find a gain half as big", f"{need(extra / 2) / total:.1f} times", "as many people"),
    ("With an even split", f"{people_needed(base / 1e4, extra / 1e4, 0.5):,}", "people in total"),
])
section("Smaller gains need far bigger tests", "People needed for each size of gain, with your numbers.")
gains = np.geomspace(extra / 4, extra * 4, 60)
fig = go.Figure(go.Scatter(x=gains, y=[need(g) for g in gains], mode="lines", line=dict(color=PRIMARY, width=2.5),
                           hovertemplate="Gain of %{x:.1f} per 10,000: %{y:,.0f} people<extra></extra>"))
fig.add_scatter(x=[extra], y=[total], mode="markers+text", text=["  Your test"], textposition="top right", textfont=dict(color=INK),
                marker=dict(size=14, color=CONTRAST, line=dict(color="#ffffff", width=2)), hoverinfo="skip")
fig.update_xaxes(title="Extra buyers per 10,000", showgrid=False, rangemode="tozero")
fig.update_yaxes(title="People needed", tickformat="~s", rangemode="tozero")
chart(fig, 380)
