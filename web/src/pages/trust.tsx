import { Dices, Scale, TriangleAlert, UserX } from "lucide-react";
import { HBars } from "../kit/charts";
import { percent, useData, whole } from "../kit/hooks";
import { Loading } from "../kit/shell";
import { Card, Page, span, Stat } from "../kit/ui";
import type { Results } from "../planning";

const signed = (v: number) => `${v > 0 ? "+" : ""}${percent(v, 1)}`;

export function Trust() {
  const r = useData<Results>("results");
  if (!r) return <Loading />;
  const { balance, uplift_model_minus_baseline: gap } = r;
  const unclear = gap.interval[0] < 0 && gap.interval[1] > 0;
  const models = Object.entries(r.models).sort((a, b) => b[1].qini - a[1].qini);
  const top = Math.max(...models.map(([, m]) => m.qini_interval[1])) * 1.08, at = (v: number) => `${(v / top) * 100}%`;
  return (
    <Page title="Can we trust it?" lead={<><b>A careless comparison makes the ad look {(r.misleading_effect / r.effect_on_those_who_saw_it).toFixed(1)} times better than it is.</b> So this project checks the experiment before it trusts any result.</>}>
      <Card style={span(7, 12)} title="One question, three answers" sub="What does the ad do for people who see it? Extra buyers per 10,000 people who saw the ad.">
        <HBars label={190} items={[
          { name: "Saw the ad vs did not", value: r.misleading_effect, color: "var(--faint)" },
          { name: "Chosen vs not chosen", value: r.simple_effect / r.saw_ad_share },
          { name: "The same, corrected", value: r.effect_on_those_who_saw_it, color: "var(--accent)" },
        ].map((i) => ({ ...i, text: whole(i.value) }))} />
        <ul className="bullets" style={{ marginTop: 24 }}>
          <li><span><b>Saw the ad vs did not</b> is misleading. Active shoppers see more ads, and they buy more anyway.</span></li>
          <li><span><b>Chosen vs not chosen</b> is fairer. Criteo chose the people before anyone saw an ad.</span></li>
          <li><span><b>Corrected</b> also fixes a small difference between the two groups. This is the answer we use.</span></li>
        </ul>
      </Card>
      <Card hero style={span(5, 12)} title="Did the clever models win?">
        <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: "-.03em", lineHeight: 1.1 }}>{unclear ? "Not clearly" : gap.value > 0 ? "Yes" : "No"}</div>
        <p style={{ marginTop: 12 }}>The best uplift model scored {Math.abs(gap.value).toFixed(2)} {gap.value < 0 ? "lower" : "higher"} than the simple method, “{r.baseline.toLowerCase()}”.</p>
        <p className="note" style={{ marginTop: 10 }}>The 95% interval is {gap.interval[0].toFixed(2)} to {gap.interval[1].toFixed(2)}. {unclear ? "It includes 0, so we cannot call a winner. We keep the method that did best on the validation data." : "It does not include 0, so the difference is real."}</p>
      </Card>

      <Stat icon={TriangleAlert} label="Group difference at first" text={signed(balance.gap_before)} sub="in how likely they were to buy anyway" />
      <Stat icon={Scale} label="After the correction" text={signed(balance.gap_after)} sub={<span className="chip good">closer to zero is better</span>} />
      <Stat icon={Dices} label="Could we guess who was chosen?" text={balance.auc.toFixed(3)} sub="0.5 is a perfectly random choice" />
      <Stat icon={UserX} label="Saw the ad by mistake" text={whole(r.exposed_in_control)} sub={r.exposed_in_control ? "the groups mixed" : <span className="chip good">the groups did not mix</span>} />

      <Card style={span(12)} title="Every method, on people it never saw" sub="The dot is the score (Qini) and the line is the 95% interval. Further right is better, and 0 is no better than random."
        table={{ head: ["Method", "Score", "Low", "High"], rows: models.map(([n, m]) => [n, m.qini.toFixed(2), m.qini_interval[0].toFixed(2), m.qini_interval[1].toFixed(2)]) }}>
        <div className="dots">
          {models.map(([name, m]) => (
            <div key={name}>
              <span><b>{name}</b>{name === r.chosen && <small>used here</small>}</span>
              <div title={`${name}: ${m.qini.toFixed(2)}, from ${m.qini_interval[0].toFixed(2)} to ${m.qini_interval[1].toFixed(2)}`}>
                <i className="line" style={{ left: at(m.qini_interval[0]), width: at(m.qini_interval[1] - m.qini_interval[0]) }} />
                <i className="dot" style={{ left: at(m.qini), background: name === r.chosen ? "var(--accent)" : "var(--ink)" }} />
              </div>
              <b className="n">{m.qini.toFixed(2)}</b>
            </div>
          ))}
          <div aria-hidden className="scale"><span /><div>{Array.from({ length: Math.floor(top) + 1 }, (_, v) => <small key={v} style={{ left: at(v) }}>{v}</small>)}</div><span /></div>
        </div>
      </Card>
    </Page>
  );
}
