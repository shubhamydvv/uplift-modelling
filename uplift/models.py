"""Four ways to decide who should see the ad.

X: features, t: chosen for the ad, y: bought, chance: probability of being chosen for the ad.
"""
import numpy as np
import xgboost as xgb

BASE = {"tree_method": "hist", "max_bin": 128, "eta": 0.1, "max_depth": 5, "min_child_weight": 10,
        "subsample": 0.8, "seed": 7, "nthread": 8}


def fit(X, y, rounds=100, weight=None, **changes) -> xgb.Booster:
    params = {**BASE, "objective": "binary:logistic", **changes}
    data = xgb.QuantileDMatrix(X, y, weight=weight, max_bin=params["max_bin"])
    return xgb.train(params, data, rounds)


def ad_chance(X, t):
    """Probability that someone with these features was chosen for the ad."""
    model = fit(X, t)
    return lambda Z: np.clip(model.inplace_predict(Z), 0.05, 0.99)


def likely_buyer(X, t, y, chance):
    """Common practice: target whoever is most likely to buy, ignoring whether the ad matters."""
    model = fit(X, y)
    return lambda Z: model.inplace_predict(Z)


def two_models(X, t, y, chance):
    """T-learner: predict buying with the ad and without it, then subtract."""
    with_ad, without_ad = fit(X[t], y[t]), fit(X[~t], y[~t])
    predict = lambda Z: with_ad.inplace_predict(Z) - without_ad.inplace_predict(Z)
    predict.parts = with_ad, without_ad
    return predict


def one_model(X, t, y, chance):
    """S-learner: one model that is told whether the ad was shown. Ask it both ways."""
    model = fit(np.column_stack([X, t.astype(np.float32)]), y)

    def predict(Z):
        ones = np.ones((len(Z), 1), np.float32)
        return model.inplace_predict(np.hstack([Z, ones])) - model.inplace_predict(np.hstack([Z, 0 * ones]))
    return predict


def direct(X, t, y, chance):
    """R-learner: learn the ad's effect directly.

    Half the data predicts normal buying. The other half learns what the ad adds to that.
    """
    first = np.random.default_rng(11).random(len(X)) < 0.5  # never split by position: files are often sorted
    normal = fit(X[first], y[first])
    rest = X[~first]
    residual_t = t[~first].astype(np.float32) - chance[~first]
    target = (y[~first] - normal.inplace_predict(rest)) / residual_t
    model = fit(rest, target, rounds=60, weight=residual_t**2, objective="reg:squarederror",
                max_depth=3, min_child_weight=2000, base_score=0.0)
    return lambda Z: model.inplace_predict(Z)


MODELS = {"Likely buyers": likely_buyer, "Two models": two_models,
          "One model": one_model, "Direct effect": direct}
