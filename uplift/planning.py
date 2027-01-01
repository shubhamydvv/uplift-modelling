"""Turn the measured curve into a campaign plan, and work out how big a new test must be."""
from statistics import NormalDist

import numpy as np

SHARE = np.arange(101) / 100  # show the ad to the top 0%, 1%, ... 100%


def with_zero(curve) -> np.ndarray:
    return np.concatenate([[0.0], curve])


def profit(curve, people: float, value: float, cost_per_1000: float) -> np.ndarray:
    """Profit for each share. `curve` is extra buyers per 10,000 people, starting at 0%."""
    return np.asarray(curve) * people / 10_000 * value - SHARE * people * cost_per_1000 / 1_000


def people_needed(base: float, extra: float, ad_share: float = 0.5, power: float = 0.8, confidence: float = 0.95) -> int:
    """People needed to detect `extra` added to a buying rate of `base` (both as fractions)."""
    z = NormalDist().inv_cdf((1 + confidence) / 2) + NormalDist().inv_cdf(power)
    with_ad = base + extra
    spread = with_ad * (1 - with_ad) / ad_share + base * (1 - base) / (1 - ad_share)
    return int(np.ceil(z**2 * spread / extra**2))
