"""One look for every page: colours, headline figures and chart styling."""
from html import escape

import plotly.graph_objects as go
import streamlit as st

PRIMARY, CONTRAST, CONTEXT = "#7a3e9d", "#d9730d", "#b3a9ba"
INK, MUTED, LINE = "#241a2b", "#665a6e", "#e4dde8"
FONT = "'Schibsted Grotesk', 'Segoe UI', sans-serif"

CSS = f"""<style>
.stMainBlockContainer {{ max-width: 1180px; padding-top: 2.75rem; }}
h1 {{ text-wrap: balance; letter-spacing: -0.015em; }}
.lead {{ max-width: 70ch; color: {MUTED}; font-size: 1.05rem; line-height: 1.5; margin: 0; }}
.stats {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); margin: .5rem 0 1rem;
         border-top: 3px solid {PRIMARY}; border-bottom: 1px solid {LINE}; }}
.stat {{ padding: .9rem 1rem 1rem 0; }}
.stat .label {{ color: {MUTED}; font-size: .9rem; }}
.stat .value {{ color: {INK}; font-size: 1.75rem; font-weight: 600; line-height: 1.25; letter-spacing: -0.01em; }}
.stat .note {{ color: {MUTED}; font-size: .85rem; }}
.stat .good {{ color: #006c10; }} .stat .bad {{ color: #b3261e; }}
</style>"""


def page(title: str, lead: str) -> None:
    """Start a page with its main finding, then one sentence of context."""
    st.html(CSS)
    st.title(title, anchor=False)
    st.html(f'<p class="lead">{escape(lead)}</p>')


def section(title: str, note: str = "") -> None:
    st.subheader(title, anchor=False)
    if note:
        st.caption(note)


def stats(items: list[tuple]) -> None:
    """Headline figures: (label, value, note) or (label, value, note, 'good' | 'bad')."""
    cells = "".join(
        f'<div class="stat"><div class="label">{escape(label)}</div><div class="value">{escape(value)}</div>'
        f'<div class="note {tone[0] if tone else ""}">{escape(note)}</div></div>'
        for label, value, note, *tone in items)
    st.html(f'<div class="stats">{cells}</div>')


def chart(fig: go.Figure, height: int = 340, key: str | None = None, legend: bool = False) -> None:
    fig.update_layout(
        height=height, margin=dict(l=4, r=12, t=34 if legend else 10, b=4), showlegend=legend,
        plot_bgcolor="#ffffff", paper_bgcolor="#ffffff", font=dict(family=FONT, color=MUTED, size=13),
        legend=dict(orientation="h", y=1.02, yanchor="bottom", x=0, title=None),
        hoverlabel=dict(bgcolor="#ffffff", bordercolor=LINE, font=dict(family=FONT, color=INK, size=13)),
    )
    fig.update_xaxes(title_standoff=12, gridcolor=LINE, zeroline=False, automargin=True, ticklabelstandoff=6)
    fig.update_yaxes(title_standoff=18, gridcolor=LINE, zeroline=False, automargin=True, ticklabelstandoff=6)
    st.plotly_chart(fig, width="stretch", key=key, theme=None, config={"displayModeBar": False})
