import { useEffect, useLayoutEffect, useRef, useState } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden;

const cache = new Map<string, unknown>();

/** Load one JSON file from public/data. Returns null while loading; an error is thrown to the page. */
export function useData<T>(name: string): T | null {
  const [, refresh] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (cache.has(name)) return;
    let live = true;
    fetch(`data/${name}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`Could not load data/${name}.json (${r.status})`);
        return r.json();
      })
      .then((d) => { cache.set(name, d); if (live) refresh((n) => n + 1); })
      .catch((e) => live && setError(e));
    return () => { live = false; };
  }, [name]);
  if (error) throw error;
  return (cache.get(name) as T) ?? null;
}

/** State that is remembered in this browser. */
export function useLocal<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => {
    try { return JSON.parse(localStorage.getItem(key)!) ?? initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ } }, [key, value]);
  return [value, set] as const;
}

export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    setWidth(el.clientWidth);
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}

const path = () => location.hash.replace(/^#\/?/, "");
export function useRoute() {
  const [route, set] = useState(path);
  useEffect(() => {
    const on = () => { set(path()); scrollTo(0, 0); };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return route;
}
export const go = (to: string) => { location.hash = `/${to}`; };

export function download(name: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* number formats */
export const whole = (v: number) => Math.round(v).toLocaleString("en-GB");
export const percent = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`;
export const money = (v: number) => `${Math.round(v) < 0 ? "-" : ""}£${whole(Math.abs(v))}`;
export function short(v: number, sign = "£") {
  const a = Math.abs(v);
  const text = a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `${(a / 1e3).toFixed(0)}k` : whole(a);
  return `${v < 0 ? "-" : ""}${sign}${text}`;
}
export function tick(v: number, sign = "") {
  const a = Math.abs(v);
  const text = a >= 1e6 ? `${+(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${+(a / 1e3).toFixed(1)}k` : `${+a.toFixed(2)}`;
  return `${v < 0 ? "-" : ""}${sign}${text}`;
}
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** On a phone the details are below the list, so scroll to them after a tap. */
export const revealOnPhone = (selector: string) => {
  if (innerWidth <= 860) requestAnimationFrame(() => document.querySelector(selector)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" }));
};
