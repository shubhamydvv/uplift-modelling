import { Command } from "cmdk";
import { Moon, Search, Sun, type LucideIcon } from "lucide-react";
import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { go, useLocal, useRoute } from "./hooks";
import { Toaster } from "./ui";

export type PageDef = { path: string; label: string; icon: LucideIcon; badge?: number; view: ReactNode };
export type Action = { group: string; label: string; icon: LucideIcon; run: () => void };

/** Shows a readable message instead of a blank page if something goes wrong. */
class Safety extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError = (error: Error) => ({ error });
  render() {
    return this.state.error
      ? <div className="loading" role="alert"><div><h2>This page could not open</h2><p>{this.state.error.message}</p><p><button className="btn dark" onClick={() => location.reload()}>Try again</button></p></div></div>
      : this.props.children;
  }
}

export const Loading = () => <div className="loading">Loading the data…</div>;

export function Shell({ icon: Icon, name, sub, pages, actions = [], foot }: {
  icon: LucideIcon; name: string; sub: string; pages: PageDef[]; actions?: Action[]; foot: ReactNode;
}) {
  const route = useRoute();
  const page = pages.find((p) => p.path === route) ?? pages[0];
  const [theme, setTheme] = useLocal<"light" | "dark">("theme", "light");
  const [finding, setFinding] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const [glide, setGlide] = useState({ x: 0, width: 0 });

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { document.title = `${page.label} | ${name}`; }, [page.label, name]);
  useLayoutEffect(() => {
    const place = () => { const el = nav.current!.querySelector<HTMLElement>("[aria-current]")!; setGlide({ x: el.offsetLeft, width: el.offsetWidth }); };
    place();
    const watch = new ResizeObserver(place);
    nav.current!.querySelectorAll("a").forEach((a) => watch.observe(a));
    return () => watch.disconnect();
  }, [page.path]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setFinding((f) => !f); } };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);

  const flip = () => setTheme(theme === "light" ? "dark" : "light");
  const run = (job: () => void) => () => { setFinding(false); job(); };
  const groups = [...new Set(actions.map((a) => a.group))];
  return (
    <Toaster>
      <div className="app">
        <div className="top">
          <a className="brand" href="#/"><i><Icon size={20} /></i><div><b>{name}</b><span>{sub}</span></div></a>
          <nav className="nav" ref={nav} aria-label="Pages">
            <span className="glide" style={{ width: glide.width, transform: `translateX(${glide.x}px)` }} />
            {pages.map((p) => <a key={p.path} href={`#/${p.path}`} aria-current={p === page ? "page" : undefined}><p.icon size={17} />{p.label}{!!p.badge && <span className="badge">{p.badge}</span>}</a>)}
          </nav>
          <div className="tools">
            <button className="find" onClick={() => setFinding(true)} aria-label="Search"><Search size={17} /><span>Search</span><kbd>Ctrl K</kbd></button>
            <button className="round" onClick={flip} aria-label={theme === "light" ? "Use the dark theme" : "Use the light theme"}>{theme === "light" ? <Moon size={18} /> : <Sun size={18} />}</button>
          </div>
        </div>
        <Safety key={page.path}>{page.view}</Safety>
        <footer className="foot">{foot}</footer>
      </div>
      <Command.Dialog open={finding} onOpenChange={setFinding} label="Search">
        <Command.Input placeholder="Search or go to a page" />
        <Command.List>
          <Command.Empty>Nothing found. Try another word.</Command.Empty>
          <Command.Group heading="Pages">
            {pages.map((p) => <Command.Item key={p.path} value={p.label} onSelect={run(() => go(p.path))}><p.icon size={17} />{p.label}</Command.Item>)}
            <Command.Item value="Change theme dark light" onSelect={run(flip)}><Moon size={17} />Change theme</Command.Item>
          </Command.Group>
          {groups.map((g) => (
            <Command.Group key={g} heading={g}>
              {actions.filter((a) => a.group === g).map((a) => <Command.Item key={a.label} value={`${g} ${a.label}`} onSelect={run(a.run)}><a.icon size={17} />{a.label}</Command.Item>)}
            </Command.Group>
          ))}
        </Command.List>
      </Command.Dialog>
    </Toaster>
  );
}
