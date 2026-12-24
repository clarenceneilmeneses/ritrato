import type { Box, GalleryContent, Photo } from "./types";

export interface CollageLayout {
  /** height / width of the whole collage */
  ratio: number;
  boxes: Box[];
}

const W = 1440; // design width the percentages are worked out against

/**
 * The collage for a gallery.
 * - "original": the boxes measured from Max's PDF.
 * - "auto": like his deck: when the first and last photos are portrait they
 *   become full-height pillars on the left and right, and the rest fill the
 *   middle in justified rows. Every photo keeps its own shape (no cropping).
 */
export function collageLayout(content: GalleryContent, photos: Photo[]): CollageLayout {
  if (content.layout === "original" && content.ratio && photos.length && photos.every((p) => p.box)) {
    return { ratio: content.ratio, boxes: photos.map((p) => p.box as Box) };
  }
  return autoLayout(photos.map((p) => (p.width && p.height ? p.width / p.height : 1.5)));
}

export function autoLayout(aspects: number[]): CollageLayout {
  const n = aspects.length;
  if (!n) return { ratio: 0.4, boxes: [] };

  const pillars = n >= 5 && aspects[0] < 0.9 && aspects[n - 1] < 0.9;
  const middle = pillars ? aspects.slice(1, -1) : aspects;
  const rows = splitRows(middle, rowCount(middle.length));
  // k = sum over rows of 1 / (sum of aspects in the row): row heights per unit of width
  const k = rows.reduce((s, r) => s + 1 / sum(r.map((i) => middle[i])), 0);

  const a1 = pillars ? aspects[0] : 0;
  const a2 = pillars ? aspects[n - 1] : 0;
  // pillar height H must equal the middle's height: H = (W - H*(a1+a2)) * k
  const H = (W * k) / (1 + k * (a1 + a2));
  const left = H * a1;
  const midW = W - H * (a1 + a2);

  const boxes: Box[] = new Array(n);
  let y = 0;
  for (const r of rows) {
    const rowH = midW / sum(r.map((i) => middle[i]));
    let x = left;
    for (const i of r) {
      const w = rowH * middle[i];
      boxes[pillars ? i + 1 : i] = pct(x, y, w, rowH, H);
      x += w;
    }
    y += rowH;
  }
  if (pillars) {
    boxes[0] = pct(0, 0, left, H, H);
    boxes[n - 1] = pct(W - H * a2, 0, H * a2, H, H);
  }
  return { ratio: +(H / W).toFixed(4), boxes };
}

function rowCount(m: number) {
  if (m <= 3) return 1;
  if (m <= 8) return 2;
  if (m <= 14) return 3;
  return Math.ceil(m / 5);
}

/** Split indexes 0..m-1 into `count` consecutive rows with similar total aspect. */
function splitRows(aspects: number[], count: number): number[][] {
  const m = aspects.length;
  if (!m) return [];
  count = Math.min(count, m);
  const target = sum(aspects) / count;
  const rows: number[][] = [];
  let cur: number[] = [];
  let acc = 0;
  for (let i = 0; i < m; i++) {
    const left = m - i; // photos still to place, including this one
    const rowsLeft = count - rows.length;
    // close the row when adding this photo overshoots more than it helps,
    // but never leave a later row empty
    if (cur.length && rowsLeft > 1 && (acc + aspects[i] / 2 > target || left < rowsLeft)) {
      rows.push(cur);
      cur = [];
      acc = 0;
    }
    cur.push(i);
    acc += aspects[i];
  }
  rows.push(cur);
  return rows;
}

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
const r2 = (v: number) => Math.round(v * 100) / 100;
function pct(x: number, y: number, w: number, h: number, H: number): Box {
  return [r2((x / W) * 100), r2((y / H) * 100), r2((w / W) * 100), r2((h / H) * 100)];
}

/** An album's columns, as photo indexes: each photo goes into the shortest column so far, uncropped. */
export function albumColumns(photos: { width: number; height: number }[], count: number): number[][] {
  const cols = Array.from({ length: count }, () => ({ h: 0, list: [] as number[] }));
  photos.forEach((p, i) => {
    const col = cols.reduce((a, b) => (b.h < a.h - .01 ? b : a));
    col.h += p.width && p.height ? p.height / p.width : 1;
    col.list.push(i);
  });
  return cols.map((c) => c.list);
}

/** Photos in /img/works also come in a light copy (1100 px, "-m"), so a page of them stays quick
 *  and the full one is only fetched for big sharp screens and the viewer. */
export const isWork = (url: string) => /^\/img\/works\/.+\.webp$/.test(url);
export const light = (url: string) => (isWork(url) ? url.replace(/\.webp$/, "-m.webp") : url);
