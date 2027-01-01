import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

import data
from ui import CONTRAST, INK, PRIMARY, chart, page, section, stats
from uplift.planning import SHARE, profit, with_zero

r = data.results()
chosen = r["chosen"]
head = st.container()
a, b, c = st.columns(3, gap="large")
people = a.number_input("People you could reach", 1_000, 100_000_000, 1_000_000, 100_000)
value = b.number_input("Profit from one extra buyer (£)", 0.0, 10_000.0, 20.0, 1.0)
cost = c.number_input("Cost to show the ad to 1,000 people (£)", 0.0, 10_000.0, 10.0, 1.0)

best = int(np.argmax(profit(data.curve(chosen, "valid"), people, value, cost)))  # chosen on validation data
buyers = data.curve(chosen)
money = profit(buyers, people, value, cost)  # reported on test data
low, high = (profit(with_zero([row[i] for row in r["curve_interval"]]), people, value, cost) for i in (0, 1))
plan = "nobody" if best == 0 else "everyone" if best == 100 else f"the top {best}%"
with head:
    page(f"Show the ad to {plan}" + (f" and make about {data.pounds(money[best])}" if best else ""),
         "Enter your own numbers. The plan finds how many people to target before the cost is higher than the gain. "
         "The starting numbers are examples, not from the data.")
stats([
    ("People who see the ad", f"{best / 100 * people:,.0f}", f"of {people:,}"),
    ("Extra buyers", f"{buyers[best] * people / 10_000:,.0f}", "who would not have bought without the ad"),
    ("Ad spend", data.pounds(best / 100 * people * cost / 1_000), f"saves {data.pounds((100 - best) / 100 * people * cost / 1_000)} against showing everyone"),
    ("Likely profit range", f"{data.pounds(low[best])} to {data.pounds(high[best])}" if best else "£0", "95% interval"),
])

section("Where extra ads stop paying", "Profit if you show the ad to only the top people. The shaded area is the 95% interval. "
        "The plan was chosen on separate data, so it may sit slightly away from the highest point.")
percent = SHARE * 100
fig = go.Figure()
fig.add_scatter(x=np.r_[percent, percent[::-1]], y=np.r_[high, low[::-1]], fill="toself", fillcolor="rgba(122,62,157,0.13)",
                line=dict(width=0), hoverinfo="skip")
fig.add_scatter(x=percent, y=money, mode="lines", line=dict(color=PRIMARY, width=2.5), hovertemplate="Top %{x:.0f}%: £%{y:,.0f}<extra></extra>")
fig.add_scatter(x=[best], y=[money[best]], mode="markers+text", text=["  Best plan"], textposition="top right", textfont=dict(color=INK),
                marker=dict(size=14, color=CONTRAST, line=dict(color="#ffffff", width=2)), hoverinfo="skip", cliponaxis=False)
fig.add_hline(y=0, line=dict(color=INK, width=1))
fig.update_xaxes(ticksuffix="%", title="Share of people shown the ad", showgrid=False)
fig.update_yaxes(tickprefix="£", tickformat="~s")
chart(fig, 400)

section("Compare the plans")
half = 50
st.dataframe(pd.DataFrame([{
    "Plan": name, "People shown the ad": round(k / 100 * people), "Extra buyers": round(buyers[k] * people / 10_000),
    "Ad spend (£)": round(k / 100 * people * cost / 1_000), "Profit (£)": round(money[k])}
    for name, k in ((f"Best plan: {plan}", best), ("The top half", half), ("Everyone", 100))]),
    hide_index=True, width="stretch", column_config={"Plan": st.column_config.TextColumn(width="medium"), **{
        n: st.column_config.NumberColumn(format="localized") for n in ("People shown the ad", "Extra buyers", "Ad spend (£)", "Profit (£)")}})
