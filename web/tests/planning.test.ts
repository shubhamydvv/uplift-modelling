/** The browser sums must agree with uplift/planning.py. export_web.py writes the expected answers. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bestShare, outcome, peopleNeeded, type Campaign, type Results } from "../src/planning";

const load = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const results: Results = load("public/data/results.json"), expected = load("tests/expected.json");

describe("campaign plans match Python", () => {
  for (const plan of expected.plans as (Campaign & { best: number; profit: number })[])
    it(`${plan.people} people, £${plan.value} a buyer, £${plan.cost} per 1,000`, () => {
      expect(bestShare(results, plan)).toBe(plan.best);
      expect(outcome(results, plan, plan.best).profit).toBeCloseTo(plan.profit, 6);
    });
});

it("test sizes match Python", () => {
  for (const s of expected.sizes) expect(peopleNeeded(s.base / 1e4, s.extra / 1e4, s.share)).toBe(s.people);
});

it("the profit range surrounds the profit", () => {
  for (const share of [1, 18, 50, 100]) {
    const o = outcome(results, { people: 1e6, value: 20, cost: 10 }, share);
    expect(o.low).toBeLessThan(o.profit);
    expect(o.high).toBeGreaterThan(o.profit);
  }
});
