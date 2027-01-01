"""Check the experiment, train the models, choose one on validation data, and test it once."""
import json
import time

import duckdb
import numpy as np
from sklearn.metrics import roc_auc_score

from .evaluate import assign_bins, bootstrap, effect_scores, gain_curve, qini
from .models import MODELS, ad_chance
from .prepare import DATA, FEATURES, TABLE

RESULTS = DATA / "results.json"
BASELINE = "Likely buyers"


def load():
    with duckdb.connect() as con:
        con.execute("set preserve_insertion_order = true")  # keeps the train/test split repeatable
        table = con.execute(f"select * exclude (visit) from '{TABLE.as_posix()}'").fetchnumpy()
    X = np.column_stack([table.pop(name) for name in FEATURES]).astype(np.float32)
    return X, {k: np.asarray(table[k]).astype(bool) for k in ("treatment", "conversion", "exposure")}

def average(values) -> dict:
    """Average per 10,000 people, with a 95% interval."""
    error = 1.96 * values.std() / np.sqrt(len(values))
    return {k: float(v * 1e4) for k, v in
            (("value", values.mean()), ("low", values.mean() - error), ("high", values.mean() + error))}


def interval(samples) -> list:
    return np.percentile(samples, [2.5, 97.5], axis=0).T.tolist()


def main(output=RESULTS) -> dict:
    start = time.perf_counter()
    say = lambda text: print(f"[{time.perf_counter() - start:4.0f}s] {text}", flush=True)
    X, col = load()
    t, y, exposed = col["treatment"], col["conversion"], col["exposure"]
    people = {"people": len(X), "chosen_for_ad": float(t.mean()), "buy_rate": float(y.mean()),
              "exposed_in_control": int(exposed[~t].sum())}
    say(f"Loaded {len(X):,} people")

    # The file is sorted by who was chosen for the ad, so shuffle before splitting.
    order = np.random.default_rng(42).permutation(len(X))
    train, valid, test = np.split(order, [int(len(X) * 0.5), int(len(X) * 0.7)])
    Z = {"valid": X[valid], "test": X[test]}
    X, ttr, ytr = X[train], t[train], y[train].astype(np.float32)
    rows = {"valid": valid, "test": test}

    chance = ad_chance(X, ttr)
    e = {s: chance(Z[s]).astype(float) for s in Z}
    balance = roc_auc_score(t[test], e["test"])  # 0.5 would mean a perfectly random choice
    say(f"Could we predict who was chosen for the ad? AUC {balance:.4f}")

    bins = {"valid": {}, "test": {}}
    train_chance = chance(X)
    for name, learner in MODELS.items():
        predict = learner(X, ttr, ytr, train_chance)
        for s in Z:
            bins[s][name] = assign_bins(predict(Z[s]))
        if hasattr(predict, "parts"):  # the two buying-rate models also feed the correction
            rates = {s: [m.inplace_predict(Z[s]).astype(float) for m in predict.parts] for s in Z}
        say(f"Trained: {name}")

    effects = {s: effect_scores(t[rows[s]], y[rows[s]], e[s], *rates[s]) for s in Z}
    curves = {s: {k: gain_curve(b, effects[s]) for k, b in bins[s].items()} for s in Z}
    valid_qini = {k: float(qini(c)) for k, c in curves["valid"].items()}
    chosen = max(MODELS, key=valid_qini.get)
    uplift_model = max((k for k in MODELS if k != BASELINE), key=valid_qini.get)
    samples = bootstrap(bins["test"], effects["test"])
    say(f"Best on validation: {chosen}. Best uplift model: {uplift_model}")

    tt, yt, xt, et = t[test].astype(float), y[test].astype(float), exposed[test], e["test"]
    without = rates["test"][1]
    saw_share = float((tt * xt / et).mean())
    # Do the groups look alike in how likely they were to buy anyway, before and after weighting?
    gap = lambda wt, wc: float((np.average(without, weights=wt) / np.average(without, weights=wc)) - 1)
    share_at = lambda c, k: c[..., k - 1] / c[..., -1]
    groups = [average(effects["test"][bins["test"][chosen] // 10 == g]) for g in range(10)]
    results = {
        **people, "test_people": len(test), "test_buyers": int(yt.sum()),
        "balance": {"auc": float(balance), "gap_before": gap(tt, 1 - tt),
                    "gap_after": gap(tt / et, (1 - tt) / (1 - et)),
                    "chance_quantiles": np.quantile(et, [0, 0.01, 0.5, 0.99, 1]).tolist()},
        "ad_effect": average(effects["test"]),
        "simple_effect": float((yt[tt == 1].mean() - yt[tt == 0].mean()) * 1e4),
        "buyers_without_ad": average(without + (1 - tt) * (yt - without) / (1 - et)),
        # Only some people chosen for the ad actually saw it. Dividing by that share gives the effect
        # on those who saw it. Comparing seen with not seen directly is biased, because active
        # shoppers are both more likely to see an ad and more likely to buy.
        "saw_ad_share": saw_share,
        "effect_on_those_who_saw_it": float(effects["test"].mean() / saw_share * 1e4),
        "misleading_effect": float((yt[xt].mean() - yt[~xt].mean()) * 1e4),
        "chosen": chosen, "baseline": BASELINE, "uplift_model": uplift_model,
        "models": {k: {
            "valid_qini": valid_qini[k], "qini": float(qini(curves["test"][k])),
            "qini_interval": interval(qini(samples[k])),
            "gain_share": {p: float(share_at(curves["test"][k], p)) for p in (10, 20, 30, 50)},
            "gain_share_interval": {p: interval(share_at(samples[k], p)) for p in (10, 20, 30, 50)},
        } for k in MODELS},
        "uplift_model_minus_baseline": {
            "value": float(qini(curves["test"][uplift_model]) - qini(curves["test"][BASELINE])),
            "interval": interval(qini(samples[uplift_model]) - qini(samples[BASELINE]))},
        "groups": {"uplift": [g["value"] for g in groups],
                   "error": [g["high"] - g["value"] for g in groups]},
        "curves": {s: {k: c.tolist() for k, c in curves[s].items()} for s in curves},
        "curve_interval": interval(samples[chosen]),
    }
    output.write_text(json.dumps(results, indent=1))
    say("Saved results")
    return results
