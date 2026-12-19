import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import * as api from "./api";
import { supabase } from "../shared/supabase";
import { Toasts, toast } from "./ui";
import { Icon, type IconName } from "./icons";
import {
  AboutEditor, BookingEditor, GalleryEditor, HeroEditor, MarqueeEditor, SeoEditor, TestimonialsEditor, TextEditor,
  type EditorProps,
} from "./editors";
import type {
  AboutContent, Content, GalleryContent, Section, SectionContent, SectionType, TestimonialsContent, TextContent,
} from "../shared/types";

type View = "hero" | "booking" | "seo" | `s:${string}`;

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabase) { setSession(null); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase) return <Centered><p>Supabase isn't set up. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to the environment.</p></Centered>;
  if (session === undefined) return <Centered><span className="spinner" /></Centered>;
  if (recovering && session) return <><NewPassword onDone={() => setRecovering(false)} /><Toasts /></>;
  if (!session) return <><Login /><Toasts /></>;
  return <><Gate session={session} /><Toasts /></>;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="centered">{children}</div>;
}

function Brand() {
  return (
    <div className="brand">
      <img src="/favicon.svg" alt="" />
      <div><strong>Ritrato ni Max</strong><span>Website editor</span></div>
    </div>
  );
}

/* ---------------------------------------------------------------- login ---- */
function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "reset">("login");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase!.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
      } else {
        const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/admin/` });
        if (error) throw error;
        toast.ok("Check your email for a link to set a new password.");
        setMode("login");
      }
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };

  return (
    <Centered>
      <form className="login" onSubmit={submit}>
        <Brand />
        <h1>{mode === "login" ? "Sign in" : "Forgot your password?"}</h1>
        <label className="field"><span className="field-label">Email</span>
          <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {mode === "login" && (
          <label className="field"><span className="field-label">Password</span>
            <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        <button className="btn primary wide" disabled={busy}>{busy ? "…" : mode === "login" ? "Sign in" : "Email me a link"}</button>
        <button type="button" className="link" onClick={() => setMode(mode === "login" ? "reset" : "login")}>
          {mode === "login" ? "Forgot your password?" : "Back to sign in"}
        </button>
      </form>
    </Centered>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase!.auth.updateUser({ password });
    setBusy(false);
    if (error) toast.error(error.message);
    else { toast.ok("Password changed."); onDone(); }
  };
  return (
    <Centered>
      <form className="login" onSubmit={submit}>
        <Brand />
        <h1>Set a new password</h1>
        <label className="field"><span className="field-label">New password</span>
          <input className="input" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn primary wide" disabled={busy}>Save password</button>
      </form>
    </Centered>
  );
}

/* ------------------------------------------------------- admin check ---- */
function Gate({ session }: { session: Session }) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => { api.isAdmin(session.user.id).then(setOk).catch(() => setOk(false)); }, [session.user.id]);
  if (ok === null) return <Centered><span className="spinner" /></Centered>;
  if (!ok) {
    return (
      <Centered>
        <div className="login">
          <Brand />
          <h1>No editing access</h1>
          <p className="muted">{session.user.email} is signed in but isn't on the list of editors. Add it with supabase/admin.sql.</p>
          <button className="btn outline wide" onClick={() => supabase!.auth.signOut()}>Sign out</button>
        </div>
      </Centered>
    );
  }
  return <Dashboard session={session} />;
}

/* ---------------------------------------------------------- dashboard ---- */
const NEW_CONTENT: Record<SectionType, () => SectionContent> = {
  gallery: () => ({ title: "New gallery", note: "", effect: "pile", exposure: "", layout: "auto" } as GalleryContent),
  testimonials: () => ({ title: "Kind words", hint: "Go on, drag them around ↻", items: [{ name: "", quote: "", stars: 5 }] } as TestimonialsContent),
  text: () => ({ heading: "New section", body: "" } as TextContent),
  about: () => ({ title: "Who am I?", intro: "", bullets: [], tag: "", photo: null } as AboutContent),
  marquee: () => ({ words: [] }),
};
const TYPE_LABEL: Record<SectionType, string> = {
  gallery: "Gallery", testimonials: "Testimonials", text: "Text", about: "About", marquee: "Scrolling words",
};
const TYPE_ICON: Record<SectionType, IconName> = { gallery: "grid", testimonials: "quote", text: "text", about: "user", marquee: "marquee" };
const TYPE_HINT: Partial<Record<SectionType, string>> = {
  gallery: "A collage of photos", text: "A heading and paragraphs", testimonials: "Client reviews as cards", about: "Photo and a short bio",
};
const SITE_PAGES: { view: View; label: string; icon: IconName }[] = [
  { view: "hero", label: "Hero", icon: "image" },
  { view: "booking", label: "Booking & contact", icon: "mail" },
  { view: "seo", label: "Search & sharing", icon: "search" },
];
const COLLAPSE_KEY = "ritrato-admin:sidebar-collapsed";
const FOLD_KEY = "ritrato-admin:nav-folded";

function sectionName(s: Section) {
  const c = s.content as unknown as Record<string, string>;
  return c.title || c.heading || TYPE_LABEL[s.type];
}

function readJson<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function writeJson(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* preference only */ } }

type Drawer = null | "all" | "sections";

function Dashboard({ session }: { session: Session }) {
  const [data, setData] = useState<Content | null>(null);
  const [view, setView] = useState<View>(() => (location.hash.slice(1) as View) || "hero");
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [collapsed, setCollapsed] = useState(() => readJson(COLLAPSE_KEY, false));
  const [adding, setAdding] = useState(false);
  const scroller = useRef<HTMLElement>(null);
  const dirty = useRef(false);
  const setDirty = useCallback((d: boolean) => { dirty.current = d; }, []);

  const reload = useCallback(async () => {
    try { setData(await api.fetchAll()); } catch (e) { toast.error(e); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    history.replaceState(null, "", `#${view}`);
    scroller.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [view]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, []);
  // the drawer locks the page behind it, and Escape closes it
  useEffect(() => {
    if (!drawer) return;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(null); };
    addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; removeEventListener("keydown", esc); };
  }, [drawer]);

  const go = (v: View) => {
    setDrawer(null);
    if (v === view) return;
    if (dirty.current && !confirm("You have unsaved changes. Leave without saving?")) return;
    dirty.current = false;
    setView(v);
  };
  const toggleCollapsed = () => setCollapsed((c) => { writeJson(COLLAPSE_KEY, !c); return !c; });

  if (!data) return <Centered><span className="spinner" /></Centered>;
  const sections = data.sections;
  const current = view.startsWith("s:") ? sections.find((s) => s.id === view.slice(2)) : null;
  const currentIndex = current ? sections.indexOf(current) : -1;

  const addSection = async (type: SectionType) => {
    setAdding(false);
    setDrawer(null);
    try {
      const s = await api.addSection(type, (sections.at(-1)?.position ?? 0) + 1, NEW_CONTENT[type]());
      await reload();
      dirty.current = false;
      setView(`s:${s.id}`);
      toast.ok(`${TYPE_LABEL[type]} section added at the bottom of the page. Move it with the arrows up top.`);
    } catch (e) { toast.error(e); }
  };
  const moveSection = async (i: number, dir: number) => {
    const next = [...sections];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setData({ ...data, sections: next });
    try { await api.savePositions("sections", next.map((s) => s.id)); await reload(); } catch (e) { toast.error(e); reload(); }
  };
  const toggleVisible = async (s: Section) => {
    try { await api.updateSection(s.id, { visible: !s.visible }); await reload(); toast.ok(s.visible ? "Hidden from the site." : "Shown on the site."); }
    catch (e) { toast.error(e); }
  };
  const removeSection = async (s: Section) => {
    const n = s.photos.length;
    if (!confirm(`Delete “${sectionName(s)}”${n ? ` and its ${n} photo${n > 1 ? "s" : ""}` : ""}? This can't be undone.\n\nTo take it off the site but keep it, use Hide instead.`)) return;
    try { await api.deleteSection(s); dirty.current = false; setView("hero"); await reload(); toast.ok("Section deleted."); }
    catch (e) { toast.error(e); }
  };

  const props: EditorProps = { data, reload, setDirty };
  let editor: React.ReactNode = null;
  if (view === "hero") editor = <HeroEditor {...props} />;
  else if (view === "booking") editor = <BookingEditor {...props} />;
  else if (view === "seo") editor = <SeoEditor {...props} />;
  else if (current) {
    const sp = { ...props, section: current };
    // keyed by section so switching sections starts a fresh editor
    editor = (
      <div key={current.id}>
        {{
          about: <AboutEditor {...sp} />, marquee: <MarqueeEditor {...sp} />, gallery: <GalleryEditor {...sp} />,
          testimonials: <TestimonialsEditor {...sp} />, text: <TextEditor {...sp} />,
        }[current.type]}
      </div>
    );
  } else editor = <div className="panel"><p className="muted">That section no longer exists.</p></div>;

  const sitePage = SITE_PAGES.find((p) => p.view === view);
  const crumbs = current ? ["Page sections", sectionName(current)] : ["Site", sitePage?.label ?? ""];

  // move / hide / delete for the open section: page actions live in the top bar
  const sectionTools = current && (
    <div className="top-pill">
      <button type="button" className="pill-btn" title="Move up the page" aria-label="Move up the page" disabled={currentIndex === 0} onClick={() => moveSection(currentIndex, -1)}><Icon name="up" /></button>
      <button type="button" className="pill-btn" title="Move down the page" aria-label="Move down the page" disabled={currentIndex === sections.length - 1} onClick={() => moveSection(currentIndex, 1)}><Icon name="down" /></button>
      <button type="button" className="pill-btn" title={current.visible ? "Hide from the site" : "Show on the site"} aria-label={current.visible ? "Hide from the site" : "Show on the site"} onClick={() => toggleVisible(current)}><Icon name={current.visible ? "eye" : "eyeOff"} /></button>
      <button type="button" className="pill-btn danger" title="Delete section" aria-label="Delete section" onClick={() => removeSection(current)}><Icon name="trash" /></button>
    </div>
  );

  const nav = (opts: { collapsed?: boolean; only?: "sections" }) => (
    <NavList
      collapsed={!!opts.collapsed} only={opts.only} view={view} sections={sections} go={go}
      adding={adding} setAdding={setAdding} addSection={addSection}
    />
  );

  return (
    <div className={`shell ${collapsed ? "is-collapsed" : ""}`}>
      {/* laptop: the rail is its own inset card */}
      <aside className="rail">
        <div className="rail-head">
          {collapsed ? <img className="rail-mark" src="/favicon.svg" alt="Ritrato ni Max" /> : <Wordmark />}
          <button type="button" className="rail-toggle" onClick={toggleCollapsed} title={collapsed ? "Expand" : "Collapse"} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
            <Icon name={collapsed ? "panelOpen" : "panelClose"} size={16} />
          </button>
        </div>
        {nav({ collapsed })}
      </aside>

      {/* phone: the same menu as a drawer */}
      <div className={`drawer-scrim ${drawer ? "open" : ""}`} onClick={() => setDrawer(null)} />
      <aside className={`drawer ${drawer ? "open" : ""}`} aria-hidden={!drawer} role="dialog" aria-label="Menu">
        <div className="rail-head"><Wordmark /><button type="button" className="rail-toggle" aria-label="Close menu" onClick={() => setDrawer(null)}><Icon name="x" size={16} /></button></div>
        {drawer && nav({ only: drawer === "sections" ? "sections" : undefined })}
      </aside>

      <div className="stage">
        <div className="content-card">
          <header className="topbar">
            <nav aria-label="Breadcrumb" className="crumbs">
              {crumbs.map((c, i) => (
                <span key={i} className={i === crumbs.length - 1 ? "crumb now" : "crumb"}>
                  {i > 0 && <Icon name="chevRight" size={14} className="crumb-sep" />}{c}
                </span>
              ))}
            </nav>
            <div className="top-right">
              {sectionTools}
              <div className="top-pill">
                <a className="pill-btn worded" href="/" target="_blank" rel="noopener"><Icon name="external" size={16} /><span>View site</span></a>
              </div>
              <AccountMenu email={session.user.email ?? ""} />
            </div>
          </header>
          <main ref={scroller} className="scroll">
            {current && !current.visible && <div className="hidden-banner"><Icon name="eyeOff" size={16} />This section is hidden from the site. Use the eye button up top to show it.</div>}
            {editor}
          </main>
        </div>
      </div>

      {/* phone: bottom nav pill */}
      <nav className="navpill-dock" aria-label="Main sections">
        <div className="navpill">
          <NavTab active={view === "hero"} icon="image" label="Hero" onClick={() => go("hero")} />
          <NavTab active={!!current || drawer === "sections"} icon="layers" label="Sections" onClick={() => setDrawer("sections")} />
          <NavTab active={view === "booking"} icon="mail" label="Contact" onClick={() => go("booking")} />
          <NavTab active={view === "seo" || drawer === "all"} icon="more" label="More" onClick={() => setDrawer("all")} />
        </div>
      </nav>
    </div>
  );
}

function Wordmark() {
  return (
    <div className="wordmark">
      <p>RITRATO <span>ni Max</span></p>
      <small>Website editor</small>
    </div>
  );
}

function NavTab({ active, icon, label, onClick }: { active: boolean; icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" className={`navpill-tab ${active ? "active" : ""}`} onClick={onClick} aria-current={active || undefined}>
      <Icon name={icon} size={22} /><span>{label}</span>
    </button>
  );
}

function NavList({ collapsed, only, view, sections, go, adding, setAdding, addSection }: {
  collapsed: boolean; only?: "sections"; view: View; sections: Section[]; go: (v: View) => void;
  adding: boolean; setAdding: (b: boolean) => void; addSection: (t: SectionType) => void;
}) {
  const [folded, setFolded] = useState<string[]>(() => readJson(FOLD_KEY, []));
  const fold = (g: string) => setFolded((f) => { const n = f.includes(g) ? f.filter((x) => x !== g) : [...f, g]; writeJson(FOLD_KEY, n); return n; });

  const item = (key: string, active: boolean, icon: IconName, label: React.ReactNode, onClick: () => void, dim = false, tip?: string) => (
    <button key={key} type="button" className={`nav-item ${active ? "active" : ""} ${dim ? "dim" : ""}`} onClick={onClick} title={collapsed ? tip : undefined} aria-label={collapsed ? tip : undefined} aria-current={active || undefined}>
      <Icon name={icon} />
      {!collapsed && <span className="nav-label">{label}</span>}
    </button>
  );

  const group = (label: string, children: React.ReactNode, extra?: React.ReactNode) => {
    // the open page's group never folds away
    const isFolded = !collapsed && folded.includes(label) && !(label === "Site" ? !view.startsWith("s:") : view.startsWith("s:"));
    return (
      <div className="nav-group">
        {collapsed ? <div className="nav-gap" /> : (
          <button type="button" className="nav-group-head" onClick={() => fold(label)} aria-expanded={!isFolded}>
            <Icon name="chevRight" size={12} className={isFolded ? "" : "rot"} />{label.toUpperCase()}{extra}
          </button>
        )}
        {!isFolded && <div className="nav-items">{children}</div>}
      </div>
    );
  };

  return (
    <nav className="nav-list">
      {only !== "sections" && group("Site", SITE_PAGES.map((p) => item(p.view, view === p.view, p.icon, p.label, () => go(p.view), false, p.label)))}
      {group("Page sections", (
        <>
          {sections.map((s) => item(
            s.id, view === `s:${s.id}`, TYPE_ICON[s.type],
            <>{sectionName(s)}{!s.visible && <em className="nav-tag">Hidden</em>}</>,
            () => go(`s:${s.id}`), !s.visible, sectionName(s),
          ))}
          {item("add", adding, "plus", "Add a section", () => setAdding(!adding), false, "Add a section")}
          {adding && (
            <div className={`add-menu ${collapsed ? "floating" : ""}`}>
              {(["gallery", "text", "testimonials", "about"] as SectionType[]).map((t) => (
                <button type="button" key={t} onClick={() => addSection(t)}>
                  <Icon name={TYPE_ICON[t]} />
                  <span><strong>{TYPE_LABEL[t]}</strong><small>{TYPE_HINT[t]}</small></span>
                </button>
              ))}
            </div>
          )}
        </>
      ))}
    </nav>
  );
}

function AccountMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("mousedown", close); addEventListener("keydown", esc);
    return () => { removeEventListener("mousedown", close); removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="account" ref={ref}>
      <button type="button" className="avatar" aria-label="Account menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {(email[0] || "?").toUpperCase()}
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu-label"><strong>Signed in</strong><span>{email}</span></div>
          <div className="menu-sep" />
          <a className="menu-item" href="/" target="_blank" rel="noopener" role="menuitem"><Icon name="external" size={16} />View the site</a>
          <div className="menu-sep" />
          <button type="button" className="menu-item danger" role="menuitem" onClick={() => supabase!.auth.signOut()}><Icon name="logout" size={16} />Sign out</button>
        </div>
      )}
    </div>
  );
}
