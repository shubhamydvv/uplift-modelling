import { Crown, ShoppingBag, TrendingUp, UserPlus } from "lucide-react";
import { Columns, Legend, Lines } from "../kit/charts";
import { percent, useData, whole } from "../kit/hooks";
import { Loading } from "../kit/shell";
import { Card, Page, Ring, span, Stat } from "../kit/ui";
import { SHARE, withZero, type Results } from "../planning";

const one = (v: number) => v.toFixed(1);
const GROUPS = ["Top 10%", ...Array.from({ length: 9 }, (_, i) => `${i * 10 + 10} to ${i * 10 + 20}%`)];

export function People() {
  const r = useData<Results>("results");
  if (!r) return <Loading />;
  const share = r.models[r.chosen].gain_share, effect = r.ad_effect, without = r.buyers_without_ad.value;
  const other = r.uplift_model === r.chosen ? r.baseline : r.uplift_model;
  const curve = withZero(r.curves.test[r.chosen]), rival = withZero(r.curves.test[other]);
  const random = SHARE.map((s) => (s / 100) * curve[100]);
  const clear = r.groups.uplift.map((u, i) => u - r.groups.error[i] > 0);
  return (
    <Page title="Who responds" lead={<><b>The top 20% of people bring {percent(share["20"])} of the extra buyers.</b> An extra buyer is someone who bought because of the ad. Measured on {whole(r.test_people)} people the models never saw.</>}>
      <Stat hero icon={UserPlus} label="Extra buyers from the ad" value={effect.value} format={one} sub={`per 10,000, likely ${one(effect.low)} to ${one(effect.high)}`} />
      <Stat icon={ShoppingBag} label="Buyers without the ad" value={without} format={one} sub="per 10,000 people" />
      <Stat icon={TrendingUp} label="Increase" value={effect.value / without} format={percent} sub="more buyers than without the ad" />
      <Stat icon={Crown} label="Top 10% alone" value={share["10"]} format={percent} sub="of all extra buyers" />

      <Card style={span(8, 12)} title="The ad changes one group and barely touches the rest" sub="People ranked by the model and split into ten equal groups"
        table={{ head: ["Group", "Extra buyers per 10,000", "Plus or minus"], rows: GROUPS.map((g, i) => [g, one(r.groups.uplift[i]), one(r.groups.error[i])]) }}>
        <Columns label="Extra buyers per 10,000 in each group" labels={GROUPS} series={[{ name: "Extra buyers", values: r.groups.uplift }]} error={r.groups.error} fy={(v) => (Number.isInteger(v) ? String(v) : one(v))}
          tone={(i) => (clear[i] ? "var(--accent)" : "var(--faint)")} yTitle="Extra buyers per 10,000" height={340} />
        <p className="note" style={{ marginTop: 10 }}>Purple groups clearly gain from the ad. Grey groups could have no gain at all. Thin lines show the 95% interval.</p>
      </Card>
      <Card hero style={span(4, 12)} title="What this means" sub="For the person paying for the ads">
        <div className="stack" style={{ gap: 20, marginTop: 8 }}>
          {(["10", "20", "50"] as const).map((k) => (
            <div key={k} className="row" style={{ flexWrap: "nowrap", gap: 16 }}><Ring share={share[k]} /><div><b style={{ fontSize: 17 }}>Show the top {k}%</b><p className="note">Keep {percent(share[k])} of the extra buyers, and pay for {k}% of the ads</p></div></div>
          ))}
        </div>
      </Card>

      <Card style={span(12)} title="Three ways to choose people" sub="The higher the line rises early, the better the method finds the right people."
        table={{ head: ["Top % of people", r.chosen, other, "Random choice"], rows: SHARE.filter((s) => s % 5 === 0).map((s) => [s, one(curve[s]), one(rival[s]), one(random[s])]) }}>
        <Legend items={[{ name: `${r.chosen} (used here)`, color: "var(--accent)" }, { name: other }, { name: "Random choice", color: "var(--faint)" }]} />
        <Lines label="Extra buyers for three ways to choose people" x={SHARE} fx={(v) => `${v}%`} fy={(v) => (Number.isInteger(v) ? String(v) : one(v))} height={340} xTitle="Share of people shown the ad"
          series={[{ name: "Random choice", values: random, color: "var(--faint)", dash: true }, { name: other, values: rival }, { name: r.chosen, values: curve, color: "var(--accent)" }]} />
      </Card>
    </Page>
  );
}
