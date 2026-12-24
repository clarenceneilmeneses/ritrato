import { supabase, MEDIA_BUCKET } from "../shared/supabase";
import { mergeSite, sortSections } from "../shared/content";
import type { Content, Photo, Pic, Section, SectionContent, SectionType, SiteContent } from "../shared/types";

export const sb = () => {
  if (!supabase) throw new Error("Supabase is not set up: add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.");
  return supabase;
};

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/* ------------------------------------------------------------ reading ---- */
export async function fetchAll(): Promise<Content> {
  const [site, sections] = await Promise.all([
    sb().from("site").select("content").eq("id", 1).maybeSingle(),
    sb().from("sections").select("*, photos(*)").order("position"),
  ]);
  return {
    site: mergeSite(check(site)?.content),
    sections: sortSections((check(sections) || []) as Section[]),
  };
}

export async function isAdmin(userId: string) {
  const res = await sb().from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  return !!check(res);
}

/* ------------------------------------------------------------- writing ---- */
export async function saveSite(content: SiteContent) {
  check(await sb().from("site").upsert({ id: 1, content }));
}

export async function updateSection(id: string, patch: Partial<Pick<Section, "content" | "visible" | "position">>) {
  check(await sb().from("sections").update(patch).eq("id", id));
}

export async function addSection(type: SectionType, position: number, content: SectionContent): Promise<Section> {
  const row = check(await sb().from("sections").insert({ type, position, content, visible: true }).select().single());
  return { ...(row as Section), photos: [] };
}

export async function deleteSection(section: Section) {
  const paths = section.photos.map((p) => p.storage_path).filter(Boolean) as string[];
  const aboutPath = (section.content as { photo?: Pic | null }).photo?.storage_path;
  if (aboutPath) paths.push(aboutPath);
  check(await sb().from("sections").delete().eq("id", section.id));
  await removeFiles(paths);
}

/** Saves the new order of a list (sections or photos) by writing each row's position. */
export async function savePositions(table: "sections" | "photos", ids: string[]) {
  await Promise.all(ids.map((id, position) => sb().from(table).update({ position }).eq("id", id).then(check)));
}

/* -------------------------------------------------------------- photos ---- */
export async function addPhotos(sectionId: string, files: File[], startAt: number, onEach?: (done: number) => void): Promise<Photo[]> {
  const out: Photo[] = [];
  let i = 0;
  for (const f of files) {
    const up = await uploadImage(f, sectionId);
    const row = check(await sb().from("photos").insert({
      section_id: sectionId, url: up.url, storage_path: up.storage_path, width: up.width, height: up.height,
      alt: "", position: startAt + i, box: null,
    }).select().single());
    out.push(row as Photo);
    onEach?.(++i);
  }
  return out;
}

export async function replacePhoto(photo: Photo, file: File): Promise<Photo> {
  const up = await uploadImage(file, photo.section_id);
  const row = check(await sb().from("photos").update({
    url: up.url, storage_path: up.storage_path, width: up.width, height: up.height,
  }).eq("id", photo.id).select().single());
  if (photo.storage_path) await removeFiles([photo.storage_path]);
  return row as Photo;
}

export async function updatePhoto(id: string, patch: Partial<Pick<Photo, "alt" | "box">>) {
  check(await sb().from("photos").update(patch).eq("id", id));
}

/** Hands photos over to another gallery, after the ones already there. The files stay where they are. */
export async function movePhotos(ids: string[], sectionId: string, startAt: number) {
  await Promise.all(ids.map((id, i) =>
    sb().from("photos").update({ section_id: sectionId, position: startAt + i, box: null }).eq("id", id).then(check)));
}

export async function deletePhoto(photo: Photo) {
  check(await sb().from("photos").delete().eq("id", photo.id));
  if (photo.storage_path) await removeFiles([photo.storage_path]);
}

export async function removeFiles(paths: string[]) {
  if (!paths.length) return;
  const res = await sb().storage.from(MEDIA_BUCKET).remove(paths);
  // Storage reports success even when a policy stops the delete, so count what really went
  const gone = res.data?.length ?? 0;
  if (res.error || gone < paths.length) {
    console.warn("[admin] some files were not removed from storage", paths, res.error?.message);
  }
}

/* ------------------------------------------------------------- uploads ---- */
const MAX_SIDE = 2200;

/**
 * Shrinks a picture in the browser (longest side 2200 px, WebP or JPEG),
 * uploads it to the media bucket and returns its public URL and size.
 */
export async function uploadImage(file: File, folder: string): Promise<Pic & { storage_path: string }> {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not a picture`);
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * scale), height = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  let blob = await toBlob(canvas, "image/webp", 0.86);
  if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", 0.88); // Safari can't make WebP
  if (!blob) throw new Error(`Could not read ${file.name}`);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const storage_path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const res = await sb().storage.from(MEDIA_BUCKET).upload(storage_path, blob, { contentType: blob.type, cacheControl: "31536000" });
  if (res.error) throw new Error(res.error.message);
  const url = sb().storage.from(MEDIA_BUCKET).getPublicUrl(storage_path).data.publicUrl;
  return { url, width, height, storage_path };
}

/**
 * Makes any logo fit the black page: drops a plain background, turns the logo
 * white and trims the empty space around it.
 */
export async function prepareLogo(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not a picture`);
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  const luma = (i: number) => .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];

  // the background to measure against: the corner's shade, or for a see-through file the opposite of the logo's own
  let bg = luma(0);
  if (d[3] < 128) {
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { sum += luma(i); n++; }
    bg = n && sum / n < 128 ? 255 : 0;
  }
  const NOISE = 14; // compression speckle in "plain" backgrounds
  const strength = (i: number) => Math.max(0, Math.abs(luma(i) - bg) - NOISE) * (d[i + 3] / 255);
  let peak = 1;
  for (let i = 0; i < d.length; i += 4) peak = Math.max(peak, strength(i));
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < d.length; i += 4) {
    const a = (strength(i) / peak) * 255;
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = a;
    if (a > 40) {
      const x = (i / 4) % w, y = Math.floor(i / 4 / w);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) throw new Error(`Could not find a logo in ${file.name}`);
  canvas.width = x1 - x0 + 1;
  canvas.height = y1 - y0 + 1;
  ctx.putImageData(img, -x0, -y0);
  const blob = await toBlob(canvas, "image/png", 1);
  if (!blob) throw new Error(`Could not read ${file.name}`);
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".png", { type: "image/png" });
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((r) => c.toBlob(r, type, q));
