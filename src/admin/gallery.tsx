import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { coverOf } from "../shared/content";
import { light } from "../shared/layout";
import * as api from "./api";
import { Card, Panel, useDraft, type SectionEditorProps } from "./editors";
import { Icon } from "./icons";
import { Sortable, placeAt } from "./Sortable";
import { AlbumPreview, CollagePreview, DropZone, Field, IconBtn, Text, pickFile, toast } from "./ui";
import type { GalleryContent, Photo, Section } from "../shared/types";

const SIZE_KEY = "ritrato-admin:big-photos";

/** Pick the photo on the gallery's cover, and which part of it shows. */
function CoverCard({ draft, setDraft, photos }: { draft: GalleryContent; setDraft: (c: GalleryContent) => void; photos: Photo[] }) {
  const cover = coverOf(draft, photos)!;
  const pos = draft.coverPos ?? 50;
  // covers are 2:3, so a photo is only ever cropped one way: at its sides, or at its top and bottom
  const ratio = cover.width / cover.height / (2 / 3);
  const sides = ratio > 1;
  return (
    <Card title="Cover" aside={<span className="muted">The picture people tap to open this album.</span>}>
      <div className="cover-edit">
        <div className="cover-preview">
          <img src={light(cover.url)} alt="" style={{ objectPosition: `${pos}% ${pos}%` }} />
          <strong>{draft.title}</strong>
          <span>See all →</span>
        </div>
        <div>
          {Math.abs(ratio - 1) > .02 && (
            <label className="cover-pos">
              <span>{sides ? "Move the photo left or right" : "Move the photo up or down"}</span>
              <input type="range" min={0} max={100} value={pos} onChange={(e) => setDraft({ ...draft, cover: cover.id, coverPos: +e.target.value })} />
            </label>
          )}
          <div className="pick-grid">
            {photos.map((ph, i) => (
              <button type="button" key={ph.id} className={`pick ${ph.id === cover.id ? "on" : ""}`} aria-pressed={ph.id === cover.id}
                aria-label={`Use photo ${i + 1} as the cover`} onClick={() => setDraft({ ...draft, cover: ph.id, coverPos: 50 })}>
                <img src={light(ph.url)} alt="" loading="lazy" />
                {ph.id === cover.id && <span className="pick-n">✓</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

/** "Move to number …": type a place in the order and press Enter. */
function PlaceInput({ value, max, onPlace }: { value?: number; max: number; onPlace: (n: number) => void }) {
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => setText(value ? String(value) : ""), [value]);
  const go = () => {
    const n = parseInt(text, 10);
    if (n >= 1) onPlace(Math.min(n, max));
    else setText(value ? String(value) : "");
  };
  return (
    <form className="place" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <label><span>Move to no.</span>
        <input className="input" inputMode="numeric" value={text} placeholder={`1–${max}`} onChange={(e) => setText(e.target.value.replace(/\D/g, ""))} />
      </label>
      <button type="submit" className="btn small" disabled={!text || +text === value}>Go</button>
    </form>
  );
}

function GalleryPicker({ galleries, disabled, onPick }: { galleries: Section[]; disabled: boolean; onPick: (s: Section) => void }) {
  if (!galleries.length) return null;
  return (
    <select className="input pick-gallery" aria-label="Move to another gallery" value="" disabled={disabled}
      onChange={(e) => { const s = galleries.find((g) => g.id === e.target.value); if (s) onPick(s); }}>
      <option value="" disabled>Move to gallery…</option>
      {galleries.map((g) => <option key={g.id} value={g.id}>{(g.content as GalleryContent).title}{g.visible ? "" : " (hidden)"}</option>)}
    </select>
  );
}

/** One photo up close: its place, description, and everything that can be done with it. */
function PhotoDialog({ photo, index, count, brands, busy, isCover, galleries, onClose, onStep, onPlace, onAlt, onCover, onReplace, onMoveOut, onDelete }: {
  photo: Photo; index: number; count: number; brands: boolean; busy: boolean; isCover: boolean | null; galleries: Section[];
  onClose: () => void; onStep: (by: number) => void; onPlace: (n: number) => void; onAlt: (alt: string) => void;
  onCover: () => void; onReplace: () => void; onMoveOut: (s: Section) => void; onDelete: () => void;
}) {
  const [alt, setAlt] = useState(photo.alt);
  const latest = useRef({ alt, onAlt, onClose, onStep });
  latest.current = { alt, onAlt, onClose, onStep };
  const box = useRef<HTMLDivElement>(null);
  // saved when you leave the photo, however you leave it
  useEffect(() => () => latest.current.onAlt(latest.current.alt), []);
  useEffect(() => {
    const root = document.getElementById("root")!;
    root.inert = true;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { latest.current.onClose(); return; }
      if ((e.target as HTMLElement).matches("input, textarea, select")) return;
      if (e.key === "ArrowLeft") latest.current.onStep(-1);
      if (e.key === "ArrowRight") latest.current.onStep(1);
    };
    addEventListener("keydown", key);
    return () => { root.inert = false; removeEventListener("keydown", key); };
  }, []);
  const noun = brands ? "Logo" : "Photo";
  return createPortal(
    <div className="sheet-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={`${noun} ${index + 1} of ${count}`} tabIndex={-1} ref={box}>
        <div className="sheet-img"><img src={light(photo.url)} alt={photo.alt} /></div>
        <div className="sheet-side">
          <div className="sheet-head">
            <strong>{noun} {index + 1} <span className="muted">of {count}</span></strong>
            <div className="row-tools">
              <IconBtn label="Previous" disabled={index === 0} onClick={() => onStep(-1)}><Icon name="left" size={16} /></IconBtn>
              <IconBtn label="Next" disabled={index === count - 1} onClick={() => onStep(1)}><Icon name="right" size={16} /></IconBtn>
              <IconBtn label="Close" onClick={onClose}><Icon name="x" size={16} /></IconBtn>
            </div>
          </div>
          <PlaceInput value={index + 1} max={count} onPlace={onPlace} />
          <Field label={brands ? "Brand name" : "Description"} hint={brands ? undefined : "For Google and screen readers. Saved by itself."}>
            <textarea className="input" rows={2} value={alt} onChange={(e) => setAlt(e.target.value)} onBlur={() => onAlt(alt)} />
          </Field>
          <div className="sheet-actions">
            {isCover !== null && <button type="button" className="btn" disabled={isCover} onClick={onCover}><Icon name="image" size={16} />{isCover ? "This is the cover" : "Use as the cover"}</button>}
            <button type="button" className="btn" disabled={busy} onClick={onReplace}><Icon name="replace" size={16} />Replace</button>
            <GalleryPicker galleries={galleries} disabled={busy} onPick={onMoveOut} />
            <button type="button" className="btn danger" disabled={busy} onClick={onDelete}><Icon name="trash" size={16} />Delete</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}

/** Galleries and brands: a title plus a grid of pictures. Brand logos are cleaned up on upload.
 *  The order is a draft like the texts are: try things, step back, and it goes live on "Save changes". */
export function GalleryEditor(p: SectionEditorProps) {
  const brands = p.section.type === "brands";
  const albums = !brands && p.data.site.work.style === "sideways";
  const noun = brands ? "logo" : "photo";
  const many = (n: number) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const photos = p.section.photos;
  const saved = p.section.content as GalleryContent;
  const isOriginal = saved.layout === "original";

  /* ---- the order being worked on ---- */
  const byId = useMemo(() => new Map(photos.map((x) => [x.id, x])), [photos]);
  const savedIds = useMemo(() => photos.map((x) => x.id), [photos]);
  const [arranged, setArranged] = useState<string[] | null>(null);
  // uploads join at the end and deleted photos drop out, without losing an unsaved order
  const fit = useCallback((ids: string[]) => {
    const has = new Set(ids);
    return [...ids.filter((x) => byId.has(x)), ...savedIds.filter((x) => !has.has(x))];
  }, [byId, savedIds]);
  const ids = useMemo(() => (arranged ? fit(arranged) : savedIds), [arranged, fit, savedIds]);
  const order = useMemo(() => ids.map((x) => byId.get(x)!), [ids, byId]);
  const moved = ids.join() !== savedIds.join();
  const [past, setPast] = useState<string[][]>([]);
  const [future, setFuture] = useState<string[][]>([]);
  const arrange = (next: string[]) => {
    if (next.join() === ids.join()) return;
    setPast([...past, ids]);
    setFuture([]);
    setArranged(next);
  };
  const undo = () => { if (past.length) { setFuture([ids, ...future]); setArranged(past.at(-1)!); setPast(past.slice(0, -1)); } };
  const redo = () => { if (future.length) { setPast([...past, ids]); setArranged(future[0]); setFuture(future.slice(1)); } };

  const { draft, setDraft, bar } = useDraft<GalleryContent>(saved, p.setDirty, async (c) => {
    try {
      if (moved) await api.savePositions("photos", ids);
      await api.updateSection(p.section.id, { content: moved && isOriginal ? { ...c, layout: "auto" } : c });
    } catch (e) { await p.reload(); throw e; }
  }, p.reload, { dirty: moved, reset: () => arrange(savedIds) });

  const [live, setLive] = useState<string[] | null>(null);
  const preview = live ? live.map((x) => byId.get(x)!).filter(Boolean) : order;
  const previewContent: GalleryContent = { ...draft, layout: moved || live ? "auto" : saved.layout };
  const [phone, setPhone] = useState(false);
  const [big, setBig] = useState(() => { try { return localStorage.getItem(SIZE_KEY) === "1"; } catch { return false; } });
  const resize = () => { setBig(!big); try { localStorage.setItem(SIZE_KEY, big ? "0" : "1"); } catch { /* preference only */ } };

  /* ---- picking several ---- */
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const selected = useMemo(() => new Set(ids.filter((x) => picked.has(x))), [ids, picked]);
  const anchor = useRef<string | null>(null);
  const clear = () => setPicked(new Set());
  const toggle = (id: string, range: boolean) => {
    const next = new Set(selected);
    const from = range && anchor.current ? ids.indexOf(anchor.current) : -1;
    if (from >= 0) {
      const to = ids.indexOf(id);
      ids.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((x) => next.add(x));
    } else if (!next.delete(id)) next.add(id);
    anchor.current = id;
    setPicked(next);
  };

  const [open, setOpen] = useState<string | null>(null);
  const openPhoto = open ? byId.get(open) : undefined;
  const grid = useRef<HTMLDivElement>(null);
  const closeDialog = () => {
    const id = open;
    setOpen(null);
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-id="${id}"] .tile-open`)?.focus());
  };
  const tap = (e: MouseEvent, id: string) => {
    if (selected.size || e.shiftKey || e.ctrlKey || e.metaKey) toggle(id, e.shiftKey);
    else setOpen(id);
  };

  const keys = useRef({ undo, redo, clear, busyKeys: false });
  keys.current = { undo, redo, clear, busyKeys: !!open || !!live };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const k = keys.current;
      if (k.busyKeys || (e.target as HTMLElement).matches?.("input, textarea, select")) return;
      const z = e.key.toLowerCase();
      if (e.key === "Escape") k.clear();
      else if ((e.ctrlKey || e.metaKey) && (z === "y" || (z === "z" && e.shiftKey))) { e.preventDefault(); k.redo(); }
      else if ((e.ctrlKey || e.metaKey) && z === "z") { e.preventDefault(); k.undo(); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  /* ---- things that happen right away: files, and moves between galleries ---- */
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (label: string, fn: () => Promise<void>, done?: string) => {
    setBusy(label);
    try { await fn(); if (done) toast.ok(done); }
    catch (e) { toast.error(e); }
    finally { await p.reload(); setBusy(null); }
  };
  /** Any change to the photos ends the PDF layout: the gallery lays itself out from then on. */
  const leaveOriginal = async (s: Section) => {
    const c = s.content as GalleryContent;
    if (c.layout === "original") await api.updateSection(s.id, { content: { ...c, layout: "auto" } });
  };
  const nextPosition = (s: Section) => Math.max(-1, ...s.photos.map((x) => x.position)) + 1;

  const upload = (files: File[]) => run(`Uploading 0 of ${files.length}…`, async () => {
    await api.addPhotos(p.section.id, brands ? await Promise.all(files.map(api.prepareLogo)) : files, nextPosition(p.section), (n) => setBusy(`Uploading ${n} of ${files.length}…`));
    await leaveOriginal(p.section);
  }, `Added ${many(files.length)}.`);

  const remove = (list: Photo[]) => {
    if (!list.length || !confirm(`Delete ${list.length === 1 ? `this ${noun}` : `these ${many(list.length)}`}? This can't be undone.`)) return;
    setOpen(null);
    run("Deleting…", async () => {
      await leaveOriginal(p.section);
      for (const ph of list) await api.deletePhoto(ph);
    }, `Deleted ${many(list.length)}.`);
  };

  const moveOut = (list: Photo[], to: Section) => {
    setOpen(null);
    run("Moving…", async () => {
      await leaveOriginal(p.section);
      await leaveOriginal(to);
      await api.movePhotos(list.map((x) => x.id), to.id, nextPosition(to));
    }, `Moved ${many(list.length)} to ${(to.content as GalleryContent).title}.`);
  };

  const replace = async (ph: Photo) => {
    const f = await pickFile();
    if (f) run("Uploading…", async () => { await api.replacePhoto(ph, brands ? await api.prepareLogo(f) : f); }, brands ? "Logo replaced." : "Photo replaced.");
  };

  const saveAlt = (ph: Photo, alt: string) => {
    if (alt === ph.alt) return;
    api.updatePhoto(ph.id, { alt }).then(p.reload).catch(toast.error);
  };

  const galleries = brands ? [] : p.data.sections.filter((s) => s.type === "gallery" && s.id !== p.section.id);
  const cover = albums ? coverOf(draft, order) : undefined;
  const chosen = order.filter((x) => selected.has(x.id));

  return (
    <Panel wide={!brands} title={saved.title || (brands ? "Brands" : "Gallery")} intro={brands ? "Logos of the brands Max has worked with." : albums ? "Shown as one cover on the page. Tapping it opens all of these photos." : "A collage of photos that deals out like a stack of prints as people scroll."}>
      <Card title="Details">
        <Field label="Title"><Text value={draft.title} onChange={(v) => setDraft({ ...draft, title: v })} /></Field>
      </Card>

      <div className={brands ? "" : "arrange"}>
        <Card title={`${brands ? "Logos" : "Photos"} · ${order.length}`} aside={
          <div className="row-tools">
            <IconBtn label="Undo (Ctrl+Z)" disabled={!past.length} onClick={undo}><Icon name="undo" size={16} /></IconBtn>
            <IconBtn label="Redo (Ctrl+Shift+Z)" disabled={!future.length} onClick={redo}><Icon name="redo" size={16} /></IconBtn>
            <IconBtn label={big ? "Smaller pictures" : "Bigger pictures"} onClick={resize}><Icon name={big ? "zoomOut" : "zoomIn"} size={16} /></IconBtn>
          </div>
        }>
          <p className="muted arrange-help">
            <span className="for-mouse">Drag to reorder. Tick several to move them together (Shift picks a range). Click a {noun} for more.</span>
            <span className="for-touch">Hold a {noun}, then drag it. Tick several to move them together. Tap one for more.</span>
            {brands && " New logos are trimmed and turned white automatically; use one on a plain or transparent background."}
            {!brands && !albums && " The first and last photos become the tall side photos on a computer when both are upright."}
          </p>
          {isOriginal && !albums && (
            <p className="notice">This gallery uses the exact layout from the PDF. Adding, removing or reordering photos switches it to the automatic layout.</p>
          )}
          {selected.size > 0 && (
            <div className="pick-bar" role="toolbar" aria-label={`${many(selected.size)} selected`}>
              <IconBtn label="Clear the selection" onClick={clear}><Icon name="x" size={16} /></IconBtn>
              <strong>{selected.size} selected</strong>
              <button type="button" className="btn small" onClick={() => arrange(placeAt(ids, selected, 0))}>To start</button>
              <button type="button" className="btn small" onClick={() => arrange(placeAt(ids, selected, ids.length))}>To end</button>
              <PlaceInput max={ids.length} onPlace={(n) => arrange(placeAt(ids, selected, n - 1))} />
              <GalleryPicker galleries={galleries} disabled={!!busy} onPick={(s) => moveOut(chosen, s)} />
              <button type="button" className="btn small danger" disabled={!!busy} onClick={() => remove(chosen)}>Delete</button>
            </div>
          )}
          <div ref={grid}>
            <Sortable className={`tiles ${brands ? "logos" : ""} ${big ? "big" : ""} ${selected.size ? "picking" : ""}`}
              ids={ids} selected={selected} onReorder={arrange} onLive={setLive}
              render={(id, i) => {
                const ph = byId.get(id);
                if (!ph) return null;
                const on = selected.has(id);
                return (
                  <div className={`tile ${on ? "on" : ""}`}>
                    <button type="button" className="tile-open" onClick={(e) => tap(e, id)} aria-label={`${noun} ${i + 1}${ph.alt ? `: ${ph.alt}` : ""}`}>
                      <img src={light(ph.url)} alt="" loading="lazy" draggable={false} />
                    </button>
                    <span className="tile-n">{i + 1}</span>
                    {cover?.id === id && <span className="tile-cover">Cover</span>}
                    <button type="button" className="tile-pick" data-nodrag aria-pressed={on} aria-label={`Select ${noun} ${i + 1}`} onClick={(e) => toggle(id, e.shiftKey)}>
                      <span><Icon name="check" size={14} /></span>
                    </button>
                  </div>
                );
              }} />
          </div>
          <DropZone busy={busy} onFiles={upload} />
        </Card>

        {!brands && (
          <aside className="arrange-preview">
            <Card title="On the site" aside={albums && (
              <div className="seg" role="group" aria-label="Preview size">
                <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>Computer</button>
                <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>Phone</button>
              </div>
            )}>
              {albums ? <AlbumPreview photos={preview} columns={phone ? 2 : 3} /> : <CollagePreview content={previewContent} photos={preview} />}
            </Card>
          </aside>
        )}
      </div>

      {albums && order.length > 0 && <CoverCard draft={draft} setDraft={setDraft} photos={order} />}
      {bar}

      {openPhoto && (
        <PhotoDialog key={openPhoto.id} photo={openPhoto} index={ids.indexOf(openPhoto.id)} count={ids.length} brands={brands} busy={!!busy}
          isCover={albums ? cover?.id === openPhoto.id : null} galleries={galleries}
          onClose={closeDialog}
          onStep={(by) => { const next = ids[ids.indexOf(openPhoto.id) + by]; if (next) setOpen(next); }}
          onPlace={(n) => arrange(placeAt(ids, new Set([openPhoto.id]), n - 1))}
          onAlt={(alt) => saveAlt(openPhoto, alt)}
          onCover={() => setDraft({ ...draft, cover: openPhoto.id, coverPos: 50 })}
          onReplace={() => replace(openPhoto)}
          onMoveOut={(s) => moveOut([openPhoto], s)}
          onDelete={() => remove([openPhoto])} />
      )}
    </Panel>
  );
}
