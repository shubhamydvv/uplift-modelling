"""Real data never shows the true effect per person, so test on made-up data where we know it."""
import hashlib

import numpy as np
import pytest

from uplift.evaluate import BINS, assign_bins, bootstrap, effect_scores, gain_curve, qini
from uplift.models import MODELS, ad_chance
from uplift.prepare import download


def experiment(n, seed, unfair=False):
    """Feature 0 drives normal buying. Feature 1 drives the ad's effect. They are unrelated.

    unfair: likely buyers are also chosen for the ad more often, as in the real data.
    """
    rng = np.random.default_rng(seed)
    X = rng.random((n, 4)).astype(np.float32)
    chance = 0.75 + 0.2 * X[:, 0] if unfair else np.full(n, 0.85)
    t = rng.random(n) < chance
    effect = 0.08 * (X[:, 1] > 0.7)
    y = rng.random(n) < 0.02 + 0.15 * X[:, 0] + effect * t
    order = np.argsort(~t, kind="stable")  # sorted by who was chosen for the ad, like the real file
    return X[order], t[order], y[order], effect[order], chance[order]


def known_scores(t, y, chance):
    """Effect scores that use only the true chances, without any buying-rate model."""
    return effect_scores(t, y, chance, np.zeros(len(t)), np.zeros(len(t)))


def score(values, effects):
    return float(qini(gain_curve(assign_bins(values), effects)))


@pytest.fixture(scope="module")
def results():
    X, t, y, _, _ = experiment(300_000, 1, unfair=True)
    Z, _, _, effect, _ = experiment(300_000, 2, unfair=True)
    chance = ad_chance(X, t)(X)
    # Here the true effect is known, so rankings can be judged without noise.
    found = {name: score(learn(X, t, y.astype(np.float32), chance)(Z), effect) for name, learn in MODELS.items()}
    return found, score(effect, effect)


@pytest.mark.parametrize("name", ["Two models", "One model", "Direct effect"])
def test_uplift_models_find_people_the_ad_changes(results, name):
    found, perfect = results
    assert found[name] > 0.85 * perfect
    # The ad itself creates buyers, so "likely buyers" gets part of the way, but clearly not as far.
    assert found[name] > 1.3 * found["Likely buyers"]


def test_correction_recovers_the_true_effect_from_unfair_groups():
    """The same steps as the real analysis: every model is trained on other people."""
    X, t, y, _, _ = experiment(400_000, 3, unfair=True)
    Z, tz, yz, effect, _ = experiment(400_000, 4, unfair=True)
    chance = ad_chance(X, t)
    rates = [m.inplace_predict(Z) for m in MODELS["Two models"](X, t, y.astype(np.float32), chance(X)).parts]
    scores = effect_scores(tz, yz, chance(Z), *rates)
    truth, error = effect.mean(), scores.std() / np.sqrt(len(scores))
    assert yz[tz].mean() - yz[~tz].mean() > truth + 4 * error  # the simple comparison is clearly wrong
    assert abs(scores.mean() - truth) < 3 * error


def test_useless_scores_earn_nothing_even_when_rows_are_sorted():
    _, t, y, effect, chance = experiment(300_000, 5)
    effects = known_scores(t, y, chance)
    assert abs(score(np.zeros(len(t)), effects)) < 0.15 * score(effect, effects)


def test_bootstrap_interval_matches_repeated_experiments():
    """The interval's width should match how much results really vary between experiments."""
    repeats = (experiment(60_000, s) for s in range(100, 160))
    spread = np.std([score(effect, known_scores(t, y, chance)) for _, t, y, effect, chance in repeats])
    _, t, y, effect, chance = experiment(60_000, 6)
    bins = assign_bins(effect)
    samples = bootstrap({"a": bins, "b": bins}, known_scores(t, y, chance))
    assert samples["a"].shape == (1000, BINS)
    np.testing.assert_array_equal(samples["a"], samples["b"])  # paired: same resample for each model
    assert np.std(qini(samples["a"])) == pytest.approx(spread, rel=0.35)


def test_download_keeps_only_a_matching_file(tmp_path):
    source = tmp_path / "source.bin"
    source.write_bytes(b"hello" * 1000)
    good = hashlib.sha256(source.read_bytes()).hexdigest()
    download(source.as_uri(), tmp_path / "good.bin", good)
    assert (tmp_path / "good.bin").read_bytes() == source.read_bytes()
    with pytest.raises(ValueError):
        download(source.as_uri(), tmp_path / "bad.bin", "0" * 64)
    assert not (tmp_path / "bad.bin").exists()
