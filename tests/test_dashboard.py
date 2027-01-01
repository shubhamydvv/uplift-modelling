from pathlib import Path

import numpy as np
import pytest
from streamlit.testing.v1 import AppTest

from uplift.planning import SHARE, people_needed, profit, with_zero

DASHBOARD = Path(__file__).resolve().parents[1] / "dashboard"


def opened(name):
    app = AppTest.from_file(str(DASHBOARD / name), default_timeout=60).run()
    assert not app.exception and not app.error
    return app


@pytest.mark.parametrize("name", ["app.py", "views/people.py", "views/trust.py", "views/next_test.py"])
def test_pages_open(name):
    assert opened(name).title


def test_planner_reacts_to_the_business_numbers():
    app = opened("views/planner.py")
    assert app.title[0].value.startswith("Show the ad to the top")
    app.number_input[1].set_value(0.0).run()  # a buyer is worth nothing
    assert app.title[0].value == "Show the ad to nobody"
    app.number_input[1].set_value(50.0).run()
    app.number_input[2].set_value(0.0).run()  # ads are free
    assert not app.exception and "nobody" not in app.title[0].value


def test_profit_by_hand():
    curve = with_zero(np.linspace(0.1, 10, 100))  # everyone: 10 extra buyers per 10,000
    result = profit(curve, 20_000, 30, 5)
    assert len(result) == len(SHARE) and result[0] == 0
    assert result[-1] == pytest.approx(20 * 30 - 20 * 5)


def test_people_needed_finds_the_gain_as_often_as_promised():
    """Run many pretend experiments of the suggested size and count how often the gain is found."""
    base, extra, share = 0.05, 0.02, 0.7
    n = people_needed(base, extra, share)
    ad, no_ad = int(n * share), n - int(n * share)
    rng = np.random.default_rng(1)
    a, b = rng.binomial(ad, base + extra, 20_000) / ad, rng.binomial(no_ad, base, 20_000) / no_ad
    z = (a - b) / np.sqrt(a * (1 - a) / ad + b * (1 - b) / no_ad)
    assert np.mean(z > 1.96) == pytest.approx(0.8, abs=0.02)
