import plotly.graph_objects as go
import streamlit as st

import data
from ui import CONTEXT, CONTRAST, INK, PRIMARY, chart, page, section, stats

r = data.results()
balance, effect, gap = r["balance"], r["ad_effect"], r["uplift_model_minus_baseline"]
saw = effect["value"] / r["saw_ad_share"]
unclear = gap["interval"][0] < 0 < gap["interval"][1]

page(f"A careless comparison makes the ad look {r['misleading_effect'] / r['effect_on_those_who_saw_it']:.1f} times better than it is",
     "Good decisions need honest numbers, so this project checks the experiment before it trusts any result.")

section("Three answers to the same question: what does the ad do for people who see it?",
        "Extra buyers per 10,000 people who saw the ad.")
fig = go.Figure(go.Bar(
    x=[r["misleading_effect"], r["simple_effect"] / r["saw_ad_share"], r["effect_on_those_who_saw_it"]],
    y=["Saw the ad vs did not", "Chosen vs not chosen", "Chosen vs not chosen, corrected"], orientation="h", width=0.55,
    marker=dict(color=[CONTRAST, CONTEXT, PRIMARY], cornerradius=3), textposition="outside", texttemplate="%{x:,.0f}",
    textfont=dict(color=INK), hoverinfo="skip", cliponaxis=False))
fig.update_xaxes(range=[0, r["misleading_effect"] * 1.1])
fig.update_yaxes(autorange="reversed", showgrid=False, tickfont=dict(color=INK))
chart(fig, 230)
st.markdown(
    "- **Saw the ad vs did not** is misleading. Active shoppers see more ads, and they also buy more anyway.\n"
    "- **Chosen vs not chosen** is fairer, because Criteo chose the people before anyone saw an ad.\n"
    "- **Corrected** also fixes a small difference between the two groups. This is the answer we use.")

section("Were the two groups really alike?")
stats([
    ("Difference before correction", f"{balance['gap_before']:+.1%}", "in how likely they were to buy anyway", "bad"),
    ("Difference after correction", f"{balance['gap_after']:+.1%}", "close to zero is what we want", "good"),
    ("Could we guess who was chosen?", f"{balance['auc']:.3f}", "0.5 means a perfectly random choice"),
    ("Saw the ad without being chosen", f"{r['exposed_in_control']:,}", "the groups did not mix", "good" if r["exposed_in_control"] == 0 else "bad"),
])

section("Did the clever models win?", "Each dot is a method's score on unseen people. Lines show the 95% interval. Further right is better.")
models = sorted(r["models"].items(), key=lambda kv: kv[1]["qini"])
score = [m["qini"] for _, m in models]
fig = go.Figure(go.Scatter(
    x=score, y=[k + (" (used here)" if k == r["chosen"] else "") for k, _ in models], mode="markers",
    marker=dict(size=13, color=[PRIMARY if k == r["chosen"] else CONTEXT for k, _ in models]),
    error_x=dict(type="data", symmetric=False, array=[m["qini_interval"][1] - m["qini"] for _, m in models],
                 arrayminus=[m["qini"] - m["qini_interval"][0] for _, m in models], color=INK, thickness=1.2, width=5),
    hovertemplate="%{y}: %{x:.2f}<extra></extra>"))
fig.update_xaxes(title="Score (Qini). 0 means no better than random", rangemode="tozero")
fig.update_yaxes(showgrid=False, tickfont=dict(color=INK))
chart(fig, 270)
st.markdown(
    f"The best uplift model minus the simple “{r['baseline'].lower()}” method is **{gap['value']:.2f}** "
    f"(95% interval {gap['interval'][0]:.2f} to {gap['interval'][1]:.2f}). "
    + ("The interval includes 0, so **the complex models are not clearly better**. We keep the method that did best on the validation data."
       if unclear else "The interval does not include 0, so the difference is real."))
