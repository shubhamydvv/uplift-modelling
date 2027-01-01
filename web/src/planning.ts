/** The campaign sums. Same as uplift/planning.py; tests compare the two. */
type Range = { value: number; low: number; high: number };
type Score = { qini: number; qini_interval: [number, number]; gain_share: Record<string, number> };
export type Results = {
  people: number; test_people: number; exposed_in_control: number; saw_ad_share: number;
  balance: { auc: number; gap_before: number; gap_after: number };
  ad_effect: Range; buyers_without_ad: Range; simple_effect: number; effect_on_those_who_saw_it: number; misleading_effect: number;
  chosen: string; baseline: string; uplift_model: string; models: Record<string, Score>;
  uplift_model_minus_baseline: { value: number; interval: [number, number] };
  groups: { uplift: number[]; error: number[] };
  /** Extra buyers per 10,000 people when the ad is shown to the top 1%, 2%, ... 100% */
  curves: Record<"valid" | "test", Record<string, number[]>>; curve_interval: [number, number][];
};
export type Campaign = { people: number; value: number; cost: number };

/** 0%, 1%, ... 100% of people */
export const SHARE = Array.from({ length: 101 }, (_, i) => i);
export const withZero = (curve: number[]) => [0, ...curve];

/** Profit for each share of people. `curve` is extra buyers per 10,000, starting at 0%. */
export const profit = (curve: number[], c: Campaign) =>
  curve.map((extra, i) => ((extra * c.people) / 10_000) * c.value - ((i / 100) * c.people * c.cost) / 1_000);

/** The plan is chosen on validation data. Its profit is then read from test data. */
export function bestShare(r: Results, c: Campaign) {
  const money = profit(withZero(r.curves.valid[r.chosen]), c);
  return money.indexOf(Math.max(...money));
}

export function outcome(r: Results, c: Campaign, share: number) {
  const buyers = withZero(r.curves.test[r.chosen]);
  const at = (curve: number[]) => profit(curve, c)[share];
  return {
    profit: at(buyers), low: at(withZero(r.curve_interval.map((i) => i[0]))), high: at(withZero(r.curve_interval.map((i) => i[1]))),
    shown: (share / 100) * c.people, buyers: (buyers[share] * c.people) / 10_000, spend: ((share / 100) * c.people * c.cost) / 1_000,
  };
}

const Z = 1.959963984540054 + 0.8416212335729143; // 95% confidence and 80% power
/** People a test needs to detect `extra` added to a buying rate of `base` (both as fractions). */
export function peopleNeeded(base: number, extra: number, adShare = 0.5) {
  const withAd = base + extra;
  const spread = (withAd * (1 - withAd)) / adShare + (base * (1 - base)) / (1 - adShare);
  return Math.ceil((Z ** 2 * spread) / extra ** 2);
}
