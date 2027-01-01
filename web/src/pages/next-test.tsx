import { CalendarDays, Eye, EyeOff, Users } from "lucide-react";
import { useState } from "react";
import { Lines } from "../kit/charts";
import { tick, useData, whole } from "../kit/hooks";
import { Loading } from "../kit/shell";
import { Card, NumberField, Page, Slider, span, Stat, Tiles } from "../kit/ui";
import { peopleNeeded, type Results } from "../planning";

export function NextTest() {
  const r = useData<Results>("results");
  const [changed, setChanged] = useState<{ base?: number; extra?: number }>({});
  const [share, setShare] = useState(50);
  const [daily, setDaily] = useState(10_000);
  if (!r) return <Loading />;
  const base = changed.base ?? +r.buyers_without_ad.value.toFixed(1), extra = changed.extra ?? +r.ad_effect.value.toFixed(1);
  const need = (gain: number, ads = share / 100) => peopleNeeded(base / 1e4, gain / 1e4, ads);
  const total = need(extra), days = Math.ceil(total / daily);
  const gains = Array.from({ length: 60 }, (_, i) => (extra / 3) * 12 ** (i / 59));
  return (
    <Page title="New test" lead={<><b>You need about {whole(Number(total.toPrecision(2)))} people.</b> Small gains hide in random noise, so a test that is too small often misses them. This size finds the gain 80% of the time, and raises a false alarm 5% of the time.</>}>
      <Stat hero icon={Users} label="People in the test" value={total} format={whole} sub="in both groups together" />
      <Stat icon={Eye} label="Get the ad" value={(total * share) / 100} format={whole} sub="people" />
      <Stat icon={EyeOff} label="Do not get the ad" value={total * (1 - share / 100)} format={whole} sub="people, for comparison" />
      <Stat icon={CalendarDays} label="Time needed" value={days} format={whole} sub={`day${days === 1 ? "" : "s"}, with ${whole(daily)} new people a day`} />

      <Card style={span(4, 12)} title="Your test" sub="The first two numbers come from the real experiment.">
        <div className="stack">
          <NumberField label="Buyers without the ad, per 10,000" value={base} min={0.1} max={5000} step={0.1} onChange={(v) => setChanged({ ...changed, base: v })} />
          <NumberField label="Smallest gain worth finding, per 10,000" value={extra} min={0.1} max={4000} step={0.1} onChange={(v) => setChanged({ ...changed, extra: v })} />
          <NumberField label="New people you reach each day (example)" value={daily} min={1} max={100_000_000} step={100} onChange={setDaily} />
          <Slider label="Share of people who get the ad" show={`${share}%`} value={share} min={10} max={90} step={5} onChange={setShare} />
        </div>
      </Card>
      <Card style={span(8, 12)} title="Smaller gains need far bigger tests" sub="People needed for each size of gain, with your numbers"
        table={{ head: ["Extra buyers per 10,000", "People needed"], rows: gains.filter((_, i) => i % 4 === 0).map((g) => [g.toFixed(1), whole(need(g))]) }}>
        <Lines label="People needed for each size of gain" x={gains} fx={(v) => (v < 10 ? v.toFixed(1) : v.toFixed(0))} fy={(v) => tick(v)} height={330} xTitle="Extra buyers per 10,000" area
          series={[{ name: "People needed", values: gains.map((g) => need(g)) }]} mark={{ x: extra, y: total, text: "Your test" }} />
        <div style={{ marginTop: 16 }}><Tiles items={[["To find a gain half as big", `${(need(extra / 2) / total).toFixed(1)} times as many people`], ["With an even split", `${whole(need(extra, 0.5))} people`]]} /></div>
      </Card>
    </Page>
  );
}
