import { Banknote, BookmarkPlus, Eye, PoundSterling, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { Lines } from "../kit/charts";
import { money, short, tick, useData, useLocal, whole } from "../kit/hooks";
import { Loading } from "../kit/shell";
import { Bar, Card, NumberField, Page, Segmented, Slider, span, Stat, useToast } from "../kit/ui";
import { bestShare, outcome, profit, SHARE, withZero, type Campaign, type Results } from "../planning";

export const EXAMPLES: Record<string, Campaign> = {
  "Starting example": { people: 1_000_000, value: 20, cost: 10 },
  "Cheap ads": { people: 1_000_000, value: 20, cost: 1 },
  "Expensive ads": { people: 1_000_000, value: 20, cost: 60 },
  "Small profit per sale": { people: 1_000_000, value: 4, cost: 10 },
};
type Saved = Campaign & { id: number; share: number; profit: number };
const group = (share: number) => (share === 0 ? "nobody" : share === 100 ? "everyone" : `the top ${share}%`);

export function Planner({ campaign: c, setCampaign }: { campaign: Campaign; setCampaign: (c: Campaign) => void }) {
  const r = useData<Results>("results");
  const [picked, setPicked] = useState<number | null>(null); // null follows the best plan
  const [saved, setSaved] = useLocal<Saved[]>("plans", []);
  const toast = useToast();
  if (!r) return <Loading />;

  const best = bestShare(r, c), share = picked ?? best;
  const now = outcome(r, c, share), all = outcome(r, c, 100);
  const curve = profit(withZero(r.curves.test[r.chosen]), c);
  const low = profit(withZero(r.curve_interval.map((i) => i[0])), c), high = profit(withZero(r.curve_interval.map((i) => i[1])), c);
  const change = (next: Partial<Campaign>) => { setPicked(null); setCampaign({ ...c, ...next }); };
  const example = Object.keys(EXAMPLES).find((k) => JSON.stringify(EXAMPLES[k]) === JSON.stringify(c)) ?? "";
  const save = () => {
    const plan = { ...c, id: Date.now(), share, profit: now.profit };
    setSaved((list) => [plan, ...list]);
    toast("Plan saved in this browser", () => setSaved((list) => list.filter((p) => p.id !== plan.id)));
  };
  const remove = (plan: Saved) => {
    setSaved((list) => list.filter((p) => p.id !== plan.id));
    toast("Plan removed", () => setSaved((list) => [plan, ...list]));
  };
  const plans: [string, number][] = [[`Best plan: ${group(best)}`, best], ["The top half", 50], ["Everyone", 100]];
  const scale = Math.max(...plans.map(([, s]) => Math.abs(outcome(r, c, s).profit)), 1);
  return (
    <Page title="Planner"
      lead={best === 0
        ? <><b>With these numbers, do not run the ad.</b> Every group costs more than it brings back.</>
        : <><b>Show the ad to {group(best)} and make about {money(outcome(r, c, best).profit)}.</b> Most people buy, or don't buy, with or without the ad. Paying for them is wasted money.</>}
      actions={<Segmented label="Examples" options={Object.keys(EXAMPLES).map((name) => ({ value: name, label: name }))} value={example} onChange={(name) => { setPicked(null); setCampaign(EXAMPLES[name]); }} />}>
      <Stat hero icon={Banknote} label="Expected profit" value={now.profit} format={money} sub={share ? `likely ${money(now.low)} to ${money(now.high)}` : "nothing spent, nothing earned"} />
      <Stat icon={Eye} label="People who see the ad" value={now.shown} format={whole} sub={`of ${whole(c.people)}`} />
      <Stat icon={UserPlus} label="Extra buyers" value={now.buyers} format={whole} sub="who would not buy without the ad" />
      <Stat icon={PoundSterling} label="Ad spend" value={now.spend} format={money} sub={`${money(all.spend - now.spend)} less than showing everyone`} />

      <Card style={span(4, 12)} title="Your campaign" sub="Start from an example, or type your own numbers.">
        <div className="stack">
          <NumberField label="People you could reach" value={c.people} min={1000} max={100_000_000} step={1000} onChange={(people) => change({ people })} />
          <NumberField label="Profit from one extra buyer (£)" value={c.value} min={0} max={10_000} onChange={(value) => change({ value })} />
          <NumberField label="Cost to show the ad to 1,000 people (£)" value={c.cost} min={0} max={10_000} onChange={(cost) => change({ cost })} />
          <Slider label="Show the ad to the top" show={`${share}%`} value={share} min={0} max={100} onChange={setPicked} />
          <div className="row" style={{ minHeight: 36 }}>{share === best ? <span className="chip good">This is the best plan</span> : <button className="btn small" onClick={() => setPicked(null)}>Back to the best plan</button>}</div>
          <button className="btn dark" onClick={save}><BookmarkPlus size={17} />Save this plan</button>
        </div>
      </Card>
      <Card style={span(8, 12)} title="Where extra ads stop paying" sub="Profit if only the top people see the ad. The shaded area is the 95% interval."
        table={{ head: ["Top % of people", "Profit (£)", "Low (£)", "High (£)"], rows: SHARE.filter((s) => s % 5 === 0).map((s) => [s, Math.round(curve[s]), Math.round(low[s]), Math.round(high[s])]) }}>
        <Lines key={example} label="Profit for each share of people shown the ad" x={SHARE} fx={(v) => `${v}%`} fy={(v) => tick(v, "£")} height={415} xTitle="Share of people shown the ad"
          band={{ low, high }} series={[{ name: "Profit", values: curve, color: "var(--accent)" }]} mark={{ x: share, y: curve[share], text: share === best ? "Best plan" : "Your plan" }} />
      </Card>

      <Card style={span(7, 12)} title="Compare the plans" sub="Same campaign, different number of people">
        <div className="scroll"><table>
          <thead><tr><th>Plan</th><th className="n">See the ad</th><th className="n">Extra buyers</th><th className="n">Spend</th><th style={{ width: "20%" }} /><th className="n">Profit</th></tr></thead>
          <tbody>{plans.map(([name, s]) => { const o = outcome(r, c, s); return (
            <tr key={name}><td><b>{name}</b></td><td className="n">{whole(o.shown)}</td><td className="n">{whole(o.buyers)}</td><td className="n">{money(o.spend)}</td><td><Bar share={Math.abs(o.profit) / scale} color={o.profit < 0 ? "var(--bad)" : "var(--accent)"} /></td><td className="n"><b>{money(o.profit)}</b></td></tr>
          ); })}</tbody>
        </table></div>
        <p className="note" style={{ marginTop: 14 }}>The best plan is chosen on one part of the data and measured on another, so it may sit slightly away from the highest point.</p>
      </Card>
      <Card hero style={span(5, 12)} title="Saved plans" sub={saved.length ? "Click a plan to open it again" : undefined}>
        {saved.length ? <div className="list scroll" style={{ maxHeight: 230 }}>{saved.map((p) => (
          <div key={p.id} style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "center" }} className="saved">
            <button onClick={() => { setCampaign({ people: p.people, value: p.value, cost: p.cost }); setPicked(p.share); scrollTo({ top: 0, behavior: "smooth" }); }}><b>{money(p.profit)}</b><small>{group(p.share)} of {short(p.people, "")}, £{p.value} per buyer, £{p.cost} per 1,000 ads</small></button>
            <button className="mini" aria-label="Remove this plan" title="Remove" onClick={() => remove(p)}><Trash2 size={16} /></button>
          </div>
        ))}</div> : <p className="note">Save a plan, change the numbers, then save again. You can compare them here. They stay in this browser.</p>}
      </Card>
    </Page>
  );
}
