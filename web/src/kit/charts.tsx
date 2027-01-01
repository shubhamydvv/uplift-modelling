import { scaleLinear } from "d3-scale";
import { area as areaShape, curveMonotoneX, line as lineShape } from "d3-shape";
import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useWidth } from "./hooks";

export type Series = { name: string; values: number[]; color?: string; dash?: boolean };
type Format = (v: number) => string;

const Tip = ({ x, width, children }: { x: number; width: number; children: ReactNode }) => (
  <div className="tip" style={{ left: Math.min(Math.max(x, 85), Math.max(width - 85, 85)) }}>{children}</div>
);

export const Legend = ({ items }: { items: { name: string; color?: string }[] }) => (
  <div className="legend">{items.map((s) => <span key={s.name}><i style={{ background: s.color ?? "var(--ink)" }} />{s.name}</span>)}</div>
);

/** Lines over a numeric or named x axis. Move the pointer, or use the arrow keys, to read values. */
export function Lines({ x, labels, series, fx = String, fy, height = 300, area, band, mark, domain, xTitle, xTicks, label }: {
  x?: number[]; labels?: string[]; series: Series[]; fx?: Format; fy: Format; height?: number; area?: boolean;
  band?: { low: number[]; high: number[] }; mark?: { x: number; y: number; text: string; below?: boolean }; domain?: [number, number];
  xTitle?: string; xTicks?: number[]; label: string;
}) {
  const [ref, w] = useWidth();
  const [at, setAt] = useState<number | null>(null);
  const xs = x ?? labels!.map((_, i) => i);
  const all = [...series.flatMap((s) => s.values), ...(band ? [...band.low, ...band.high] : [])].filter(isFinite);
  const sy = scaleLinear(domain ?? [Math.min(0, ...all), Math.max(...all) || 1], [height - (xTitle ? 50 : 30), 12]);
  if (!domain) sy.nice(4);
  const ticks = sy.ticks(4);
  const left = Math.max(...ticks.map((t) => fy(t).length)) * 7.2 + 12;
  const sx = scaleLinear([xs[0], xs[xs.length - 1]], [left, Math.max(w - 14, left + 10)]);
  const every = labels ? Math.max(1, Math.ceil((labels.length * 50) / Math.max(w - left, 1))) : 1;
  const marks = xTicks ?? (labels ? xs.filter((_, i) => i % every === 0) : sx.ticks(Math.max(2, Math.floor(w / 95))));
  const draw = lineShape<number>().defined(isFinite).x((_, i) => sx(xs[i])).y((v) => sy(v)).curve(curveMonotoneX);
  const fill = areaShape<number>().x((_, i) => sx(xs[i])).curve(curveMonotoneX);
  const nearest = (px: number) => xs.reduce((best, v, i) => (Math.abs(sx(v) - px) < Math.abs(sx(xs[best]) - px) ? i : best), 0);
  const move = (e: PointerEvent<SVGSVGElement>) => setAt(nearest(e.clientX - e.currentTarget.getBoundingClientRect().left));
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); setAt(Math.min(xs.length - 1, Math.max(0, (at ?? 0) + step))); }
  };
  const name = (i: number) => (labels ? labels[i] : fx(xs[i]));
  return (
    <div className="chart" ref={ref} style={{ height }}>
      {w > 0 && (
        <svg height={height} role="img" aria-label={label} tabIndex={0} onPointerMove={move} onPointerLeave={() => setAt(null)} onKeyDown={keys} onBlur={() => setAt(null)}>
          {ticks.map((t) => <g key={t}><line className={t === 0 ? "zero" : "gridline"} x1={left} x2={w - 14} y1={sy(t)} y2={sy(t)} opacity={t === 0 ? 0.5 : 1} /><text x={left - 9} y={sy(t) + 4} textAnchor="end">{fy(t)}</text></g>)}
          {marks.map((t, i) => <text key={t} x={sx(t)} y={height - (xTitle ? 29 : 8)} textAnchor={i === 0 && sx(t) < left + 14 ? "start" : sx(t) > w - 34 ? "end" : "middle"}>{labels ? labels[t] : fx(t)}</text>)}
          {xTitle && <text x={(left + w) / 2} y={height - 6} textAnchor="middle">{xTitle}</text>}
          {band && <path className="soft" d={fill.y0((_, i) => sy(band.low[i])).y1((_, i) => sy(band.high[i]))(band.low)!} fill="var(--accent)" opacity={0.16} />}
          {area && <path className="soft" d={fill.y0(sy(Math.max(0, sy.domain()[0]))).y1((v) => sy(v))(series[series.length - 1].values)!} fill="var(--ink)" opacity={0.07} />}
          {series.map((s) => <path key={s.name} className={s.dash ? "soft" : "draw"} pathLength={s.dash ? undefined : 1} strokeDasharray={s.dash ? "5 5" : undefined} d={draw(s.values) ?? ""} fill="none" stroke={s.color ?? "var(--ink)"} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />)}
          {at !== null && <line x1={sx(xs[at])} x2={sx(xs[at])} y1={12} y2={sy.range()[0]} stroke="var(--ink)" opacity={0.35} />}
          {at !== null && series.map((s) => <circle key={s.name} cx={sx(xs[at])} cy={sy(s.values[at])} r={5} fill={s.color ?? "var(--ink)"} stroke="var(--card)" strokeWidth={2} />)}
          {mark && <g className="mark" style={{ transition: "transform .35s", transform: `translate(${sx(mark.x)}px, ${sy(mark.y)}px)` }}><circle r={8} fill="var(--accent)" stroke="var(--card)" strokeWidth={3} /><text y={mark.below ? 27 : -15} textAnchor={sx(mark.x) > w - 80 ? "end" : sx(mark.x) < left + 50 ? "start" : "middle"}>{mark.text}</text></g>}
        </svg>
      )}
      {at !== null && <Tip x={sx(xs[at])} width={w}><b>{name(at)}</b>{series.map((s) => <div key={s.name}><i style={{ background: s.color ?? "var(--on-hero)" }} />{series.length > 1 && s.name} <b>{fy(s.values[at])}</b></div>)}</Tip>}
    </div>
  );
}

/** Upright bars. Several series are stacked. `error` draws plus-or-minus lines. */
export function Columns({ labels, series, fy, height = 300, error, tone, yTitle, label }: {
  labels: string[]; series: Series[]; fy: Format; height?: number; error?: number[]; tone?: (i: number) => string; yTitle?: string; label: string;
}) {
  const [ref, w] = useWidth();
  const [at, setAt] = useState<number | null>(null);
  const totals = labels.map((_, i) => series.reduce((sum, s) => sum + s.values[i], 0));
  const high = Math.max(...totals.map((t, i) => t + (error?.[i] ?? 0)), 1e-9), low = Math.min(0, ...totals.map((t, i) => t - (error?.[i] ?? 0)));
  const sy = scaleLinear([low * 1.02, high * 1.02], [height - 30, yTitle ? 28 : 12]).nice(4);
  const ticks = sy.ticks(4);
  const left = Math.max(...ticks.map((t) => fy(t).length)) * 7.2 + 12;
  const step = Math.max((w - left - 6) / labels.length, 1), wide = Math.min(step * 0.66, 46);
  const widest = Math.max(...labels.map((l) => l.length)) * 7 + 10;
  const every = Math.max(1, Math.ceil(widest / step));
  return (
    <div className="chart" ref={ref} style={{ height }}>
      {w > 0 && (
        <svg height={height} role="img" aria-label={label} onPointerLeave={() => setAt(null)}>
          {yTitle && <text x={0} y={10}>{yTitle}</text>}
          {ticks.map((t) => <g key={t}><line className={t === 0 ? "zero" : "gridline"} x1={left} x2={w} y1={sy(t)} y2={sy(t)} opacity={t === 0 ? 0.5 : 1} /><text x={left - 9} y={sy(t) + 4} textAnchor="end">{fy(t)}</text></g>)}
          {labels.map((name, i) => {
            const middle = left + step * (i + 0.5);
            let base = 0;
            return (
              <g key={i} onPointerEnter={() => setAt(i)} opacity={at === null || at === i ? 1 : 0.55} style={{ transition: "opacity .2s" }}>
                <rect x={middle - step / 2} width={step} y={0} height={height - 24} fill="transparent" />
                {series.map((s) => {
                  const v = s.values[i], from = base;
                  base += v;
                  const tall = Math.abs(sy(from) - sy(base));
                  return tall > 0.2 && <rect key={s.name} className={v < 0 ? "rise neg" : "rise"} style={{ animationDelay: `${Math.min(i * 25, 500)}ms` }} x={middle - wide / 2} width={wide} y={Math.min(sy(from), sy(base))} height={Math.max(tall - (series.length > 1 ? 1.5 : 0), 1)} rx={Math.min(5, wide / 3, tall / 2)} fill={tone?.(i) ?? s.color ?? "var(--ink)"} />;
                })}
                {error && <path className="soft" d={`M${middle} ${sy(totals[i] - error[i])}V${sy(totals[i] + error[i])}m-4 0h8M${middle - 4} ${sy(totals[i] - error[i])}h8`} stroke="var(--muted)" strokeWidth={1.5} fill="none" />}
                {i % every === 0 && <text x={middle} y={height - 8} textAnchor="middle">{name}</text>}
              </g>
            );
          })}
        </svg>
      )}
      {at !== null && <Tip x={left + step * (at + 0.5)} width={w}><b>{labels[at]}</b>{series.map((s) => <div key={s.name}>{series.length > 1 && <><i style={{ background: s.color }} />{s.name}</>} <b>{fy(s.values[at])}</b>{error && ` ± ${fy(error[at])}`}</div>)}</Tip>}
    </div>
  );
}

export function HBars({ items, max, label = 128 }: { items: { name: string; value: number; text: string; color?: string; title?: string }[]; max?: number; label?: number }) {
  const top = max ?? Math.max(...items.map((i) => i.value), 1e-9);
  return (
    <div className="hbars" style={{ "--label": `${label}px` } as CSSProperties}>
      {items.map((i, k) => <div key={i.name} title={i.title}><span className="name">{i.name}</span><div className="bar"><i style={{ width: `${(Math.max(0, i.value) / top) * 100}%`, background: i.color, animationDelay: `${k * 60}ms` }} /></div><span className="num">{i.text}</span></div>)}
    </div>
  );
}

/** Bars that go left (down) or right (up) from a middle line. */
export function Diverging({ items, up = "var(--accent)", down = "var(--ink)" }: { items: { name: string; value: number; text: string; title?: string }[]; up?: string; down?: string }) {
  const top = Math.max(...items.map((i) => Math.abs(i.value)), 1e-9);
  return (
    <div className="split">
      {items.map((i) => {
        const size = (Math.abs(i.value) / top) * 49;
        return <div key={i.name} title={i.title}><span>{i.name}</span><div className="axis"><i style={{ width: `${size}%`, left: i.value < 0 ? `${50 - size}%` : "50%", background: i.value < 0 ? down : up }} /></div><span className="num">{i.text}</span></div>;
      })}
    </div>
  );
}

export function Heat({ rows, columns, values, format, title, head = 74, show, label }: {
  rows: string[]; columns: string[]; values: (number | null)[][]; format: Format; title: (r: number, c: number) => string; head?: number; show?: boolean; label: string;
}) {
  const top = Math.max(...values.flat().map((v) => v ?? 0), 1e-9);
  return (
    <div className="scroll">
      <div className="heat" role="img" aria-label={label} style={{ gridTemplateColumns: `${head}px repeat(${columns.length}, minmax(${show ? 38 : 17}px, 1fr))` }}>
        <span />{columns.map((c, i) => <span key={i} className="top-label">{c}</span>)}
        {rows.map((r, y) => [
          <span key={r}>{r}</span>,
          ...columns.map((_, x) => {
            const v = values[y][x];
            if (v === null) return <b key={`${r}${x}`} />;
            const strength = v / top;
            return <div key={`${r}${x}`} className={strength > 0.92 ? "s1 s2" : strength > 0.58 ? "s1" : ""} title={title(y, x)} style={{ background: `color-mix(in oklab, var(--accent) ${Math.round(strength * 100)}%, var(--well))`, animationDelay: `${(x + y) * 18}ms` }}>{show && format(v)}</div>;
          }),
        ])}
      </div>
    </div>
  );
}

export function Spark({ values }: { values: number[] }) {
  const low = Math.min(...values), high = Math.max(...values);
  const d = lineShape<number>().x((_, i) => (i / (values.length - 1)) * 100).y((v) => 34 - ((v - low) / (high - low || 1)) * 30).curve(curveMonotoneX)(values)!;
  return <div className="spark chart" aria-hidden><svg viewBox="0 0 100 38" preserveAspectRatio="none" height={38}><path className="soft" d={d} fill="none" stroke="var(--ink)" strokeWidth={2.2} vectorEffect="non-scaling-stroke" /></svg></div>;
}
