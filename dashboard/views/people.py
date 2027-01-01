import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

import data
from ui import CONTEXT, CONTRAST, INK, PRIMARY, chart, page, section, stats

r = data.results()
chosen, groups = r["chosen"], r["groups"]
other = r["uplift_model"] if r["uplift_model"] != chosen else r["baseline"]
top = r["models"][chosen]

page(f"The top 20% of people bring {top['gain_share']['20']:.0%} of the extra buyers",
     f"Measured on {r['test_people']:,} people the models never saw. An extra buyer is someone who bought because of the ad.")
effect, without = r["ad_effect"], r["buyers_without_ad"]["value"]
stats([
    ("Buyers without the ad", f"{without:.1f}", "per 10,000 people"),
    ("Extra buyers from the ad", f"{effect['value']:.1f}", f"per 10,000, likely {effect['low']:.1f} to {effect['high']:.1f}"),
    ("Increase", f"{effect['value'] / without:.0%}", "more buyers than without the ad"),
    ("Top 10% alone", f"{top['gain_share']['10']:.0%}", "of all extra buyers"),
])

section("The ad changes one group and barely touches the rest",
        "People ranked by the model and split into ten equal groups. Lines show the 95% interval.")
names = ["Top 10%"] + [f"{i * 10} to {i * 10 + 10}%" for i in range(1, 10)]
fig = go.Figure(go.Bar(x=names, y=groups["uplift"], width=0.65, error_y=dict(array=groups["error"], color=INK, thickness=1, width=4),
                       marker=dict(color=[PRIMARY if u - e > 0 else CONTEXT for u, e in zip(groups["uplift"], groups["error"])], cornerradius=3),
                       hovertemplate="%{x}: %{y:.1f} extra buyers per 10,000<extra></extra>"))
fig.update_xaxes(showgrid=False)
fig.update_yaxes(title="Extra buyers per 10,000", zeroline=True, zerolinecolor=INK)
chart(fig, 360)
st.caption("Purple groups clearly gain from the ad. Grey groups could have no gain at all.")

section("Three ways to choose people", "The higher the line rises early, the better the method finds the right people.")
share = np.arange(101)
fig = go.Figure()
for name, curve, colour in ((f"{chosen} (used here)", data.curve(chosen), PRIMARY), (other, data.curve(other), CONTRAST),
                            ("Random choice", share / 100 * data.curve(chosen)[-1], CONTEXT)):
    fig.add_scatter(x=share, y=curve, mode="lines", name=name, line=dict(color=colour, width=2.5), hovertemplate="%{y:.1f}")
fig.update_layout(hovermode="x unified")
fig.update_xaxes(ticksuffix="%", title="Share of people shown the ad", showgrid=False)
fig.update_yaxes(title="Extra buyers per 10,000", rangemode="tozero")
chart(fig, 380, legend=True)
with st.expander("Show as a table"):
    st.dataframe(pd.DataFrame({"Group": names, "Extra buyers per 10,000": np.round(groups["uplift"], 1),
                               "Plus or minus": np.round(groups["error"], 1)}), hide_index=True, width="stretch")
