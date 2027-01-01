import json
from pathlib import Path

from streamlit.testing.v1 import AppTest

from uplift.analyse import RESULTS
from uplift.prepare import FEATURES, OUTCOMES


def test_results_are_consistent():
    r = json.loads(RESULTS.read_text())
    assert r["people"] == 13_979_592
    assert r["exposed_in_control"] == 0
    assert r["chosen"] == max(r["models"], key=lambda k: r["models"][k]["valid_qini"])
    ends = {round(c[-1], 6) for c in r["curves"]["test"].values()}
    assert len(ends) == 1  # showing everyone the ad gives the same answer for every model


def test_models_cannot_see_what_happened_after_the_ad():
    assert not set(FEATURES) & set(OUTCOMES)


def test_dashboard_loads():
    page = Path(__file__).resolve().parents[1] / "dashboard" / "app.py"
    app = AppTest.from_file(str(page), default_timeout=60).run()
    assert not app.exception
    app.number_input[0].set_value(0.0).run()  # no value per buyer: the best plan is to show no ads
    assert not app.exception
    assert app.metric[3].value == "Nobody"
