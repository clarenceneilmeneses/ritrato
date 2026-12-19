import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import * as api from "./api";
import { supabase } from "../shared/supabase";
import { Toasts, toast } from "./ui";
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
      <div><strong>Ritrato ni Max</strong><span>Admin</span></div>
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
          <button className="btn ghost wide" onClick={() => supabase!.auth.signOut()}>Sign out</button>
        </div>
      </Centered>
    );
  }
  return <Dashboard session={session} />;
}

/* ---------------------------------------------------------- dashboard ---- */
const NEW_CONTENT: Record<SectionType, () => SectionContent> = {
  gallery: () => ({ title: "New gallery", note: "", effect: "pile", exposure: "f/2.0  1/200  ISO 200", layout: "auto" } as GalleryContent),
  testimonials: () => ({ title: "Kind words", hint: "Go on, drag them around ↻", items: [{ name: "", quote: "", stars: 5 }] } as TestimonialsContent),
  text: () => ({ heading: "New section", body: "" } as TextContent),
  about: () => ({ title: "Who am I?", intro: "", bullets: [], tag: "", photo: null } as AboutContent),
  marquee: () => ({ words: [] }),
};
const TYPE_LABEL: Record<SectionType, string> = {
  gallery: "Gallery", testimonials: "Testimonials", text: "Text", about: "About", marquee: "Scrolling words",
};
const TYPE_ICON: Record<SectionType, string> = { gallery: "▦", testimonials: "❝", text: "¶", about: "☺", marquee: "⇋" };

function sectionName(s: Section) {
  const c = s.content as unknown as Record<string, string>;
  return c.title || c.heading || TYPE_LABEL[s.type];
}

function Dashboard({ session }: { session: Session }) {
  const [data, setData] = useState<Content | null>(null);
  const [view, setView] = useState<View>(() => (location.hash.slice(1) as View) || "hero");
  const [adding, setAdding] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dirty = useRef(false);
  const setDirty = useCallback((d: boolean) => { dirty.current = d; }, []);

  const reload = useCallback(async () => {
    try { setData(await api.fetchAll()); } catch (e) { toast.error(e); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { history.replaceState(null, "", `#${view}`); window.scrollTo(0, 0); }, [view]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, []);

  const go = (v: View) => {
    if (v === view) return;
    if (dirty.current && !confirm("You have unsaved changes. Leave without saving?")) return;
    dirty.current = false;
    setView(v);
    setMenuOpen(false);
  };

  if (!data) return <Centered><span className="spinner" /></Centered>;
  const sections = data.sections;
  const current = view.startsWith("s:") ? sections.find((s) => s.id === view.slice(2)) : null;

  const addSection = async (type: SectionType) => {
    setAdding(false);
    try {
      const s = await api.addSection(type, (sections.at(-1)?.position ?? 0) + 1, NEW_CONTENT[type]());
      await reload();
      dirty.current = false;
      setView(`s:${s.id}`);
      toast.ok(`${TYPE_LABEL[type]} section added at the end. Move it with the arrows.`);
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

  return (
    <div className={`shell ${menuOpen ? "menu-open" : ""}`}>
      <aside className="side">
        <Brand />
        <nav>
          <p className="side-label">Site</p>
          <SideLink active={view === "hero"} onClick={() => go("hero")} icon="◎">Hero</SideLink>
          <SideLink active={view === "booking"} onClick={() => go("booking")} icon="✉">Booking & contact</SideLink>
          <SideLink active={view === "seo"} onClick={() => go("seo")} icon="⌕">Search & sharing</SideLink>

          <p className="side-label">Page sections <span>top to bottom</span></p>
          {sections.map((s, i) => (
            <div key={s.id} className={`side-section ${view === `s:${s.id}` ? "active" : ""} ${s.visible ? "" : "hidden"}`}>
              <button type="button" className="side-link" onClick={() => go(`s:${s.id}`)}>
                <span className="side-icon">{TYPE_ICON[s.type]}</span>
                <span className="side-text">{sectionName(s)}{!s.visible && <em> · hidden</em>}</span>
              </button>
              <div className="side-tools">
                <button type="button" title="Move up" aria-label="Move up" disabled={i === 0} onClick={() => moveSection(i, -1)}>↑</button>
                <button type="button" title="Move down" aria-label="Move down" disabled={i === sections.length - 1} onClick={() => moveSection(i, 1)}>↓</button>
                <button type="button" title={s.visible ? "Hide from the site" : "Show on the site"} aria-label={s.visible ? "Hide" : "Show"} onClick={() => toggleVisible(s)}>{s.visible ? "◉" : "○"}</button>
                <button type="button" className="danger" title="Delete" aria-label="Delete" onClick={() => removeSection(s)}>✕</button>
              </div>
            </div>
          ))}
          <div className="add-wrap">
            <button type="button" className="btn ghost wide" onClick={() => setAdding(!adding)}>+ Add a section</button>
            {adding && (
              <div className="add-menu">
                {(["gallery", "text", "testimonials", "about", "marquee"] as SectionType[]).map((t) => (
                  <button type="button" key={t} onClick={() => addSection(t)}><span>{TYPE_ICON[t]}</span>{TYPE_LABEL[t]}</button>
                ))}
              </div>
            )}
          </div>
        </nav>
        <div className="side-foot">
          <span title={session.user.email}>{session.user.email}</span>
          <button type="button" className="link" onClick={() => supabase!.auth.signOut()}>Sign out</button>
        </div>
      </aside>

      <main className="main">
        <header className="top">
          <button type="button" className="icon-btn menu-btn" aria-label="Menu" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
          <a className="btn ghost" href="/" target="_blank" rel="noopener">View site ↗</a>
        </header>
        {editor}
      </main>
    </div>
  );
}

function SideLink({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: string; children: React.ReactNode }) {
  return (
    <button type="button" className={`side-link ${active ? "active" : ""}`} onClick={onClick}>
      <span className="side-icon">{icon}</span><span className="side-text">{children}</span>
    </button>
  );
}
