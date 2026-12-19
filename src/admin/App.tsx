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

type View = "hero" | "booking" | "seo" | "sections" | `s:${string}`;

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
const ADDABLE: SectionType[] = ["gallery", "text", "testimonials", "about"];
/** The sidebar, in the order things appear on the site. "sections" opens the page sections. */
const NAV: { view: View | "sections"; label: string; icon: IconName }[] = [
  { view: "hero", label: "Hero", icon: "image" },
  { view: "sections", label: "Page sections", icon: "layers" },
  { view: "booking", label: "Booking & contact", icon: "mail" },
  { view: "seo", label: "Search & sharing", icon: "search" },
];
const COLLAPSE_KEY = "ritrato-admin:sidebar-collapsed";

function sectionName(s: Section) {
  const c = s.content as unknown as Record<string, string>;
  return c.title || c.heading || TYPE_LABEL[s.type];
}

function readJson<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function writeJson(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* preference only */ } }

/** Closes a popover on an outside click or Escape. */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("mousedown", down); addEventListener("keydown", esc);
    return () => { removeEventListener("mousedown", down); removeEventListener("keydown", esc); };
  }, [open, close, ref]);
}

function Dashboard({ session }: { session: Session }) {
  const [data, setData] = useState<Content | null>(null);
  const [view, setView] = useState<View>(() => (location.hash.slice(1) as View) || "hero");
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(() => readJson(COLLAPSE_KEY, false));
  const [adding, setAdding] = useState(false);
  const lastSection = useRef<string | null>(null);
  const scroller = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLDivElement>(null);
  const dirty = useRef(false);
  const setDirty = useCallback((d: boolean) => { dirty.current = d; }, []);
  const closeAdd = useCallback(() => setAdding(false), []);
  useDismiss(adding, closeAdd, addRef);

  const reload = useCallback(async () => {
    try { setData(await api.fetchAll()); } catch (e) { toast.error(e); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    history.replaceState(null, "", `#${view}`);
    if (view.startsWith("s:")) lastSection.current = view.slice(2);
    scroller.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [view]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, []);
  useEffect(() => {
    if (!drawer) return;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; removeEventListener("keydown", esc); };
  }, [drawer]);
  // keep the open section's tab in view in the strip (it scrolls sideways on a phone)
  useEffect(() => {
    document.querySelector(".subtabs .subtab.active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [view, data]);

  const go = (v: View) => {
    setDrawer(false);
    setAdding(false);
    if (v === view) return;
    if (dirty.current && !confirm("You have unsaved changes. Leave without saving?")) return;
    dirty.current = false;
    setView(v);
  };
  const toggleCollapsed = () => setCollapsed((c) => { writeJson(COLLAPSE_KEY, !c); return !c; });

  if (!data) return <Centered><span className="spinner" /></Centered>;
  const sections = data.sections;
  const inSections = view.startsWith("s:") || view === "sections";
  const current = view.startsWith("s:") ? sections.find((s) => s.id === view.slice(2)) : null;
  const currentIndex = current ? sections.indexOf(current) : -1;

  /** "Page sections": back to the one you had open, else the first. */
  const openSections = () => {
    const keep = sections.find((s) => s.id === lastSection.current) ?? sections[0];
    go(keep ? `s:${keep.id}` : "sections");
  };
  const navTo = (v: View | "sections") => (v === "sections" ? openSections() : go(v));

  const addSection = async (type: SectionType) => {
    setAdding(false);
    try {
      const s = await api.addSection(type, (sections.at(-1)?.position ?? 0) + 1, NEW_CONTENT[type]());
      await reload();
      dirty.current = false;
      setView(`s:${s.id}`);
      toast.ok(`${TYPE_LABEL[type]} added at the bottom of the page. Move it with the arrows up top.`);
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
    const i = sections.indexOf(s);
    const neighbour = sections[i + 1] ?? sections[i - 1];
    try {
      await api.deleteSection(s); dirty.current = false;
      setView(neighbour ? `s:${neighbour.id}` : "sections");
      await reload(); toast.ok("Section deleted.");
    } catch (e) { toast.error(e); }
  };

  const props: EditorProps = { data, reload, setDirty };
  let editor: React.ReactNode = null;
  if (view === "hero") editor = <HeroEditor {...props} />;
  else if (view === "booking") editor = <BookingEditor {...props} />;
  else if (view === "seo") editor = <SeoEditor {...props} />;
  else if (view === "sections" || !current) {
    editor = (
      <div className="panel">
        <h1 className="panel-title">Page sections</h1>
        <p className="panel-intro">{sections.length ? "Pick a section above." : "There are no sections between the hero and the booking line yet. Add one:"}</p>
        <div className="add-grid">{ADDABLE.map((t) => <AddChoice key={t} type={t} onPick={addSection} />)}</div>
      </div>
    );
  } else {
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
  }

  const navItem = NAV.find((n) => (n.view === "sections" ? inSections : n.view === view));
  const crumbs = current ? ["Page sections", sectionName(current)] : [navItem?.label ?? ""];

  // move / hide / delete for the open section: page actions live in the top bar
  const sectionTools = current && (
    <div className="top-pill">
      <button type="button" className="pill-btn" title="Move up the page" aria-label="Move up the page" disabled={currentIndex === 0} onClick={() => moveSection(currentIndex, -1)}><Icon name="up" /></button>
      <button type="button" className="pill-btn" title="Move down the page" aria-label="Move down the page" disabled={currentIndex === sections.length - 1} onClick={() => moveSection(currentIndex, 1)}><Icon name="down" /></button>
      <button type="button" className="pill-btn" title={current.visible ? "Hide from the site" : "Show on the site"} aria-label={current.visible ? "Hide from the site" : "Show on the site"} onClick={() => toggleVisible(current)}><Icon name={current.visible ? "eye" : "eyeOff"} /></button>
      <button type="button" className="pill-btn danger" title="Delete section" aria-label="Delete section" onClick={() => removeSection(current)}><Icon name="trash" /></button>
    </div>
  );

  const navList = (isCollapsed: boolean) => (
    <nav className="nav-list">
      {NAV.map((n) => {
        const active = n.view === "sections" ? inSections : n.view === view;
        return (
          <button key={n.view} type="button" className={`nav-item ${active ? "active" : ""}`} onClick={() => navTo(n.view)}
            title={isCollapsed ? n.label : undefined} aria-label={isCollapsed ? n.label : undefined} aria-current={active || undefined}>
            <Icon name={n.icon} />{!isCollapsed && <span className="nav-label">{n.label}</span>}
          </button>
        );
      })}
    </nav>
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
        {navList(collapsed)}
      </aside>

      {/* phone: the same menu as a drawer */}
      <div className={`drawer-scrim ${drawer ? "open" : ""}`} onClick={() => setDrawer(false)} />
      <aside className={`drawer ${drawer ? "open" : ""}`} aria-hidden={!drawer} role="dialog" aria-label="Menu">
        <div className="rail-head"><Wordmark /><button type="button" className="rail-toggle" aria-label="Close menu" onClick={() => setDrawer(false)}><Icon name="x" size={16} /></button></div>
        {navList(false)}
      </aside>

      <div className="stage">
        <div className="content-card">
          <header className="topbar">
            <div className="topbar-row">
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
            </div>

            {/* the page's sections as tabs, top to bottom, with + at the end */}
            {inSections && (
              <div className="subtabs-row" ref={addRef}>
                <div className="subtabs">
                  {sections.map((s) => (
                    <button key={s.id} type="button" className={`subtab ${view === `s:${s.id}` ? "active" : ""} ${s.visible ? "" : "off"}`}
                      onClick={() => go(`s:${s.id}`)} title={s.visible ? undefined : "Hidden from the site"}>
                      {!s.visible && <Icon name="eyeOff" size={13} />}{sectionName(s)}
                    </button>
                  ))}
                  <button type="button" className={`subtab add ${adding ? "active" : ""}`} onClick={() => setAdding(!adding)} aria-expanded={adding} aria-label="Add a section" title="Add a section">
                    <Icon name="plus" size={16} />
                  </button>
                </div>
                {adding && (
                  <div className="menu add-pop" role="menu">
                    <div className="menu-label"><strong>Add a section</strong><span>It goes at the bottom of the page</span></div>
                    {ADDABLE.map((t) => (
                      <button type="button" key={t} className="menu-item tall" role="menuitem" onClick={() => addSection(t)}>
                        <Icon name={TYPE_ICON[t]} size={18} />
                        <span><strong>{TYPE_LABEL[t]}</strong><small>{TYPE_HINT[t]}</small></span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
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
          <NavTab active={inSections} icon="layers" label="Sections" onClick={openSections} />
          <NavTab active={view === "booking"} icon="mail" label="Contact" onClick={() => go("booking")} />
          <NavTab active={view === "seo" || drawer} icon="more" label="More" onClick={() => setDrawer(true)} />
        </div>
      </nav>
    </div>
  );
}

function AddChoice({ type, onPick }: { type: SectionType; onPick: (t: SectionType) => void }) {
  return (
    <button type="button" className="add-choice" onClick={() => onPick(type)}>
      <Icon name={TYPE_ICON[type]} size={22} />
      <strong>{TYPE_LABEL[type]}</strong><small>{TYPE_HINT[type]}</small>
    </button>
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

function AccountMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);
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
