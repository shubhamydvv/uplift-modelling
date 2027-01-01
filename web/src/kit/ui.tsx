import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { Check, Table2, X, type LucideIcon } from "lucide-react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { calm } from "./hooks";

gsap.registerPlugin(SplitText);
// Follow the clock, not the frame count: on a slow computer the page must not stay empty.
gsap.ticker.lagSmoothing(0);

/** Column widths out of 12: desktop, tablet, phone. */
export const span = (w: number, m = w, s = 12) => ({ "--w": w, "--m": m, "--s": s }) as CSSProperties;

export function Page({ title, lead, actions, children }: { title: string; lead: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (calm()) return;
    const context = gsap.context(() => {
      const split = new SplitText("h1", { type: "chars", mask: "chars" });
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(split.chars, { yPercent: 110, duration: 0.6, stagger: 0.025, onComplete: () => split.revert() })
        .from(".swoosh", { scaleX: 0, duration: 0.6 }, 0.25)
        .from(".grid > *", { autoAlpha: 0, y: 38, rotation: -1.5, scale: 0.97, duration: 0.75, stagger: 0.06, clearProps: "transform,opacity,visibility" }, 0.08);
    }, ref);
    return () => context.revert();
  }, []);
  return (
    <main ref={ref}>
      <div className="head">
        <div><h1>{title}</h1><span className="swoosh" /><p>{lead}</p></div>
        {actions && <div className="actions">{actions}</div>}
      </div>
      <div className="grid">{children}</div>
    </main>
  );
}

/** A number that counts up, and glides when it changes. */
export function Num({ value, format }: { value: number; format: (v: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (calm() || !isFinite(value)) { shown.current = value; el.textContent = format(value); return; }
    const state = { v: shown.current };
    el.textContent = format(state.v);
    const move = gsap.to(state, { v: value, duration: 0.9, ease: "power2.out", onUpdate: () => { shown.current = state.v; el.textContent = format(state.v); } });
    return () => { move.kill(); };
  }, [value, format]);
  return <span ref={ref} />;
}

export type Table = { head: string[]; rows: (string | number)[][] };

/** A card. Give `table` to let people switch a chart to plain numbers. */
export function Card({ title, sub, hero, side, table, style, children }: {
  title?: string; sub?: ReactNode; hero?: boolean; side?: ReactNode; table?: Table; style?: CSSProperties; children: ReactNode;
}) {
  const [plain, setPlain] = useState(false);
  return (
    <section className={hero ? "card hero" : "card"} style={style}>
      {title && (
        <header>
          <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            {side}
            {table && <button className="mini" aria-pressed={plain} title={plain ? "Show the chart" : "Show as a table"} aria-label="Show as a table" onClick={() => setPlain(!plain)}><Table2 size={17} /></button>}
          </div>
        </header>
      )}
      {plain && table ? <DataTable {...table} /> : children}
    </section>
  );
}

export const DataTable = ({ head, rows, height = 340 }: Table & { height?: number }) => (
  <div className="scroll" style={{ maxHeight: height }}>
    <table>
      <thead><tr>{head.map((h, i) => <th key={h} className={i && typeof rows[0]?.[i] === "number" ? "n" : ""}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, i) => <td key={i} className={i && typeof c === "number" ? "n" : ""}>{typeof c === "number" ? c.toLocaleString("en-GB", { maximumFractionDigits: 2 }) : c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

export function Stat({ icon: Icon, label, value, format, text, sub, hero, style, children }: {
  icon: LucideIcon; label: string; value?: number; format?: (v: number) => string; text?: string; sub?: ReactNode; hero?: boolean; style?: CSSProperties; children?: ReactNode;
}) {
  return (
    <section className={hero ? "card hero stat" : "card stat"} style={style ?? span(3, 6, 6)}>
      <div className="label"><Icon size={16} />{label}</div>
      <div className="value">{text ?? <Num value={value!} format={format!} />}</div>
      <div className="sub">{sub}</div>
      {children}
    </section>
  );
}

export const Change = ({ value, than, lowerIsBetter }: { value: number; than: string; lowerIsBetter?: boolean }) => (
  <><span className={`chip ${value >= 0 !== !!lowerIsBetter ? "good" : "bad"}`}>{value >= 0 ? "↑" : "↓"} {Math.abs(value * 100).toFixed(1)}%</span> {than}</>
);

export function Segmented<T extends string | number>({ options, value, onChange, label }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => <button key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

export function Slider({ label, value, show, min, max, step = 1, onChange }: {
  label: string; value: number; show: string; min: number; max: number; step?: number; onChange: (v: number) => void;
}) {
  return (
    <label className="field">
      <span>{label}<output>{show}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show}
        style={{ "--p": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

/** A number box that accepts half-typed text, and only reports values inside the limits. */
export function NumberField({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText((t) => (Number(t) === value && t !== "" ? t : String(value))), [value]);
  const bad = text === "" || !isFinite(Number(text)) || Number(text) < min || Number(text) > max;
  return (
    <label className="field">
      <span>{label}</span>
      <input className="input" type="number" inputMode="decimal" value={text} min={min} max={max} step={step} aria-invalid={bad}
        onChange={(e) => { setText(e.target.value); const v = Number(e.target.value); if (e.target.value !== "" && v >= min && v <= max) onChange(v); }}
        onBlur={() => setText(String(value))} />
      {bad && <small style={{ color: "var(--bad)" }}>Use a number from {min.toLocaleString("en-GB")} to {max.toLocaleString("en-GB")}.</small>}
    </label>
  );
}

export const Switch = ({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) => (
  <label className="switch">{label}<input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /></label>
);

export function Ring({ share, size = 62 }: { share: number; size?: number }) {
  const r = size / 2 - 5, round = 2 * Math.PI * r;
  return (
    <span className="ring">
      <svg width={size} height={size} aria-hidden><circle cx={size / 2} cy={size / 2} r={r} strokeWidth={6} /><circle cx={size / 2} cy={size / 2} r={r} strokeWidth={6} strokeDasharray={round} strokeDashoffset={round * (1 - Math.min(1, Math.max(0, share)))} /></svg>
      <b>{Math.round(share * 100)}%</b>
    </span>
  );
}

export const Bar = ({ share, color }: { share: number; color?: string }) => (
  <div className="bar"><i style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%`, background: color }} /></div>
);

export const Tiles = ({ items }: { items: [string, ReactNode][] }) => (
  <div className="tiles">{items.map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</div>
);

export function Drawer({ open, onClose, title, sub, children }: { open: boolean; onClose: () => void; title: string; sub?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} className="drawer" aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <header><div><h2>{title}</h2><p className="note">{sub}</p></div><button className="round" aria-label="Close" onClick={onClose}><X size={18} /></button></header>
      <div className="stack">{children}</div>
    </dialog>
  );
}

type Toast = { id: number; text: string; undo?: () => void };
const ToastContext = createContext<(text: string, undo?: () => void) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function Toaster({ children }: { children: ReactNode }) {
  const [toast, set] = useState<Toast | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => set(null), 5500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider value={(text, undo) => set({ id: Date.now(), text, undo })}>
      {children}
      <div aria-live="polite">
        {toast && <div className="toast" key={toast.id}><Check size={17} />{toast.text}{toast.undo ? <button onClick={() => { toast.undo!(); set(null); }}>Undo</button> : <span />}</div>}
      </div>
    </ToastContext.Provider>
  );
}
