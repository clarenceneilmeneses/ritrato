import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface Live { id: string; group: string[]; list: string[] }
const NO_SELECTION: ReadonlySet<string> = new Set();
const HOLD = 220; // ms a finger rests on a tile before it lifts; shorter touches scroll the page

/** Put `ids` (in their current order) at `index` among the others. */
export function placeAt(all: string[], ids: ReadonlySet<string>, index: number): string[] {
  const rest = all.filter((x) => !ids.has(x));
  rest.splice(Math.max(0, Math.min(rest.length, index)), 0, ...all.filter((x) => ids.has(x)));
  return rest;
}

/**
 * A grid of same-sized tiles that can be dragged into order. The others make room while you drag, the page
 * scrolls near its edges, and dragging a selected tile takes the whole selection along.
 * Mouse: drag. Finger: hold, then drag. Keyboard: Alt + arrow keys. Escape puts everything back.
 * Anything inside a tile marked data-nodrag doesn't start a drag.
 */
export function Sortable({ ids, selected = NO_SELECTION, onReorder, onLive, render, className = "" }: {
  ids: string[];
  selected?: ReadonlySet<string>;
  onReorder: (ids: string[]) => void;
  /** the order as it would be if dropped now, null when the drag is over */
  onLive?: (ids: string[] | null) => void;
  render: (id: string, index: number) => ReactNode;
  className?: string;
}) {
  const [live, setLiveState] = useState<Live | null>(null);
  const liveRef = useRef<Live | null>(null);
  const props = useRef({ ids, selected, onReorder, onLive });
  props.current = { ids, selected, onReorder, onLive };
  const box = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: string; x: number; y: number; dx: number; dy: number; w: number; h: number; touch: boolean; timer: number } | null>(null);
  const begin = useRef<() => void>(() => {});
  const swallowClick = useRef(false);

  const expand = (l: Live) => l.list.flatMap((x) => (x === l.id ? l.group : [x]));
  const full = live ? expand(live) : ids;
  const shown = live ? live.list : ids;

  useEffect(() => {
    let raf = 0;
    const setLive = (l: Live | null) => {
      liveRef.current = l;
      setLiveState(l);
      props.current.onLive?.(l && expand(l));
    };
    const moveGhost = () => {
      const p = press.current;
      if (p && ghost.current) ghost.current.style.transform = `translate(${p.x - p.dx}px, ${p.y - p.dy}px) scale(1.04)`;
    };
    /** Give the held tile the place of whichever tile the pointer is nearest to. */
    const retarget = () => {
      const p = press.current, l = liveRef.current, el = box.current;
      if (!p || !l || !el) return;
      const r = el.getBoundingClientRect();
      const x = p.x - r.left, y = p.y - r.top;
      if (x < -60 || y < -60 || x > r.width + 60 || y > r.height + 60) return;
      let best = "", dist = Infinity;
      // offsets, not rects: they ignore the slide animation, so tiles don't flicker back and forth
      for (const t of el.querySelectorAll<HTMLElement>(":scope > [data-id]")) {
        const d = Math.hypot(t.offsetLeft + t.offsetWidth / 2 - x, t.offsetTop + t.offsetHeight / 2 - y);
        if (d < dist) { dist = d; best = t.dataset.id!; }
      }
      const to = l.list.indexOf(best);
      if (to < 0 || best === l.id) return;
      const list = l.list.filter((i) => i !== l.id);
      list.splice(to, 0, l.id);
      setLive({ ...l, list });
    };
    const autoScroll = () => {
      const p = press.current;
      if (!p || !liveRef.current) return;
      const pane = box.current?.closest<HTMLElement>(".scroll");
      const inner = pane && getComputedStyle(pane).overflowY === "auto" ? pane : null; // laptop: the card scrolls; phone: the page
      const top = inner ? inner.getBoundingClientRect().top : document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0;
      const bottom = inner ? inner.getBoundingClientRect().bottom : innerHeight - 90;
      const ZONE = 70;
      const area = box.current!.getBoundingClientRect(); // no further than the grid itself
      const by = p.y < top + ZONE ? -(top + ZONE - p.y) : p.y > bottom - ZONE ? p.y - (bottom - ZONE) : 0;
      if (by < 0 ? area.top < top + 10 : by > 0 && area.bottom > bottom - 10) {
        (inner ?? window).scrollBy({ top: Math.max(-12, Math.min(12, by / 4)), behavior: "instant" });
        retarget();
      }
      raf = requestAnimationFrame(autoScroll);
    };
    begin.current = () => {
      const p = press.current;
      if (!p) return;
      const { ids, selected } = props.current;
      const group = selected.has(p.id) ? ids.filter((x) => selected.has(x)) : [p.id];
      setLive({ id: p.id, group, list: ids.filter((x) => x === p.id || !group.includes(x)) });
      document.documentElement.classList.add("is-sorting");
      raf = requestAnimationFrame(autoScroll);
    };
    const end = (save: boolean) => {
      const p = press.current, l = liveRef.current;
      press.current = null;
      if (p) clearTimeout(p.timer);
      if (!l) return;
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove("is-sorting");
      swallowClick.current = true;
      setTimeout(() => { swallowClick.current = false; }, 0);
      const next = expand(l);
      setLive(null);
      if (save && next.join() !== props.current.ids.join()) props.current.onReorder(next);
    };
    const move = (e: PointerEvent) => {
      const p = press.current;
      if (!p) return;
      if (!liveRef.current) {
        const far = Math.hypot(e.clientX - p.x, e.clientY - p.y);
        if (p.touch) { if (far > 8) end(false); return; } // moving before the hold is up = scrolling
        if (far < 5) return;
        begin.current();
      }
      p.x = e.clientX; p.y = e.clientY;
      moveGhost();
      retarget();
    };
    const up = () => end(true);
    const cancel = () => end(false);
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape" && liveRef.current) { e.stopImmediatePropagation(); end(false); } };
    const noScroll = (e: TouchEvent) => { if (liveRef.current) e.preventDefault(); };
    const noMenu = (e: Event) => { if (press.current?.touch) e.preventDefault(); };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", cancel);
    addEventListener("blur", cancel);
    addEventListener("keydown", key, true);
    addEventListener("touchmove", noScroll, { passive: false });
    addEventListener("contextmenu", noMenu);
    return () => {
      end(false);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", cancel);
      removeEventListener("blur", cancel);
      removeEventListener("keydown", key, true);
      removeEventListener("touchmove", noScroll);
      removeEventListener("contextmenu", noMenu);
    };
  }, []);

  // tiles slide from where they were to where they are now
  const spots = useRef(new Map<string, [number, number]>());
  const orderKey = shown.join();
  const lastKey = useRef(orderKey);
  useLayoutEffect(() => {
    const animate = lastKey.current !== orderKey && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    lastKey.current = orderKey;
    const now = new Map<string, [number, number]>();
    for (const t of box.current?.querySelectorAll<HTMLElement>(":scope > [data-id]") ?? []) {
      const id = t.dataset.id!, was = spots.current.get(id);
      now.set(id, [t.offsetLeft, t.offsetTop]);
      if (!animate || !was) continue;
      const dx = was[0] - t.offsetLeft, dy = was[1] - t.offsetTop;
      if (dx || dy) t.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.2, .8, .2, 1)" });
    }
    spots.current = now;
  });

  const down = (e: RPointerEvent<HTMLElement>, id: string) => {
    if (e.button !== 0 || !e.isPrimary || press.current || ids.length < 2 || (e.target as HTMLElement).closest("[data-nodrag]")) return;
    const r = e.currentTarget.getBoundingClientRect();
    const touch = e.pointerType !== "mouse";
    const p = { id, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, touch, timer: 0 };
    press.current = p;
    if (touch) p.timer = window.setTimeout(() => {
      if (press.current !== p) return;
      begin.current();
      navigator.vibrate?.(15);
    }, HOLD);
  };

  const nudge = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (!e.altKey || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const tiles = [...box.current!.querySelectorAll<HTMLElement>(":scope > [data-id]")];
    const cols = tiles.filter((t) => t.offsetTop === tiles[0].offsetTop).length;
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key] ?? 0;
    const group = selected.has(id) ? selected : new Set([id]);
    const first = ids.findIndex((x) => group.has(x));
    const next = placeAt(ids, group, first + by);
    if (next.join() === ids.join()) return;
    onReorder(next);
    const target = e.target as HTMLElement;
    requestAnimationFrame(() => { target.focus({ preventScroll: true }); target.scrollIntoView({ block: "nearest" }); });
  };

  const held = press.current;
  return (
    <>
      <div ref={box} role="list" className={`sortable ${className}`}
        onClickCapture={(e) => { if (swallowClick.current) { e.preventDefault(); e.stopPropagation(); } }}>
        {shown.map((id) => (
          <div key={id} role="listitem" data-id={id} className={`sort-tile ${live?.id === id ? "is-held" : ""}`}
            onPointerDown={(e) => down(e, id)} onKeyDown={(e) => nudge(e, id)} onDragStart={(e) => e.preventDefault()}>
            {render(id, full.indexOf(id))}
          </div>
        ))}
      </div>
      {live && held && createPortal(
        <div ref={ghost} className={`sort-ghost ${className}`} aria-hidden="true"
          style={{ width: held.w, height: held.h, transform: `translate(${held.x - held.dx}px, ${held.y - held.dy}px) scale(1.04)` }}>
          {live.group.length > 1 && <span className="sort-count">{live.group.length}</span>}
          {render(live.id, full.indexOf(live.id))}
        </div>, document.body)}
    </>
  );
}
