import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";
import { albumColumns, collageLayout, light } from "../shared/layout";
import type { GalleryContent, Photo } from "../shared/types";

/* ------------------------------------------------------------- toasts ---- */
type Toast = { id: number; text: string; tone: "ok" | "error" };
let pushToast: (t: Omit<Toast, "id">) => void = () => {};
export const toast = {
  ok: (text: string) => pushToast({ text, tone: "ok" }),
  error: (e: unknown) => pushToast({ text: e instanceof Error ? e.message : String(e), tone: "error" }),
};
export function Toasts() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    pushToast = (t) => {
      const id = Date.now() + Math.random();
      setList((l) => [...l, { ...t, id }]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), t.tone === "error" ? 7000 : 3000);
    };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.text}</div>)}
    </div>
  );
}

/* ------------------------------------------------------------- fields ---- */
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Text({ value, onChange, placeholder, maxLength }: { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  return <input className="input" value={value ?? ""} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />;
}

export function Area({ value, onChange, rows = 4, placeholder }: { value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return <textarea className="input" rows={rows} value={value ?? ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

/** An editable list of short texts (bullets, words…) with add / remove / move. */
export function ListEditor({ items, onChange, addLabel, multiline, placeholder }: {
  items: string[]; onChange: (v: string[]) => void; addLabel: string; multiline?: boolean; placeholder?: string;
}) {
  const set = (i: number, v: string) => onChange(items.map((x, k) => (k === i ? v : x)));
  return (
    <div className="list-editor">
      {items.map((it, i) => (
        <div className="list-row" key={i}>
          {multiline
            ? <textarea className="input" rows={2} value={it} placeholder={placeholder} onChange={(e) => set(i, e.target.value)} />
            : <input className="input" value={it} placeholder={placeholder} onChange={(e) => set(i, e.target.value)} />}
          <div className="row-tools">
            <IconBtn label="Move up" disabled={i === 0} onClick={() => onChange(move(items, i, -1))}><Icon name="up" size={16} /></IconBtn>
            <IconBtn label="Move down" disabled={i === items.length - 1} onClick={() => onChange(move(items, i, 1))}><Icon name="down" size={16} /></IconBtn>
            <IconBtn label="Remove" tone="danger" onClick={() => onChange(items.filter((_, k) => k !== i))}><Icon name="x" size={16} /></IconBtn>
          </div>
        </div>
      ))}
      <button type="button" className="btn ghost" onClick={() => onChange([...items, ""])}>+ {addLabel}</button>
    </div>
  );
}

export function move<T>(arr: T[], i: number, dir: number): T[] {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export function IconBtn({ children, label, onClick, disabled, tone }: {
  children: ReactNode; label: string; onClick: () => void; disabled?: boolean; tone?: "danger";
}) {
  return (
    <button type="button" className={`icon-btn ${tone || ""}`} title={label} aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

/** "Save changes" bar that appears while there is something to save. */
export function SaveBar({ dirty, saving, onSave, onReset }: { dirty: boolean; saving: boolean; onSave: () => void; onReset: () => void }) {
  return (
    <div className={`save-bar ${dirty ? "show" : ""}`}>
      <span>{saving ? "Saving…" : "You have unsaved changes"}</span>
      <button type="button" className="btn ghost" disabled={saving} onClick={onReset}>Undo changes</button>
      <button type="button" className="btn primary" disabled={saving} onClick={onSave}>Save changes</button>
    </div>
  );
}

/* ---------------------------------------------------------- file drop ---- */
export function DropZone({ onFiles, multiple = true, busy, children }: {
  onFiles: (files: File[]) => void; multiple?: boolean; busy?: string | null; children?: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (list: FileList | null) => {
    const files = [...(list || [])].filter((f) => f.type.startsWith("image/"));
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };
  return (
    <div
      className={`drop ${over ? "over" : ""} ${busy ? "busy" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) take(e.dataTransfer.files); }}
      onClick={() => !busy && input.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") input.current?.click(); }}
    >
      <input ref={input} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
      {busy ? <span className="spinner" /> : <span className="drop-icon"><Icon name="upload" size={20} /></span>}
      <span>{busy || children || (multiple ? "Drop photos here, or click to choose" : "Drop a photo here, or click to choose")}</span>
    </div>
  );
}

/** Opens the file picker for a single picture. */
export function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const i = document.createElement("input");
    i.type = "file";
    i.accept = "image/*";
    i.onchange = () => resolve(i.files?.[0] || null);
    i.click();
  });
}

/* ------------------------------------------------- collage preview ---- */
export function CollagePreview({ content, photos }: { content: GalleryContent; photos: Photo[] }) {
  if (!photos.length) return <div className="preview-empty">Add photos to see the collage.</div>;
  const { ratio, boxes } = collageLayout(content, photos);
  return (
    <div className="preview" style={{ aspectRatio: `1 / ${ratio}` }}>
      {photos.map((p, i) => {
        const [x, y, w, h] = boxes[i];
        return (
          <div key={p.id} className="preview-tile" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
            <img src={light(p.url)} alt="" loading="lazy" />
          </div>
        );
      })}
    </div>
  );
}

/** The inside of an album: the same columns the site makes. */
export function AlbumPreview({ photos, columns }: { photos: Photo[]; columns: number }) {
  if (!photos.length) return <div className="preview-empty">Add photos to see the album.</div>;
  return (
    <div className={`preview album ${columns === 2 ? "phone" : ""}`}>
      {albumColumns(photos, columns).map((col, c) => (
        <div key={c}>
          {col.map((i) => (
            <span key={photos[i].id} style={{ aspectRatio: `${photos[i].width || 1} / ${photos[i].height || 1}` }}>
              <img src={light(photos[i].url)} alt="" loading="lazy" /><b>{i + 1}</b>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
