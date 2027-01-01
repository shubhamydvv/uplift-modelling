"""The small copy used by the online dashboard must match the full build."""
import json

import data
import pytest


def test_online_results_match_the_build():
    small, full = (json.loads(f.read_text(encoding="utf-8")) for f in (data.ONLINE, data.BUILT))
    assert small.keys() == full.keys()
    assert small["ad_effect"] == pytest.approx(full["ad_effect"])
    for part, models in full["curves"].items():
        for name, curve in models.items():
            assert small["curves"][part][name] == pytest.approx(curve)
