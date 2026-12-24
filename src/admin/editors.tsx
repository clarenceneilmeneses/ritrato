import { useEffect, useMemo, useState, type ReactNode } from "react";
import { light } from "../shared/layout";
import * as api from "./api";
import { Icon } from "./icons";
import { Sortable } from "./Sortable";
import { Area, DropZone, Field, IconBtn, ListEditor, SaveBar, Text, move, toast } from "./ui";
import type {
  AboutContent, Content, EquipmentContent, GalleryContent, MarqueeContent, Pic, Section, SiteContent,
  TestimonialsContent, TextContent, WorkStyle,
} from "../shared/types";

export interface EditorProps {
  data: Content;
  reload: () => Promise<void>;
  setDirty: (d: boolean) => void;
}

/** Local copy of something saved, with dirty tracking and a save action. */
export function useDraft<T>(saved: T, setDirty: (d: boolean) => void, save: (v: T) => Promise<void>, reload: () => Promise<void>,
  /** something else that is saved along with it, like the order of the photos */
  also?: { dirty: boolean; reset: () => void }) {
  const [draft, setDraft] = useState<T>(saved);
  const [saving, setSaving] = useState(false);
  const savedJson = JSON.stringify(saved);
  useEffect(() => setDraft(JSON.parse(savedJson)), [savedJson]);
  const dirty = JSON.stringify(draft) !== savedJson || !!also?.dirty;
  useEffect(() => { setDirty(dirty); return () => setDirty(false); }, [dirty, setDirty]);
  const bar = (
    <SaveBar
      dirty={dirty}
      saving={saving}
      onReset={() => { setDraft(JSON.parse(savedJson)); also?.reset(); }}
      onSave={async () => {
        setSaving(true);
        try { await save(draft); await reload(); toast.ok("Saved. It's live on the site."); }
        catch (e) { toast.error(e); }
        finally { setSaving(false); }
      }}
    />
  );
  return { draft, setDraft, bar };
}

export function Panel({ title, intro, wide, children }: { title: string; intro?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`panel ${wide ? "wide" : ""}`}>
      <h1 className="panel-title">{title}</h1>
      {intro && <p className="panel-intro">{intro}</p>}
      {children}
    </div>
  );
}

export function Card({ title, children, aside }: { title?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card">
      {(title || aside) && <div className="card-head">{title && <h2>{title}</h2>}{aside}</div>}
      {children}
    </section>
  );
}

/* =================================================================== SITE == */
function useSiteDraft(p: EditorProps) {
  return useDraft<SiteContent>(p.data.site, p.setDirty, api.saveSite, p.reload);
}

export function HeroEditor(p: EditorProps) {
  const { draft, setDraft, bar } = useSiteDraft(p);
  const all = useMemo(() => {
    const seen = new Set<string>();
    return p.data.sections.filter((s) => s.type === "gallery").flatMap((s) =>
      s.photos.filter((ph) => !seen.has(ph.url) && seen.add(ph.url)).map((ph) => ({ ph, from: (s.content as GalleryContent).title })));
  }, [p.data.sections]);
  const chosen = draft.hero.photos.map((x) => x.url);
  const toggle = (ph: Pic) => {
    const has = chosen.includes(ph.url);
    if (!has && chosen.length >= 10) { toast.error("The hero has room for 10 photos. Remove one first."); return; }
    const photos = has ? draft.hero.photos.filter((x) => x.url !== ph.url) : [...draft.hero.photos, { url: ph.url, width: ph.width, height: ph.height }];
    setDraft({ ...draft, hero: { ...draft.hero, photos } });
  };
  return (
    <Panel title="Hero" intro="The first screen: the logo, the line under it, and the photos floating around it.">
      <Card title="Line under the logo">
        <Field label="Text" hint="Shown in big condensed letters under “Ritrato ni Max”.">
          <Text value={draft.hero.subtitle} onChange={(v) => setDraft({ ...draft, hero: { ...draft.hero, subtitle: v } })} />
        </Field>
      </Card>
      <Card title={`Floating photos · ${chosen.length} of 10`} aside={<span className="muted">Drag these into order. The order decides which spot on the screen each one gets.</span>}>
        <Sortable className="tiles" ids={chosen}
          onReorder={(urls) => setDraft({ ...draft, hero: { ...draft.hero, photos: urls.map((u) => draft.hero.photos.find((x) => x.url === u)!) } })}
          render={(url, i) => (
            <div className="tile">
              <img src={light(url)} alt="" draggable={false} />
              <span className="tile-n">{i + 1}</span>
              <button type="button" className="tile-x" data-nodrag aria-label={`Remove photo ${i + 1} from the hero`} onClick={() => setDraft({ ...draft, hero: { ...draft.hero, photos: draft.hero.photos.filter((x) => x.url !== url) } })}>
                <span><Icon name="x" size={14} /></span>
              </button>
            </div>
          )} />
        {!chosen.length && <p className="muted">None yet. Pick some below.</p>}
      </Card>
      <Card title="Pick from the galleries" aside={<span className="muted">Click to add or remove.</span>}>
        <div className="pick-grid">
          {all.map(({ ph, from }) => {
            const n = chosen.indexOf(ph.url);
            return (
              <button type="button" key={ph.id} className={`pick ${n >= 0 ? "on" : ""}`} onClick={() => toggle(ph)} title={from}>
                <img src={light(ph.url)} alt="" loading="lazy" />
                {n >= 0 && <span className="pick-n">{n + 1}</span>}
              </button>
            );
          })}
        </div>
        {!all.length && <p className="muted">Add photos to a gallery first. The hero picks from them.</p>}
      </Card>
      {bar}
    </Panel>
  );
}

const WORK_STYLES: { value: WorkStyle; label: string; hint: string }[] = [
  { value: "collage", label: "Collage", hint: "All photos on one screen, dealt out like a stack of prints." },
  { value: "sideways", label: "Albums", hint: "One row with a cover for each gallery. Tapping a cover opens that album, so nobody has to scroll past the others." },
];

export function GalleryStyleEditor(p: EditorProps) {
  const { draft, setDraft, bar } = useSiteDraft(p);
  return (
    <Panel title="Gallery style" intro="How all the galleries look on the site. Switch any time; the photos and their order stay the same.">
      <div className="style-grid">
        {WORK_STYLES.map((s) => {
          const on = draft.work.style === s.value;
          return (
            <div key={s.value} className={`style-choice ${on ? "on" : ""}`}>
              <button type="button" aria-pressed={on} onClick={() => setDraft({ ...draft, work: { ...draft.work, style: s.value } })}>
                <span className={`style-art ${s.value}`} aria-hidden="true"><i /><i /><i /><i /><i /></span>
                <strong>{s.label}{on && <em>Selected</em>}</strong>
                <small>{s.hint}</small>
              </button>
              <a href={`/?works=${s.value}`} target="_blank" rel="noopener">Preview without changing the site ↗</a>
            </div>
          );
        })}
      </div>
      {draft.work.style === "sideways" && (
        <Card title="Title above the covers">
          <Field label="Text" hint="The covers follow the order of your gallery tabs. To change a cover photo, open that gallery's tab.">
            <Text value={draft.work.title} onChange={(v) => setDraft({ ...draft, work: { ...draft.work, title: v } })} maxLength={22} />
          </Field>
        </Card>
      )}
      {bar}
    </Panel>
  );
}

export function BookingEditor(p: EditorProps) {
  const { draft, setDraft, bar } = useSiteDraft(p);
  const set = <K extends keyof SiteContent>(k: K, v: Partial<SiteContent[K]>) => setDraft({ ...draft, [k]: { ...draft[k], ...v } });
  return (
    <Panel title="Booking & contact" intro="The big closing line and how people reach Max.">
      <Card title="Closing line">
        <div className="grid2">
          <Field label="First line"><Text value={draft.cta.line1} onChange={(v) => set("cta", { line1: v })} /></Field>
          <Field label="Second line"><Text value={draft.cta.line2} onChange={(v) => set("cta", { line2: v })} /></Field>
        </div>
        <Field label="Top bar button" hint="The button in the top-right corner. It opens the first contact below."><Text value={draft.cta.button} onChange={(v) => set("cta", { button: v })} maxLength={22} /></Field>
      </Card>
      <Card title="Contact" aside={<span className="muted">Shown as buttons with icons under the closing line. Empty ones are hidden.</span>}>
        <div className="grid2">
          <Field label="Email"><Text value={draft.contact.email} placeholder="hello@ritratonimax.com" onChange={(v) => set("contact", { email: v.trim() })} /></Field>
          <Field label="Phone"><Text value={draft.contact.phone} placeholder="+63 917 000 0000" onChange={(v) => set("contact", { phone: v })} /></Field>
          <Field label="Instagram" hint="A link or just the @handle."><Text value={draft.contact.instagram} placeholder="@ritratonimax" onChange={(v) => set("contact", { instagram: v.trim() })} /></Field>
          <Field label="Facebook" hint="A link or the page name."><Text value={draft.contact.facebook} placeholder="facebook.com/ritratonimax" onChange={(v) => set("contact", { facebook: v.trim() })} /></Field>
        </div>
      </Card>
      <Card title="Footer">
        <Field label="Tagline"><Text value={draft.footer.tagline} onChange={(v) => set("footer", { tagline: v })} /></Field>
      </Card>
      {bar}
    </Panel>
  );
}

export function SeoEditor(p: EditorProps) {
  const { draft, setDraft, bar } = useSiteDraft(p);
  return (
    <Panel title="Search & sharing" intro="What Google and link previews show.">
      <Card>
        <Field label="Page title" hint={`${draft.seo.title.length} characters. Around 60 or fewer reads best in Google.`}>
          <Text value={draft.seo.title} onChange={(v) => setDraft({ ...draft, seo: { ...draft.seo, title: v } })} />
        </Field>
        <Field label="Description" hint={`${draft.seo.description.length} characters. Around 155 or fewer.`}>
          <Area rows={3} value={draft.seo.description} onChange={(v) => setDraft({ ...draft, seo: { ...draft.seo, description: v } })} />
        </Field>
      </Card>
      <div className="serp">
        <span className="serp-url">ritratonimax.com</span>
        <span className="serp-title">{draft.seo.title || "Page title"}</span>
        <span className="serp-desc">{draft.seo.description}</span>
      </div>
      {bar}
    </Panel>
  );
}

/* ============================================================== SECTIONS == */
export interface SectionEditorProps extends EditorProps { section: Section }

function useSectionDraft<C>(p: SectionEditorProps) {
  return useDraft<C>(p.section.content as C, p.setDirty, (c) => api.updateSection(p.section.id, { content: c as never }), p.reload);
}

export function AboutEditor(p: SectionEditorProps) {
  const { draft, setDraft, bar } = useSectionDraft<AboutContent>(p);
  const [busy, setBusy] = useState<string | null>(null);
  const uploadPhoto = async (file: File) => {
    setBusy("Uploading…");
    try {
      const up = await api.uploadImage(file, p.section.id);
      const old = draft.photo?.storage_path;
      const content = { ...(p.section.content as AboutContent), photo: up };
      await api.updateSection(p.section.id, { content });
      if (old) await api.removeFiles([old]);
      await p.reload();
      setDraft({ ...draft, photo: up });
      toast.ok("Photo changed.");
    } catch (e) { toast.error(e); } finally { setBusy(null); }
  };
  return (
    <Panel title="About" intro="The “Who am I?” section.">
      <Card title="Photo" aside={<span className="muted">A cut-out on black looks best, like the original.</span>}>
        <div className="about-photo-edit">
          {draft.photo ? <img src={draft.photo.url} alt="" /> : <div className="preview-empty">No photo: the text spans the full width.</div>}
          <div className="stack">
            <DropZone multiple={false} busy={busy} onFiles={(f) => uploadPhoto(f[0])}>{draft.photo ? "Drop a new photo to replace it" : undefined}</DropZone>
            {draft.photo && <button type="button" className="btn ghost danger" onClick={() => setDraft({ ...draft, photo: null })}>Remove photo</button>}
          </div>
        </div>
        <Field label="Label on the photo" hint="The small cream tag. Leave empty to hide it."><Text value={draft.tag} onChange={(v) => setDraft({ ...draft, tag: v })} /></Field>
      </Card>
      <Card title="Text">
        <Field label="Heading"><Text value={draft.title} onChange={(v) => setDraft({ ...draft, title: v })} /></Field>
        <Field label="Intro" hint={<>Put <b>**double asterisks**</b> around words to make them bold.</>}>
          <Area rows={2} value={draft.intro} onChange={(v) => setDraft({ ...draft, intro: v })} />
        </Field>
        <span className="field-label">Bullet points</span>
        <ListEditor multiline items={draft.bullets} onChange={(v) => setDraft({ ...draft, bullets: v })} addLabel="Add a bullet point" />
      </Card>
      {bar}
    </Panel>
  );
}

export function MarqueeEditor(p: SectionEditorProps) {
  const { draft, setDraft, bar } = useSectionDraft<MarqueeContent>(p);
  return (
    <Panel title="Scrolling words" intro="The big words that slide sideways across the page.">
      <Card>
        <p className="muted">Leave the list empty to use the gallery titles automatically.</p>
        <ListEditor items={draft.words} onChange={(v) => setDraft({ ...draft, words: v })} addLabel="Add a word" placeholder="e.g. Portraits" />
      </Card>
      {bar}
    </Panel>
  );
}

export function TextEditor(p: SectionEditorProps) {
  const { draft, setDraft, bar } = useSectionDraft<TextContent>(p);
  return (
    <Panel title="Text section" intro="A heading and a few paragraphs: rates, services, an announcement, anything.">
      <Card>
        <Field label="Heading"><Text value={draft.heading} onChange={(v) => setDraft({ ...draft, heading: v })} /></Field>
        <Field label="Text" hint={<>Leave an empty line between paragraphs. <b>**double asterisks**</b> make words bold.</>}>
          <Area rows={10} value={draft.body} onChange={(v) => setDraft({ ...draft, body: v })} />
        </Field>
      </Card>
      {bar}
    </Panel>
  );
}

export function TestimonialsEditor(p: SectionEditorProps) {
  const { draft, setDraft, bar } = useSectionDraft<TestimonialsContent>(p);
  const items = draft.items || [];
  const setItems = (v: TestimonialsContent["items"]) => setDraft({ ...draft, items: v });
  return (
    <Panel title="Testimonials" intro="Kind words from clients, shown as cards people can drag around.">
      <Card>
        <div className="grid2">
          <Field label="Heading"><Text value={draft.title} onChange={(v) => setDraft({ ...draft, title: v })} /></Field>
          <Field label="Small hint" hint="Shown on computers only."><Text value={draft.hint} onChange={(v) => setDraft({ ...draft, hint: v })} /></Field>
        </div>
      </Card>
      {items.map((t, i) => (
        <Card key={i} title={t.name || `Testimonial ${i + 1}`} aside={
          <div className="row-tools">
            <IconBtn label="Move up" disabled={i === 0} onClick={() => setItems(move(items, i, -1))}><Icon name="up" size={16} /></IconBtn>
            <IconBtn label="Move down" disabled={i === items.length - 1} onClick={() => setItems(move(items, i, 1))}><Icon name="down" size={16} /></IconBtn>
            <IconBtn label="Remove" tone="danger" onClick={() => setItems(items.filter((_, k) => k !== i))}><Icon name="x" size={16} /></IconBtn>
          </div>
        }>
          <div className="grid2">
            <Field label="Name"><Text value={t.name} onChange={(v) => setItems(items.map((x, k) => (k === i ? { ...x, name: v } : x)))} /></Field>
            <Field label="Stars">
              <div className="stars-pick">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button type="button" key={n} className={n <= t.stars ? "on" : ""} aria-label={`${n} stars`}
                    onClick={() => setItems(items.map((x, k) => (k === i ? { ...x, stars: n } : x)))}>★</button>
                ))}
              </div>
            </Field>
          </div>
          <Field label="What they said"><Area rows={3} value={t.quote} onChange={(v) => setItems(items.map((x, k) => (k === i ? { ...x, quote: v } : x)))} /></Field>
        </Card>
      ))}
      <button type="button" className="btn ghost wide" onClick={() => setItems([...items, { name: "", quote: "", stars: 5 }])}>+ Add a testimonial</button>
      {bar}
    </Panel>
  );
}

/* ============================================================ EQUIPMENT == */
export function EquipmentEditor(p: SectionEditorProps) {
  const { draft, setDraft, bar } = useSectionDraft<EquipmentContent>(p);
  const groups = draft.groups || [];
  const setGroups = (v: EquipmentContent["groups"]) => setDraft({ ...draft, groups: v });
  const patch = (i: number, v: Partial<EquipmentContent["groups"][number]>) => setGroups(groups.map((g, k) => (k === i ? { ...g, ...v } : g)));
  const empty = !groups.some((g) => g.items.some((x) => x.trim()));
  return (
    <Panel title={draft.title || "Equipment"} intro="What Max shoots with, listed by group. Groups with nothing in them are not shown.">
      {empty && <p className="notice">This section is not on the site yet. It appears once you add the first item and save.</p>}
      <Card>
        <Field label="Heading"><Text value={draft.title} onChange={(v) => setDraft({ ...draft, title: v })} /></Field>
      </Card>
      {groups.map((g, i) => (
        <Card key={i} title={g.name || `Group ${i + 1}`} aside={
          <div className="row-tools">
            <IconBtn label="Move up" disabled={i === 0} onClick={() => setGroups(move(groups, i, -1))}><Icon name="up" size={16} /></IconBtn>
            <IconBtn label="Move down" disabled={i === groups.length - 1} onClick={() => setGroups(move(groups, i, 1))}><Icon name="down" size={16} /></IconBtn>
            <IconBtn label="Remove" tone="danger" onClick={() => setGroups(groups.filter((_, k) => k !== i))}><Icon name="x" size={16} /></IconBtn>
          </div>
        }>
          <Field label="Group name"><Text value={g.name} onChange={(v) => patch(i, { name: v })} /></Field>
          <Field label="Items" hint="One per line. You can paste a whole list.">
            <Area rows={4} value={g.items.join("\n")} onChange={(v) => patch(i, { items: v.split("\n") })} />
          </Field>
        </Card>
      ))}
      <button type="button" className="btn ghost wide" onClick={() => setGroups([...groups, { name: "", items: [] }])}>+ Add a group</button>
      {bar}
    </Panel>
  );
}
