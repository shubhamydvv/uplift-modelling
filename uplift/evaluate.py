"""Measure uplift models with an experiment, correcting for groups that are not perfectly balanced.

We never see what one person would do both with AND without the ad. `effect_scores` gives each
person a noisy estimate of the ad's effect that is right on average over any large group.
"""
import numpy as np

BINS = 100


def effect_scores(treated, bought, chance, with_ad, without_ad) -> np.ndarray:
    """Doubly robust scores.

    chance: probability that this person was chosen for the ad
    with_ad, without_ad: predicted buying rates, from models trained on other people
    The average is right if EITHER the chances or the predictions are right.
    """
    t, y = treated.astype(float), bought.astype(float)
    return (with_ad - without_ad + t * (y - with_ad) / chance
            - (1 - t) * (y - without_ad) / (1 - chance))


def assign_bins(score: np.ndarray, seed: int = 0) -> np.ndarray:
    """Bin 0 holds the top-ranked 1%. Ties are broken at random, so row order cannot help."""
    shuffled = np.random.default_rng(seed).permutation(len(score))
    order = shuffled[np.argsort(-score[shuffled], kind="stable")]
    bins = np.empty(len(score), np.int64)
    bins[order] = np.arange(len(score)) * BINS // len(score)
    return bins


def gain_curve(bins: np.ndarray, effects: np.ndarray) -> np.ndarray:
    """Extra buyers per 10,000 people if only the top 1%, 2%, ... 100% are shown the ad."""
    return np.cumsum(np.bincount(bins, effects, BINS)) / len(bins) * 10_000


def qini(curve: np.ndarray) -> np.ndarray:
    """Average height above random targeting. Higher is better, and 0 means no better than random."""
    share = np.arange(1, BINS + 1) / BINS
    return (curve - curve[..., -1:] * share).mean(axis=-1)


def bootstrap(all_bins: dict, effects, repeats: int = 1000, blocks: int = 500, seed: int = 1) -> dict:
    """Gain curves for resampled data, with the SAME resample for every model so they can be compared.

    People are put into random blocks and whole blocks are resampled. That gives the same
    spread as resampling people one by one, but is hundreds of times faster.
    """
    rng = np.random.default_rng(seed)
    block = rng.integers(0, blocks, len(effects))
    size = np.bincount(block, minlength=blocks)
    weights = rng.multinomial(blocks, np.full(blocks, 1 / blocks), repeats).astype(float)
    result = {}
    for name, bins in all_bins.items():
        sums = np.bincount(block * BINS + bins, effects, blocks * BINS).reshape(blocks, BINS)
        result[name] = np.cumsum(weights @ sums, axis=1) / (weights @ size)[:, None] * 10_000
    return result
