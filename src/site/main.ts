/* =========================================================================
   Ritrato ni Max — public site
   Content comes from Supabase (src/shared/content.ts); the motion is GSAP
   (ScrollTrigger, SplitText, Draggable, Inertia) on Lenis smooth scrolling.
   ========================================================================= */
import "./styles.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import Lenis from "lenis";
import { coverOf, loadContent } from "../shared/content";
import { collageLayout } from "../shared/layout";
import type {
  AboutContent, Box, BrandsContent, Content, EquipmentContent, GalleryContent, Pic, Section,
  TestimonialsContent, TextContent,
} from "../shared/types";

gsap.registerPlugin(ScrollTrigger, SplitText, Draggable, InertiaPlugin);

// always start at the top so the intro plays from the hero
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);

// opened from a shared album link: the plain page goes underneath, so Back has somewhere to go
const sharedAlbum = location.hash.startsWith("#album-") ? location.hash : "";
if (sharedAlbum) history.replaceState(null, "", location.pathname + location.search);

/* eslint-disable @typescript-eslint/no-explicit-any */
const $ = (s: string, r: ParentNode = document) => r.querySelector(s) as any;
const $$ = (s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as any[];
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
/** Phones and tablets: same choreography, but no animated blur/filters or SVG masks,
 *  which make iOS repaint the whole frame on every tick. Only transforms and opacity. */
const lite = !finePointer || window.matchMedia("(max-width: 760px)").matches;
// the iOS address bar showing/hiding must not re-measure every trigger mid-scroll
ScrollTrigger.config({ ignoreMobileResize: true });
const AP_ORIGIN = "1187.27 324.07"; // centre of the aperture in the logo's SVG space

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const bold = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

/* ------------------------------------------------------------ state ---- */
interface Chapter {
  key: string;
  slug: string; // its album's address: #album-weddings
  title: string;
  ratio: number;
  cover: { i: number; pos: number };
  fits: boolean; // short enough to pin on one screen
  items: { url: string; w: number; h: number; box: Box; alt: string }[];
}
let CHAPTERS: Chapter[] = [];
let TOTAL_FRAMES = 0;
let sideways = false; // the "Gallery style" picked in the admin: one row of album covers
let CONTACT = { email: "", instagram: "", facebook: "", phone: "" };
const chapterByKey = (k: string) => CHAPTERS.find((c) => c.key === k)!;

/** Photos in /img/works also come in a light copy (1100 px, "-m"), so a page of them stays quick
 *  and the full one is only fetched for big sharp screens and the viewer. */
const isWork = (url: string) => /^\/img\/works\/.+\.webp$/.test(url);
const light = (url: string) => (isWork(url) ? url.replace(/\.webp$/, "-m.webp") : url);
const srcset = (p: { url: string; w: number; h: number }, sizes: string) =>
  isWork(p.url)
    ? ` srcset="${esc(light(p.url))} ${Math.round(p.w * Math.min(1, 1100 / Math.max(p.w, p.h)))}w, ${esc(p.url)} ${p.w}w" sizes="${sizes}"`
    : "";

/** ?preview=equipment shows the section with sample gear, so its look can be judged before Max sends
 *  his real list. Only that link shows it, and his own list wins as soon as there is one. */
const previewGear = new URLSearchParams(location.search).get("preview") === "equipment";
const SAMPLE_GEAR: EquipmentContent = {
  title: "Equipment",
  groups: [
    { name: "Cameras", items: ["Sony A7 IV", "Sony A7 III"] },
    { name: "Lenses", items: ["35mm f/1.4", "85mm f/1.8", "24-70mm f/2.8", "70-200mm f/2.8"] },
    { name: "Lighting", items: ["Godox AD200 Pro", "Godox V1 flash", "Softbox and reflectors"] },
    { name: "Others", items: ["DJI Mini 4 Pro drone", "DJI RS 3 gimbal"] },
  ],
};
function withSampleGear(sections: Section[]): Section[] {
  const own = sections.find((s) => s.type === "equipment");
  if (own && (own.content as EquipmentContent).groups?.some((g) => g.items.some((i) => i.trim()))) return sections;
  if (own) return sections.map((s) => (s === own ? { ...s, content: { ...SAMPLE_GEAR, title: (s.content as EquipmentContent).title } } : s));
  const at = sections.findIndex((s) => s.type === "testimonials");
  const sample: Section = { id: "sample-gear", type: "equipment", position: 0, visible: true, content: SAMPLE_GEAR, photos: [] };
  return at < 0 ? [...sections, sample] : [...sections.slice(0, at), sample, ...sections.slice(at)];
}

/* ============================================================ render == */
function render(content: Content) {
  const { site } = content;
  const sections = previewGear ? withSampleGear(content.sections) : content.sections;
  CONTACT = site.contact;
  // ?works=sideways or ?works=collage previews a style without changing the site
  sideways = (new URLSearchParams(location.search).get("works") ?? site.work.style) === "sideways";

  document.title = site.seo.title;
  $('meta[name="description"]')?.setAttribute("content", site.seo.description);
  $('meta[property="og:title"]')?.setAttribute("content", site.seo.title);
  $('meta[property="og:description"]')?.setAttribute("content", site.seo.description);

  // hero
  const sub = site.hero.subtitle.trim().split(/\s+/);
  $(".hero-sub").innerHTML = sub.map((w) => `<span>${esc(w)}</span>`).join(" ");
  buildHeroPhotos(site.hero.photos);

  // the sections, in the order set in the admin
  let gi = 0;
  const ids = new Set<string>();
  const anchor = (want: string, fallback: string) => {
    const id = ids.has(want) ? fallback : want;
    ids.add(id);
    return id;
  };
  const html = sections.map((s) => {
    switch (s.type) {
      case "about": return renderAbout(s as Section<AboutContent>, anchor("about", "about-" + s.id.slice(0, 6)));
      case "gallery": return renderGallery(s as Section<GalleryContent>, gi++, anchor(gi === 1 ? "work" : "g-" + s.id.slice(0, 6), "g-" + s.id.slice(0, 6)));
      case "testimonials": return renderTestimonials(s as Section<TestimonialsContent>, anchor("kind-words", "kind-" + s.id.slice(0, 6)));
      case "text": return renderText(s as Section<TextContent>, "t-" + s.id.slice(0, 6));
      case "brands": return renderBrands(s as Section<BrandsContent>, anchor("brands", "brands-" + s.id.slice(0, 6)));
      case "equipment": return renderEquipment(s as Section<EquipmentContent>, anchor("equipment", "equipment-" + s.id.slice(0, 6)));
      default: return "";
    }
  });
  // the covers go where the first gallery is
  if (sideways) html[sections.findIndex((s) => s.type === "gallery")] = renderWork(site.work.title);
  $("#sections").innerHTML = html.join("\n");
  TOTAL_FRAMES = CHAPTERS.reduce((n, c) => n + c.items.length, 0);

  // nav: hide links to sections that are not on the page
  $$("[data-nav]").forEach((a) => { if (!$(a.getAttribute("href"))) a.remove(); });

  // CTA + footer
  $('[data-cta="line1"]').textContent = site.cta.line1;
  $('[data-cta="line2"]').textContent = site.cta.line2;
  $(".nav-cta").textContent = site.cta.button;
  $(".foot-tag").textContent = site.footer.tagline;
  buildContact();
  $(".hud-total").textContent = String(TOTAL_FRAMES).padStart(3, "0");
}

function renderAbout(s: Section<AboutContent>, id: string) {
  const c = s.content;
  const photo = c.photo
    ? `<div class="about-photo">
        <div class="about-photo-in"><img src="${esc(c.photo.url)}" alt="${esc(c.title)}" width="${c.photo.width}" height="${c.photo.height}"></div>
        ${c.tag ? `<span class="about-tag">${esc(c.tag)}</span>` : ""}
      </div>`
    : "";
  return `<section class="about${c.photo ? "" : " no-photo"}" id="${id}" data-hud="${esc(c.title.replace(/[?!.]/g, ""))}">
    ${photo}
    <div class="about-copy">
      <h2 class="about-title">${esc(c.title)}</h2>
      <span class="about-line"></span>
      ${c.intro ? `<p class="about-hi">${bold(c.intro)}</p>` : ""}
      ${c.bullets?.length ? `<ul class="about-list">${c.bullets.filter(Boolean).map((b) => `<li>${bold(b)}</li>`).join("")}</ul>` : ""}
    </div>
  </section>`;
}

function slugFor(title: string) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "work";
  let slug = base;
  for (let n = 2; CHAPTERS.some((c) => c.slug === slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** "Graduations & Oathtakings": the first part stays as big as the other covers' names, the rest goes
    on one smaller line under it, clear of the face in the photo. */
function coverName(title: string) {
  const m = title.match(/^(.+?)\s+((?:&|and)\s+.+)$/i);
  return m ? `${esc(m[1])} <small>${esc(m[2])}</small>` : esc(title);
}

/** Albums style: every gallery is one cover in a single row. */
function renderWork(title: string) {
  if (!CHAPTERS.length) return "";
  const covers = CHAPTERS.map((ch) => {
    const it = ch.items[ch.cover.i];
    return `<a class="cover" href="#album-${ch.slug}" aria-label="${esc(ch.title)}: see all">
      <div class="cover-in"><img${srcset(it, it.w > it.h ? "(max-width: 760px) 150vw, 95vh" : "(max-width: 760px) 66vw, 42vh")} style="object-position:${ch.cover.pos}% ${ch.cover.pos}%" src="${esc(light(it.url))}" alt="" width="${it.w}" height="${it.h}" decoding="async" draggable="false">
        <span class="cover-name">${coverName(ch.title)}</span>
        <span class="cover-go" aria-hidden="true">See all${ARROW}</span></div></a>`;
  }).join("");
  return `<section class="chapter strip" id="work" data-hud="${esc(title)}">
    <h2 class="strip-title">${esc(title)}</h2>
    <div class="strip-row">${covers}</div>
    <div class="strip-more" hidden>
      <span class="strip-bar" aria-hidden="true">${CHAPTERS.map(() => "<i></i>").join("")}</span>
      <button class="strip-swipe" type="button" aria-label="Show the next category">Swipe${ARROW}</button>
    </div>
  </section>`;
}

function renderGallery(s: Section<GalleryContent>, index: number, id: string) {
  const c = s.content;
  const photos = s.photos || [];
  if (!photos.length) return "";
  const layout = collageLayout(c, photos);
  const ch: Chapter = {
    key: s.id, slug: slugFor(c.title), title: c.title,
    cover: { i: photos.indexOf(coverOf(c, photos)!), pos: c.coverPos ?? 50 },
    ratio: layout.ratio, fits: layout.ratio <= 0.62,
    items: photos.map((p, i) => ({ url: p.url, w: p.width, h: p.height, box: layout.boxes[i], alt: p.alt || `${c.title} photo ${i + 1}` })),
  };
  CHAPTERS.push(ch);
  if (sideways) return ""; // one row of covers instead, see renderWork
  const tiles = ch.items.map((it, i) => {
    const [x, y, bw, bh] = it.box;
    return `<a class="tile${it.w / it.h > 1.2 ? " is-wide" : ""}" href="${esc(it.url)}" data-ch="${s.id}" data-i="${i}"
      style="left:${x}%;top:${y}%;width:${bw}%;height:${bh}%"
      aria-label="${esc(c.title)} photo ${i + 1} of ${ch.items.length}, open larger">
      <div class="tile-in"><img${srcset(it, `(max-width: 760px) ${it.w / it.h > 1.2 ? 100 : 50}vw, ${Math.ceil(bw)}vw`)} src="${esc(light(it.url))}" alt="${esc(it.alt)}" width="${it.w}" height="${it.h}" loading="lazy" decoding="async"></div></a>`;
  }).join("");
  return `<section class="chapter${ch.fits ? "" : " is-tall"}" id="${id}" data-key="${s.id}" data-hud="${esc(c.title)}">
    <div class="ch-head">
      <h2 class="ch-title"><span class="ch-word">${esc(c.title)}</span></h2>
    </div>
    <div class="collage" style="--ratio:${ch.ratio}">${tiles}</div>
  </section>`;
}

function renderTestimonials(s: Section<TestimonialsContent>, id: string) {
  const c = s.content;
  const items = (c.items || []).filter((t) => t.quote);
  if (!items.length) return "";
  const notes = items.map((t, i) => {
    const n = Math.max(0, Math.min(5, t.stars ?? 5));
    return `<article class="note n${(i % 4) + 1}">
      <div class="stars" aria-label="${n} out of 5 stars">${"<i>★</i>".repeat(n)}</div>
      <p>${esc(t.quote)}</p>
      <cite>– ${esc(t.name)}</cite>
    </article>`;
  }).join("");
  return `<section class="kind" id="${id}" data-hud="${esc(c.title)}">
    <div class="kind-head">
      <h2 class="kind-title">${esc(c.title)}</h2>
      ${c.hint ? `<p class="kind-hint">${esc(c.hint)}</p>` : ""}
    </div>
    <div class="kind-board">${notes}</div>
  </section>`;
}

function renderBrands(s: Section<BrandsContent>, id: string) {
  if (!s.photos?.length) return "";
  const logos = s.photos.map((p) => {
    // a wide wordmark and a square badge should weigh the same, so width follows the root of the shape
    const w = Math.min(88, 36 * Math.sqrt(p.width && p.height ? p.width / p.height : 1));
    return `<li><img src="${esc(p.url)}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" style="width:${w.toFixed(1)}%" decoding="async"></li>`;
  }).join("");
  return `<section class="brands" id="${id}" data-hud="${esc(s.content.title)}">
    ${s.content.title ? `<h2 class="brands-title">${esc(s.content.title)}</h2>` : ""}
    <ul class="brands-grid">${logos}</ul>
  </section>`;
}

function renderEquipment(s: Section<EquipmentContent>, id: string) {
  const groups = (s.content.groups || [])
    .map((g) => ({ name: g.name.trim(), items: g.items.map((i) => i.trim()).filter(Boolean) }))
    .filter((g) => g.items.length);
  if (!groups.length) return "";
  return `<section class="gear" id="${id}" data-hud="${esc(s.content.title)}">
    ${s.content.title ? `<h2 class="gear-title">${esc(s.content.title)}</h2>` : ""}
    ${groups.map((g) => `<div class="gear-group${g.name ? "" : " no-name"}">
      ${g.name ? `<h3>${esc(g.name)}</h3>` : ""}
      <ul>${g.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
    </div>`).join("")}
  </section>`;
}

function renderText(s: Section<TextContent>, id: string) {
  const c = s.content;
  const paras = (c.body || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return `<section class="textblock" id="${id}" data-hud="${esc(c.heading)}">
    ${c.heading ? `<h2 class="tb-title">${esc(c.heading)}</h2>` : ""}
    <div class="tb-body">${paras.map((p) => `<p>${bold(p).replace(/\n/g, "<br>")}</p>`).join("")}</div>
  </section>`;
}

/* where the hero prints float: [left vw, top vh, width vw, depth] */
const HERO_SLOTS: [number, number, number, number][] = [
  [5, 12, 12.5, .9], [80, 9, 13, 1.2], [69, 64, 17, 1], [9, 58, 11, 1.3], [89, 44, 9, .7],
  [29, 5, 13, .6], [21, 76, 13, .8], [56, 3, 12, .7], [-1.5, 35, 8.5, .5], [62, 82, 8.5, 1.1],
];
function buildHeroPhotos(photos: Pic[]) {
  const wrap = $(".hero-photos");
  const k = innerWidth < 761 ? 2.1 : 1; // bigger prints on phones
  wrap.innerHTML = "";
  photos.slice(0, HERO_SLOTS.length).forEach((p, i) => {
    const [x, y, w, depth] = HERO_SLOTS[i];
    const ar = p.width && p.height ? p.height / p.width : 1.3;
    const el = document.createElement("div");
    el.className = "hp";
    el.dataset.depth = String(depth);
    el.style.cssText = `left:${x}vw;top:${y}vh;width:${w * k}vw;height:${w * k * ar}vw`;
    el.innerHTML = `<div class="hp-in"><img src="${esc(light(p.url))}" alt=""></div>`;
    wrap.appendChild(el);
  });
}

function wrapHeroLetters() {
  // wrap each logo letter so it can move without fighting its own glyph matrix
  $$(".hero-logo use").forEach((u) => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", "lt");
    u.replaceWith(g);
    g.appendChild(u);
  });
}

const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const ICONS = {
  email: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11Z"/><path d="m3.5 6 8.5 7 8.5-7"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/>',
  facebook: '<path d="M14 21v-7.5h2.6l.4-3H14V8.6c0-.9.3-1.5 1.6-1.5H17V4.4A19 19 0 0 0 14.8 4.3C12.6 4.3 11 5.6 11 8.1v2.4H8.5v3H11V21"/>',
  phone: '<path d="M5 4h3.5l1.5 4-2 1.3a11 11 0 0 0 6.7 6.7L16 14l4 1.5V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 0 1 5 4Z"/>',
};
const icon = (k: keyof typeof ICONS) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;

function buildContact() {
  const items: [keyof typeof ICONS, string, string][] = [];
  if (CONTACT.email) items.push(["email", `mailto:${CONTACT.email}`, CONTACT.email]);
  if (CONTACT.instagram) items.push(["instagram", normUrl(CONTACT.instagram, "instagram.com"), "Instagram"]);
  if (CONTACT.facebook) items.push(["facebook", normUrl(CONTACT.facebook, "facebook.com"), "Facebook"]);
  if (CONTACT.phone) items.push(["phone", `tel:${CONTACT.phone.replace(/[^\d+]/g, "")}`, CONTACT.phone]);
  $(".contact-links").innerHTML = items.map(([k, href, label]) => {
    const ext = href.startsWith("http") ? ' target="_blank" rel="noopener"' : "";
    return `<li><a href="${esc(href)}"${ext}>${icon(k)}<span>${esc(label)}</span></a></li>`;
  }).join("");
  // the top-bar button goes straight to the first way to reach him
  if (items.length) {
    const nav = $(".nav-cta");
    nav.href = items[0][1];
    if (items[0][1].startsWith("http")) { nav.target = "_blank"; nav.rel = "noopener"; }
  }
  $(".year").textContent = new Date().getFullYear();
}
/** "@ritratonimax" or "instagram.com/x" → a full link */
function normUrl(v: string, host: string) {
  v = v.trim();
  if (/^https?:\/\//i.test(v)) return v;
  if (v.includes(".")) return "https://" + v.replace(/^\/+/, "");
  return `https://${host}/${v.replace(/^@/, "")}`;
}

/* ======================================================== smooth scroll == */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
function scrollToTarget(target: string | number) {
  // a held section is stuck to the screen while it plays, so aim at the box around it
  const el = typeof target === "string" ? ($(target) as HTMLElement | null) : null;
  // the one behind the shutter only shows once the shutter has opened
  if (el && lens && $("#sections").firstElementChild?.contains(el)) target = lens.end;
  else if (el) target = (el.closest(".hold") ?? el).getBoundingClientRect().top + window.scrollY;
  if (lenis) lenis.scrollTo(target as any, { duration: 1.6, easing: (t: number) => 1 - Math.pow(1 - t, 4) });
  else if (typeof target === "number") window.scrollTo({ top: target });
}
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute("href")!;
  e.preventDefault();
  if (id.startsWith("#album-")) {
    // going from one album to the next keeps a single step back to the page
    history[album ? "replaceState" : "pushState"](null, "", id);
    syncAlbum(a as HTMLElement);
    return;
  }
  // the scroll hint plays the whole shutter, not just up to the point where it closes
  scrollToTarget(id === "#top" ? 0 : id === "#sections" && lens ? lens.end : id);
});

/* ===================================== hero vs. rest of the page == */
/** Keeps a section still on the screen for a stretch of scrolling. The browser does the holding
 *  (position: sticky), so it can't jump: pinning from script always runs a frame behind a phone's scroll. */
function hold(sec: HTMLElement, room: () => number) {
  const wrap = document.createElement("div"), gap = document.createElement("div");
  wrap.className = "hold";
  sec.replaceWith(wrap);
  wrap.append(sec, gap);
  const size = () => { gap.style.height = Math.round(room()) + "px"; };
  size();
  ScrollTrigger.addEventListener("refreshInit", size);
  return { wrap, undo: () => { ScrollTrigger.removeEventListener("refreshInit", size); wrap.replaceWith(sec); } };
}
/** One screen, measured from the hero: unlike innerHeight it stays put when a phone's address bar hides. */
const screenH = () => ($(".hero") as HTMLElement).offsetHeight;

/** The camera frame belongs to the hero; the nav only arrives once you've scrolled past it. */
function heroChrome() {
  ScrollTrigger.create({
    start: 0, end: () => screenH() * (reduced ? .45 : (LENS_IN + LENS_OUT) * .92),
    onLeave: () => document.body.classList.add("past-hero"),
    onEnterBack: () => document.body.classList.remove("past-hero"),
  });
}

/* ============================================================ preload == */
function preloadImages(srcs: string[]) {
  return Promise.all(srcs.map((s) => new Promise<void>((res) => {
    const im = new Image();
    im.onload = im.onerror = () => res();
    im.src = s;
  })));
}

/* spin the loader aperture while we wait */
const loaderSpin = gsap.to(".loader-ap .ap-spin", { rotation: 360, transformOrigin: "50% 50%", duration: 2.4, repeat: -1, ease: "none" });
gsap.fromTo(".loader-ap", { scale: .7 }, { scale: 1, duration: .9, ease: "elastic.out(1, .5)" });

/* hexagon "iris" that opens in the loader mask */
const iris = { r: 0, a: 0 };
function drawIris() {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const ang = ((i * 60 + iris.a) * Math.PI) / 180;
    pts.push(`${(50 + iris.r * Math.cos(ang)).toFixed(2)},${(50 + iris.r * Math.sin(ang)).toFixed(2)}`);
  }
  $(".iris-hole").setAttribute("points", pts.join(" "));
}

async function boot() {
  const minTime = new Promise((r) => setTimeout(r, reduced ? 0 : 1500));
  const { content } = await loadContent();
  render(content);
  wrapHeroLetters();
  const first = [...content.site.hero.photos.slice(0, HERO_SLOTS.length).map((p) => light(p.url))];
  const about = content.sections.find((s) => s.type === "about")?.content as AboutContent | undefined;
  if (about?.photo) first.push(about.photo.url);
  await Promise.all([preloadImages(first), minTime, document.fonts ? document.fonts.ready : null]);

  loaderSpin.kill();
  if (reduced) {
    $(".loader").remove();
    document.body.classList.remove("is-loading");
    gsap.set(".hud", { opacity: 1 });
    initScroll();
    return;
  }
  intro();
}
boot();

/* ============================================================== intro == */
function intro() {
  const letters = $$(".hero-logo .lg-word .lt");
  const nimax = $$(".hero-logo .lg-nimax .lt");
  const ap = $(".hero-logo .lg-ap");
  const photos = $$(".hp-in");

  if (lite) gsap.set(".hero-center", { opacity: 0, scale: 1.12 });
  else gsap.set(".hero-center", { filter: "blur(18px)" });
  gsap.set(letters, { y: 140, opacity: 0 });
  gsap.set(nimax, { opacity: 0, x: -20 });
  gsap.set(ap, { scale: 0, rotation: -240, svgOrigin: AP_ORIGIN });
  // letter-spacing re-measures the text on every frame, so phones stretch it instead
  gsap.set(".hero-sub", lite ? { scaleX: 1.25, opacity: 0 } : { letterSpacing: ".9em", opacity: 0 });
  gsap.set(photos, { scale: .3, opacity: 0, rotation: () => gsap.utils.random(-14, 14) });
  gsap.set(".scroll-hint", { opacity: 0 });

  const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
  tl.to(".loader-ap .ap-spin", { rotation: "+=180", duration: .7, ease: "power3.in" })
    .to(".loader-ap", { scale: 0, duration: .55, ease: "back.in(2)" }, "-=.45")
    // the shutter fires
    .to(".flash", { opacity: .85, duration: .06, ease: "none" })
    .to(".flash", { opacity: 0, duration: .9, ease: "power2.out" })
    .add(lite
      // a plain fade: the loader is a full-screen layer, so this costs the GPU nothing
      ? gsap.to(".loader-mask", { opacity: 0, duration: 1, ease: "power2.inOut" })
      : gsap.to(iris, { r: 85, a: 120, duration: 1.4, ease: "expo.inOut", onUpdate: drawIris }), "<-.05")
    .add(() => document.body.classList.remove("is-loading"), "<.3")
    // the lens racks into focus
    .to(".hero-center", lite ? { opacity: 1, scale: 1, duration: 1.6, ease: "power3.out" } : { filter: "blur(0px)", duration: 1.8, ease: "power3.out" }, "<.35")
    .to(letters, { y: 0, opacity: 1, duration: 1.3, stagger: .07 }, "<")
    .to(ap, { scale: 1, rotation: 0, duration: 1.6, ease: "elastic.out(1, .55)" }, "<.35")
    .to(nimax, { opacity: 1, x: 0, duration: .8, stagger: .05 }, "<.3")
    .to(".hero-sub", { ...(lite ? { scaleX: 1 } : { letterSpacing: ".14em" }), opacity: 1, duration: 1.6 }, "<-.2")
    .to(photos, { scale: 1, opacity: 1, rotation: () => gsap.utils.random(-5, 5), duration: 1.6, stagger: { each: .06, from: "random" } }, "<-.6")
    .to(".hud", { opacity: 1, duration: 1 }, "<.4")
    .to(".scroll-hint", { opacity: 1, duration: 1 }, "<.3")
    .add(() => {
      $(".loader").remove();
      gsap.set(".hero-center", { clearProps: "filter,opacity,scale" });
      if (lenis) lenis.start();
      initScroll();
      // scrolling already? finish the last bit of the intro, so the two never pull at the same photos
      window.addEventListener("scroll", () => tl.progress(1), { once: true, passive: true });
    }, "-=.6");
}

/* ===================================================== scroll effects == */
function initScroll() {
  $$(".strip").forEach(swipeHint);
  heroMouse();
  heroChrome();
  const mm = gsap.matchMedia();
  mm.add({
    desktop: "(min-width: 761px)",
    mobile: "(max-width: 760px)",
    motion: "(prefers-reduced-motion: no-preference)",
  }, (ctx) => {
    const { desktop, motion } = ctx.conditions as Record<string, boolean>;
    const undo: (() => void)[] = [];
    if (motion) {
      undo.push(heroTunnel());
      const stop = heroLens();
      if (stop) undo.push(stop);
      $$(".about").forEach(aboutIn);
      if (sideways) $$(".strip").forEach((s) => undo.push(workStrip(s)));
      else CHAPTERS.forEach((ch) => (desktop && ch.fits ? chapterPinned(ch) : chapterReveal(ch)));
      $$(".kind").forEach((k) => kindIn(k, desktop));
      $$(".brands").forEach(brandsIn);
      $$(".gear").forEach(gearIn);
      $$(".textblock").forEach(textIn);
      bookIn();
      // the nav aperture turns as you scroll
      if (!lite) ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => gsap.set(".nav-logo .lg-ap", { rotation: s.scroll() * .25, svgOrigin: AP_ORIGIN }) });
    }
    return () => undo.forEach((fn) => fn());
  });
  ScrollTrigger.refresh();
  // unpack the covers now, not at the moment they slide into view
  $$(".cover img").forEach((im: HTMLImageElement) => im.decode().catch(() => {}));
  if (new URLSearchParams(location.search).has("works") && $("#work")) scrollToTarget("#work"); // preview links go straight to the galleries
  if (previewGear && $("#equipment")) scrollToTarget("#equipment");
  // a shared album link: the album opens over the page, and closing it leaves you at the covers
  if (sideways && sharedAlbum && CHAPTERS.some((c) => "#album-" + c.slug === sharedAlbum)) {
    const y = ($("#work").closest(".hold") ?? $("#work")).getBoundingClientRect().top + window.scrollY;
    if (lenis) lenis.scrollTo(y, { immediate: true });
    else window.scrollTo(0, y);
    history.pushState(null, "", sharedAlbum);
    syncAlbum();
  }
}

function heroMouse() {
  if (!finePointer || reduced) return;
  const hps = $$(".hp").map((el) => ({
    d: +el.dataset.depth,
    x: gsap.quickTo(el, "x", { duration: 1.2, ease: "power3" }),
    y: gsap.quickTo(el, "y", { duration: 1.2, ease: "power3" }),
  }));
  const center = $(".hero-center");
  const cx = gsap.quickTo(center, "x", { duration: 1.4, ease: "power3" });
  const cy = gsap.quickTo(center, "y", { duration: 1.4, ease: "power3" });
  window.addEventListener("pointermove", (e) => {
    const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5;
    hps.forEach((h) => { h.x(-nx * 60 * h.d); h.y(-ny * 40 * h.d); });
    cx(nx * 14); cy(ny * 10);
  });
}

/** The logo and the lens cut out of it must settle together, or the lens lands on a logo still moving. */
const HERO_SCRUB = lite ? .25 : .45;

/* scrolling the hero flies the camera through the photos */
function heroTunnel() {
  // the hero stays put until the shutter in front of it has opened again
  const held = hold($(".hero"), () => screenH() * (LENS_IN + LENS_OUT));
  held.wrap.classList.add("hero-hold");
  const tl = gsap.timeline({
    defaults: { duration: 1 }, // fill the whole hold: GSAP's own default is half of it, which left a black gap
    scrollTrigger: { start: 0, end: () => screenH() * LENS_IN, scrub: HERO_SCRUB },
  });
  tl.to(".hero-logo", { scale: .55, opacity: 0, ease: "power2.in", duration: .8 }, 0)
    .to(".hero-sub", { scaleX: 1.6, opacity: 0, ease: "power2.in", duration: .7 }, 0)
    .to(".scroll-hint", { opacity: 0, duration: .2 }, 0);
  $$(".hp").forEach((el) => {
    const r = el.getBoundingClientRect();
    const dx = r.left + r.width / 2 - innerWidth / 2;
    const dy = r.top + r.height / 2 - innerHeight / 2;
    const d = +el.dataset.depth;
    tl.fromTo($(".hp-in", el), { x: 0, y: 0, scale: 1 }, { x: dx * (.5 + d * .6), y: dy * (.5 + d * .6), scale: 1.7 + d * .9, ease: "power2.in", immediateRender: false }, 0)
      .fromTo($(".hp-in", el), { opacity: 1 }, { opacity: 0, ease: "power1.in", duration: .4, immediateRender: false }, .6);
  });
  return held.undo;
}

/* The aperture in his logo zooms up, its six white blades
   close over the screen like a shutter, then open on the first section, centred
   on Max's face. Drawn on one screen-sized canvas: scaling the logo itself that
   far would need a layer dozens of screens wide, which phones can't hold. */
/** The logo's own aperture, as fractions of its radius: the hexagon in the middle and the gap between
 *  blades. The drawn lens starts from exactly these, so nobody sees it take over from the logo. */
const AP_HOLE = .411, AP_GAP = .121;
const LENS_IN = .8, LENS_OUT = .8; // screens of scrolling: closing, opening
const BLADE_PHOTOS = false; // true: the white blades develop into his photos as they grow
let lens: ScrollTrigger | null = null;

function heroLens() {
  const first = $("#sections").firstElementChild as HTMLElement | null;
  if (!first) return;
  const root = document.body, cv = $(".lens") as HTMLCanvasElement, g = cv.getContext("2d")!;
  const ap = $(".hero-logo .lg-ap"), face = $(".about-photo", first);
  // upright photos fill a blade best, so they go first
  const wide = (im: HTMLImageElement) => +(im.naturalWidth > im.naturalHeight);
  const photos = ($$(".hp img") as HTMLImageElement[]).sort((a, b) => wide(a) - wide(b)).slice(0, 6);
  root.classList.add("has-lens", "lens-shut");

  // hold the first section still while the shutter opens (galleries already hold themselves)
  const held = !first.matches(".chapter") || (lite && first.matches(".strip")) ? hold(first, () => screenH() * LENS_OUT) : null;

  let W = 0, H = 0, to = { x: 0, y: 0, r: 0 };
  const measure = () => {
    // 2 is as sharp as moving shapes need; at 3 a phone redraws over twice the pixels on every frame
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = cv.offsetHeight; // the full height, also when the address bar hides
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    // the exact size it is drawn for: a CSS width of 100% stops at the scrollbar and would squeeze it sideways
    cv.style.width = W + "px";
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    to = { x: W / 2, y: H / 2, r: 0 };
    if (face) {
      const a = first.getBoundingClientRect(), f = face.getBoundingClientRect();
      to.x = f.left + f.width / 2;
      to.y = Math.min(screenH() * .6, f.top - a.top + f.height * .3);
    }
    to.r = Math.hypot(Math.max(to.x, W - to.x), Math.max(to.y, H - to.y)) * 1.03; // reaches the farthest corner
  };
  // Where the logo's own "o" is right now. Read live, never remembered: the logo grows back to full
  // size and leans towards the mouse as you return, and the lens has to land on it wherever it is.
  const spot = () => {
    const b = ap.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: Math.min(b.width, b.height) / 2 };
  };

  const between = (p: number, a: number, b: number) => gsap.utils.clamp(0, 1, (p - a) / (b - a));
  const zoomEase = gsap.parseEase("power1.inOut"), openEase = gsap.parseEase("power1.in");
  const SHUT = LENS_IN / (LENS_IN + LENS_OUT);

  const draw = (p: number) => {
    root.classList.toggle("lens-shut", p < SHUT - .02);
    cv.style.visibility = p <= 0 || p >= .995 ? "hidden" : "visible"; // no full-screen layer over the rest of the page
    gsap.set(ap, { opacity: p > 0 ? 0 : 1 });
    g.clearRect(0, 0, W, H);
    if (p <= 0 || p >= .995) return;

    const z = zoomEase(between(p, 0, SHUT - .05));
    const from = spot();
    const R = from.r * Math.pow(to.r / from.r, z);
    const x = from.x + (to.x - from.x) * z, y = from.y + (to.y - from.y) * z;
    // the opening: as in the logo, closing down, then past the corners of the screen
    const hole = p < SHUT
      ? R * AP_HOLE * (1 - between(p, SHUT * .35, SHUT - .05))
      : to.r * 1.2 * openEase(between(p, SHUT, .99));
    const turn = p * 3.4;
    const dev = BLADE_PHOTOS ? between(p, .05, SHUT * .6) : 0; // white blades develop into photos
    const gap = R * AP_GAP * (1 - z) + 8 * z; // slims down as it grows, to a fine line at full screen
    const STEP = Math.PI / 3, far = R * 3;

    if (!BLADE_PHOTOS) {
      // plain blades: a white disc with the opening cut out, and one line along the edge of each blade
      const corner = (i: number) => [x + hole * Math.cos(turn + i * STEP), y + hole * Math.sin(turn + i * STEP)];
      g.save();
      g.fillStyle = "#fff";
      g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2);
      for (let i = 0; i < 6; i++) { const [hx, hy] = corner(i); if (i) g.lineTo(hx, hy); else g.moveTo(hx, hy); }
      g.closePath();
      g.fill("evenodd");
      g.globalCompositeOperation = "destination-out";
      g.lineWidth = gap;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const [hx, hy] = corner(i), dir = turn + (i + 2) * STEP;
        g.moveTo(hx, hy); g.lineTo(hx + far * Math.cos(dir), hy + far * Math.sin(dir));
      }
      g.stroke();
      g.restore();
    }
    g.save();
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.clip();
    if (BLADE_PHOTOS) for (let i = 0; i < 6; i++) {
      // each blade runs from one corner of the hexagon to the next, both edges carried on to the rim
      const a = turn + i * STEP, b = a + STEP;
      const ax = x + hole * Math.cos(a), ay = y + hole * Math.sin(a);
      const bx = x + hole * Math.cos(b), by = y + hole * Math.sin(b);
      const da = a + STEP, db = b + STEP, mid = a + STEP * 1.5;
      g.save();
      g.beginPath();
      g.moveTo(ax, ay); g.lineTo(bx, by);
      g.lineTo(bx + far * Math.cos(db), by + far * Math.sin(db));
      g.lineTo(x + far * 2 * Math.cos(mid), y + far * 2 * Math.sin(mid));
      g.lineTo(ax + far * Math.cos(da), ay + far * Math.sin(da));
      g.closePath();
      g.save();
      g.clip();
      g.fillStyle = "#fff";
      g.fillRect(x - R, y - R, R * 2, R * 2);
      const im = photos.length ? photos[i % photos.length] : null;
      if (dev > 0 && im?.naturalWidth) {
        const side = R * 1.4, k = side / Math.min(im.naturalWidth, im.naturalHeight);
        const w = im.naturalWidth * k, h = im.naturalHeight * k;
        const cx = ax + R * .5 * Math.cos(mid), cy = ay + R * .5 * Math.sin(mid);
        g.globalAlpha = dev;
        g.drawImage(im, cx - w / 2, cy - side / 2 - (h - side) * .2, w, h);
        g.globalAlpha = dev * .22;
        g.fillStyle = "#060606";
        g.fillRect(x - R, y - R, R * 2, R * 2);
      }
      g.restore();
      // cut the gaps out; they are backed with black below
      g.globalCompositeOperation = "destination-out";
      g.lineWidth = gap;
      g.stroke();
      g.restore();
    }
    // solid black behind the blades, so nothing shows through the gaps. It fades in with the first
    // bit of scrolling (the logo itself has no backing), and once shut only the opening is left clear.
    g.globalCompositeOperation = "destination-over";
    g.globalAlpha = between(p, 0, .05);
    g.fillStyle = "#060606";
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    if (p >= SHUT) {
      for (let i = 0; i < 6; i++) {
        const a = turn + i * STEP, hx = x + hole * Math.cos(a), hy = y + hole * Math.sin(a);
        if (i) g.lineTo(hx, hy); else g.moveTo(hx, hy);
      }
      g.closePath();
    }
    g.fill("evenodd");
    g.restore();
  };

  measure();
  const at = { p: 0 };
  const tw = gsap.to(at, {
    p: 1, ease: "none", onUpdate: () => draw(at.p),
    scrollTrigger: {
      // plain numbers: measured from the hero, it would wait for the hero's own pin to end
      start: 0, end: () => screenH() * (LENS_IN + LENS_OUT), scrub: HERO_SCRUB,
      onRefresh: () => { measure(); draw(at.p); },
    },
  });
  lens = tw.scrollTrigger!;
  let seen = "";
  const follow = () => {
    if (at.p <= 0 || at.p >= SHUT) return;
    const o = spot(), now = `${o.x.toFixed(2)} ${o.y.toFixed(2)} ${o.r.toFixed(2)}`;
    if (now !== seen) { seen = now; draw(at.p); }
  };
  if (!lite) gsap.ticker.add(follow); // only a mouse moves the logo without scrolling
  return () => { gsap.ticker.remove(follow); held?.undo(); };
}

function aboutIn(sec: HTMLElement) {
  // the first one is uncovered by the shutter: its photo is already there and the text follows
  const behind = !!lens && !!$("#sections").firstElementChild?.contains(sec);
  const title = new SplitText($(".about-title", sec), { type: "words,chars", mask: "chars" });
  const tl = gsap.timeline({
    scrollTrigger: behind
      ? { start: () => screenH() * (LENS_IN + LENS_OUT * .5) }
      : { trigger: sec, start: "top 85%" },
  });
  const photo = $(".about-photo-in", sec);
  if (photo && !behind) {
    tl.from(photo, { clipPath: "inset(100% 0% 0% 0%)", duration: 1.3, ease: "expo.out" })
      .from($("img", photo), { scale: 1.35, duration: 1.8, ease: "expo.out" }, "<");
  }
  tl.from(title.chars, { yPercent: 110, rotation: 8, duration: 1, stagger: .035, ease: "expo.out" }, photo && !behind ? "<.15" : 0)
    .from($(".about-line", sec), { scaleX: 0, duration: 1.2, ease: "expo.inOut" }, "<.3")
    .from($$(".about-hi, .about-list li", sec), { y: 30, opacity: 0, duration: .9, stagger: .09, ease: "power3.out" }, "<.4");
  const tag = $(".about-tag", sec);
  if (tag) tl.from(tag, { scale: 0, rotation: -30, duration: .9, ease: "back.out(2)" }, "<.2");
  // on a phone the page scrolls ahead of the script, so a drifting photo would shiver
  if (photo && !lite) gsap.to($("img", photo), { yPercent: -10, ease: "none", scrollTrigger: { trigger: sec.closest(".hold") ?? sec, start: "top bottom", end: "bottom top", scrub: true } });
}

/* ----------------------------------------------- chapters, pinned ---- */
function chapterPinned(ch: Chapter) {
  const sec = $(`[data-key="${ch.key}"]`);
  const collage = $(".collage", sec);
  const tiles = $$(".tile", sec);
  const imgs = tiles.map((t) => $("img", t));
  const W = () => collage.offsetWidth, H = () => collage.offsetHeight;
  const centre = (i: number) => {
    const [x, y, w, h] = ch.items[i].box;
    return { x: (x + w / 2) / 100, y: (y + h / 2) / 100 };
  };
  const rnd = gsap.utils.random;

  titleIn(sec);

  const tl = gsap.timeline({
    defaults: { ease: "power3.out" },
    scrollTrigger: {
      trigger: sec, start: "top top", end: "+=140%", pin: true, scrub: 1, invalidateOnRefresh: true,
    },
  });

  // a stack of prints deals out, developing from black and white (the same for every gallery)
  tiles.forEach((t, i) => {
    tl.fromTo(t,
      { x: () => (.5 - centre(i).x) * W(), y: () => (.5 - centre(i).y) * H(), rotation: () => rnd(-24, 24), scale: .55, zIndex: 10 + tiles.length - i },
      { x: 0, y: 0, rotation: 0, scale: 1, duration: 1 }, i * .1);
    tl.fromTo(imgs[i], { filter: "grayscale(1) brightness(.35) contrast(1.3)" }, { filter: "grayscale(0) brightness(1) contrast(1)", duration: .9, ease: "none" }, i * .1 + .3);
  });
  tl.to({}, { duration: .35 }); // hold the finished collage for a moment
}

/** Phones: which category is on screen, and that there are more to swipe to. */
function swipeHint(sec: HTMLElement) {
  const row = $(".strip-row", sec) as HTMLElement, more = $(".strip-more", sec) as HTMLElement;
  const bars = $$(".strip-bar i", sec), swipe = $(".strip-swipe", sec) as HTMLElement;
  const update = () => {
    const room = row.scrollWidth - row.clientWidth;
    more.hidden = room <= 4;
    const p = room > 4 ? row.scrollLeft / room : 0;
    bars.forEach((b, i) => b.classList.toggle("on", i === Math.round(p * (bars.length - 1))));
    more.classList.toggle("at-end", p > .97);
  };
  row.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  swipe.addEventListener("click", () => {
    const [a, b] = $$(".cover", sec) as HTMLElement[];
    row.scrollBy({ left: b.offsetLeft - a.offsetLeft, behavior: reduced ? "auto" : "smooth" });
  });
  update();
}

/* ------------- albums style: one row of covers ---- */
function workStrip(sec: HTMLElement): () => void {
  const row = $(".strip-row", sec);
  const title = new SplitText($(".strip-title", sec), { type: "words,chars", mask: "chars" });
  gsap.timeline({ scrollTrigger: { trigger: sec, start: "top 75%" } })
    .from(title.chars, { yPercent: 115, duration: 1.1, stagger: .03, ease: "expo.out" })
    .from($$(".cover-in", sec).slice(0, 5), { y: lite ? 50 : 90, opacity: 0, duration: 1.1, stagger: .08, ease: "expo.out" }, .1);
  // phones and tablets swipe the row with the browser's own scrolling (styles.css): nothing is smoother
  if (lite) {
    // a small nudge, once, shows there is more to the side
    if (row.scrollWidth > row.clientWidth + 4) {
      gsap.timeline({ scrollTrigger: { trigger: row, start: "top 45%", once: true } })
        .to($$(".cover", sec), { x: -44, duration: .5, ease: "power2.out", delay: .5 })
        .to($$(".cover", sec), { x: 0, duration: .8, ease: "power3.inOut", clearProps: "transform" });
    }
    return () => {};
  }

  // computers: scrolling down slides the row
  const travel = () => Math.max(0, row.scrollWidth - sec.clientWidth);
  if (!travel()) return () => {}; // every cover fits on the screen
  const held = hold(sec, travel);
  const tl = gsap.timeline({
    scrollTrigger: { trigger: held.wrap, start: "top top", end: () => "+=" + Math.max(travel(), 1), scrub: .8, invalidateOnRefresh: true },
  });
  tl.fromTo(row, { x: 0 }, { x: () => -travel(), ease: "none", duration: 1 });
  const st = tl.scrollTrigger!;
  // tabbing to a cover that is still off to the side brings it into view
  const onFocus = (e: FocusEvent) => {
    const t = (e.target as Element).closest<HTMLElement>(".cover");
    if (!t?.matches(":focus-visible") || !travel()) return;
    const want = gsap.utils.clamp(0, 1, (t.offsetLeft + t.offsetWidth / 2 - innerWidth / 2) / travel());
    scrollToTarget(st.start + want * (st.end - st.start));
  };
  row.addEventListener("focusin", onFocus);
  return () => { row.removeEventListener("focusin", onFocus); held.undo(); };
}

/* ------------- chapters on phones, or too tall to pin: reveal per photo ---- */
function chapterReveal(ch: Chapter) {
  const sec = $(`[data-key="${ch.key}"]`);
  titleIn(sec);
  $$(".tile", sec).forEach((t, i) => {
    gsap.fromTo(t, { y: 70, opacity: 0, rotation: i % 2 ? 3 : -3 }, {
      y: 0, opacity: 1, rotation: 0, duration: 1, ease: "expo.out",
      scrollTrigger: { trigger: t, start: "top 94%" },
    });
    gsap.fromTo($("img", t), lite ? { opacity: .25, scale: 1.08 } : { filter: "grayscale(1) brightness(.4)" }, {
      ...(lite ? { opacity: 1, scale: 1 } : { filter: "grayscale(0) brightness(1)" }), duration: 1.4, ease: "power2.out",
      scrollTrigger: { trigger: t, start: "top 85%" },
    });
  });
}

function titleIn(sec: HTMLElement) {
  const split = new SplitText($(".ch-word", sec), { type: "words,chars", mask: "chars" });
  gsap.timeline({ scrollTrigger: { trigger: sec, start: "top 75%" } })
    .from(split.chars, { yPercent: 115, rotation: 6, duration: 1.1, stagger: .03, ease: "expo.out" });
}

/* ---------------------------------------------------- testimonials ---- */
function kindIn(sec: HTMLElement, desktop: boolean) {
  const notes = $$(".note", sec);
  const title = new SplitText($(".kind-title", sec), { type: "words,chars", mask: "chars" });
  gsap.timeline({ scrollTrigger: { trigger: sec, start: "top 70%" } })
    .from(title.chars, { yPercent: 110, duration: 1, stagger: .025, ease: "expo.out" })
    .from($$(".kind-hint", sec), { opacity: 0, duration: .8 }, "<.5");

  notes.forEach((n, i) => {
    const rot = [-3, 2.5, 2, -2][i % 4];
    gsap.timeline({ scrollTrigger: { trigger: n, start: "top 88%" } })
      .fromTo(n, { y: 160, rotation: rot * 6, opacity: 0 }, { y: 0, rotation: rot, opacity: 1, duration: 1.2, ease: "expo.out" })
      .from($$(".stars i", n), { scale: 0, rotation: -120, duration: .6, stagger: .08, ease: "back.out(3)" }, "<.35");
  });

  if (desktop && finePointer) {
    Draggable.create(notes, {
      type: "x,y", inertia: true, bounds: sec, zIndexBoost: true,
      onPress() { this.target.classList.add("is-dragging"); gsap.to(this.target, { scale: 1.04, rotation: 0, duration: .3 }); },
      onRelease() { this.target.classList.remove("is-dragging"); gsap.to(this.target, { scale: 1, rotation: gsap.utils.random(-4, 4), duration: .6, ease: "elastic.out(1, .5)" }); },
    });
  }
}

function brandsIn(sec: HTMLElement) {
  const title = $(".brands-title", sec);
  if (title) {
    const split = new SplitText(title, { type: "words,chars", mask: "chars" });
    gsap.from(split.chars, { yPercent: 110, duration: 1, stagger: .025, ease: "expo.out", scrollTrigger: { trigger: sec, start: "top 80%" } });
  }
  gsap.from($$(".brands-grid img", sec), {
    y: 40, opacity: 0, duration: .9, stagger: .07, ease: "expo.out",
    scrollTrigger: { trigger: $(".brands-grid", sec), start: "top 85%" },
  });
}

function gearIn(sec: HTMLElement) {
  const title = $(".gear-title", sec);
  if (title) {
    const split = new SplitText(title, { type: "words,chars", mask: "chars" });
    gsap.from(split.chars, { yPercent: 110, duration: 1, stagger: .025, ease: "expo.out", scrollTrigger: { trigger: sec, start: "top 80%" } });
  }
  $$(".gear-group", sec).forEach((g) => {
    gsap.from($$("h3, li", g), { y: 36, opacity: 0, duration: .9, stagger: .06, ease: "expo.out", scrollTrigger: { trigger: g, start: "top 88%" } });
  });
}

function textIn(sec: HTMLElement) {
  const title = $(".tb-title", sec);
  const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: "top 72%" } });
  if (title) {
    const split = new SplitText(title, { type: "words,chars", mask: "chars" });
    tl.from(split.chars, { yPercent: 110, duration: 1, stagger: .025, ease: "expo.out" });
  }
  tl.from($$(".tb-body p", sec), { y: 30, opacity: 0, duration: .9, stagger: .1, ease: "power3.out" }, title ? "<.3" : 0);
}

/* --------------------------------------------------------------- CTA ---- */
function bookIn() {
  const split = new SplitText(".bt-line", { type: "words,chars" });
  gsap.timeline({ scrollTrigger: { trigger: ".book", start: "top 65%" } })
    .from(split.chars, { yPercent: 120, skewX: -20, duration: 1.1, stagger: .03, ease: "expo.out" })
    .from(".contact-links li", { y: 20, opacity: 0, duration: .7, stagger: .08 }, "<.2");

}

/* ============================================================= albums == */
/* The address says which album is open (#album-weddings), so the phone's Back button
   closes it and an album can be sent to a client as a link. */
const albumEl = $(".album") as HTMLElement;
const behindAlbum = [$(".nav"), $("main"), $(".foot")] as HTMLElement[];
let album: { slug: string; opener: HTMLElement | null } | null = null;

function syncAlbum(opener: HTMLElement | null = null) {
  const ch = CHAPTERS.find((c) => "#album-" + c.slug === location.hash);
  if (ch?.slug === album?.slug) return;
  if (!ch) return closeAlbum();
  if (album) { // on to the next album
    album.slug = ch.slug;
    gsap.to(".album-body", { opacity: 0, duration: reduced ? 0 : .25, onComplete: () => { fillAlbum(ch); albumIn(0); } });
    return;
  }
  album = { slug: ch.slug, opener };
  fillAlbum(ch);
  gsap.killTweensOf(albumEl);
  albumEl.hidden = false;
  albumEl.scrollTop = 0;
  document.documentElement.classList.add("album-open");
  behindAlbum.forEach((el) => (el.inert = true));
  lenis?.stop();
  $(".album-back").focus({ preventScroll: true });
  if (reduced) return;
  const r = opener?.querySelector(".cover-in")?.getBoundingClientRect();
  if (lite || !r) gsap.fromTo(albumEl, { opacity: 0, clipPath: "none" }, { opacity: 1, duration: .4, ease: "power2.out" });
  else {
    // the cover opens out into the album
    gsap.fromTo(albumEl, { opacity: 1, clipPath: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px)` },
      { clipPath: "inset(0px 0px 0px 0px)", duration: .9, ease: "expo.inOut", clearProps: "clipPath" });
  }
  albumIn(lite ? .1 : .4);
}

function fillAlbum(ch: Chapter) {
  // uncropped photos, each dropped into the shortest column so far
  const cols = Array.from({ length: innerWidth < 1000 ? 2 : 3 }, () => ({ h: 0, html: "" }));
  ch.items.forEach((it, i) => {
    const col = cols.reduce((a, b) => (b.h < a.h - .01 ? b : a));
    const ar = it.w && it.h ? it.w / it.h : 1;
    col.h += 1 / ar;
    col.html += `<a class="tile" href="${esc(it.url)}" data-ch="${ch.key}" data-i="${i}" style="aspect-ratio:${ar.toFixed(4)}"
      aria-label="${esc(ch.title)} photo ${i + 1} of ${ch.items.length}, open larger">
      <div class="tile-in"><img${srcset(it, `${Math.round(100 / cols.length)}vw`)} src="${esc(light(it.url))}" alt="${esc(it.alt)}" width="${it.w}" height="${it.h}" loading="lazy" decoding="async"></div></a>`;
  });
  const next = CHAPTERS[(CHAPTERS.indexOf(ch) + 1) % CHAPTERS.length];
  albumEl.setAttribute("aria-label", ch.title);
  $(".album-body").innerHTML = `<h2 class="album-title">${esc(ch.title)}</h2>
    <div class="album-cols">${cols.map((c) => `<div>${c.html}</div>`).join("")}</div>
    ${next !== ch ? `<a class="album-next" href="#album-${next.slug}" aria-label="Next album: ${esc(next.title)}"><span>${esc(next.title)}</span>${ARROW}</a>` : ""}`;
}

function albumIn(delay: number) {
  albumEl.scrollTop = 0;
  gsap.set(".album-body", { opacity: 1 });
  if (reduced) return;
  gsap.from(".album-title", { y: 50, opacity: 0, duration: .9, ease: "expo.out", delay });
  gsap.from($$(".album-cols > div"), { y: 90, opacity: 0, duration: 1.1, stagger: .08, ease: "expo.out", delay: delay + .08, clearProps: "transform" });
}

function closeAlbum() {
  if (!album) return;
  const { opener } = album;
  album = null;
  document.documentElement.classList.remove("album-open");
  behindAlbum.forEach((el) => (el.inert = false));
  lenis?.start();
  opener?.focus({ preventScroll: true });
  gsap.killTweensOf(albumEl);
  gsap.to(albumEl, {
    opacity: 0, duration: reduced ? 0 : .35, ease: "power2.out",
    onComplete: () => { albumEl.hidden = true; $(".album-body").innerHTML = ""; gsap.set(albumEl, { clearProps: "all" }); },
  });
}
$(".album-back").addEventListener("click", () => history.back());
window.addEventListener("popstate", () => {
  // Back while a photo is open only closes the photo
  if (lbState && album) { history.pushState(null, "", "#album-" + album.slug); closeLb(); return; }
  syncAlbum();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && album && !lbState) history.back(); });

/* =========================================================== lightbox == */
const lb = $(".lb"), lbImg = $(".lb-img"), lbBg = $(".lb-bg"), lbUi = $(".lb-ui");
let lbState: { ch: string; i: number; opener: Element | null } | null = null;

function fitRect(w: number, h: number) {
  const mw = innerWidth * (innerWidth < 761 ? .94 : .82), mh = innerHeight * (innerWidth < 761 ? .7 : .82);
  const s = Math.min(mw / w, mh / h);
  const W = w * s, H = h * s;
  return { left: (innerWidth - W) / 2, top: (innerHeight - H) / 2, width: W, height: H };
}
function tileRect(ch: string, i: number) {
  const r = $(`.tile[data-ch="${ch}"][data-i="${i}"] .tile-in`).getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}
/** Transform + clip that makes the full-size image look exactly like the tile. */
function fromTile(ch: string, i: number) {
  const it = chapterByKey(ch).items[i];
  const F = fitRect(it.w, it.h), T = tileRect(ch, i);
  const sc = Math.max(T.width / F.width, T.height / F.height);
  const ix = Math.max(0, (F.width - T.width / sc) / 2), iy = Math.max(0, (F.height - T.height / sc) / 2);
  return {
    x: T.left + T.width / 2 - (F.left + F.width / 2), y: T.top + T.height / 2 - (F.top + F.height / 2),
    scale: sc, clipPath: `inset(${iy}px ${ix}px ${iy}px ${ix}px)`,
  };
}
const SHOWN = { x: 0, y: 0, scale: 1, clipPath: "inset(0px 0px 0px 0px)" };
function lbLabel() {
  const { ch, i } = lbState!;
  const c = chapterByKey(ch);
  $(".lb-cat").textContent = c.title;
  $(".lb-count").textContent = `${String(i + 1).padStart(2, "0")} / ${String(c.items.length).padStart(2, "0")}`;
  lbImg.alt = c.items[i].alt;
}
async function openLb(ch: string, i: number) {
  if (lbState) return;
  const it = chapterByKey(ch).items[i];
  lbState = { ch, i, opener: document.activeElement };
  lbImg.src = it.url;
  // decode before the first frame, or Safari decodes mid-animation and stutters
  await lbImg.decode().catch(() => {});
  lbLabel();
  lb.hidden = false;
  lenis?.stop();
  if (!album) document.body.style.overflow = "hidden";
  gsap.set(lbImg, { ...fitRect(it.w, it.h), opacity: 1 });
  gsap.timeline()
    .fromTo(lbBg, { opacity: 0 }, { opacity: 1, duration: .5 })
    // both ends given: the browser shortens a read-back inset() and the numbers would not line up
    .fromTo(lbImg, fromTile(ch, i), { ...SHOWN, duration: reduced ? 0 : .8, ease: "expo.inOut" }, 0)
    .fromTo(lbUi, { opacity: 0 }, { opacity: 1, duration: .4 }, .4);
  $(".lb-close").focus({ preventScroll: true });
}
function closeLb() {
  if (!lbState) return;
  const { ch, i, opener } = lbState;
  gsap.timeline({
    onComplete: () => {
      lb.hidden = true; lbState = null;
      document.body.style.overflow = "";
      if (!album) lenis?.start();
      (opener as HTMLElement | null)?.focus?.({ preventScroll: true });
    },
  })
    .to(lbUi, { opacity: 0, duration: .2 })
    .fromTo(lbImg, { ...SHOWN, x: gsap.getProperty(lbImg, "x") }, { ...fromTile(ch, i), duration: reduced ? 0 : .7, ease: "expo.inOut" }, 0)
    .to(lbBg, { opacity: 0, duration: .5 }, .2);
}
function stepLb(dir: number) {
  if (!lbState) return;
  const c = chapterByKey(lbState.ch);
  lbState.i = (lbState.i + dir + c.items.length) % c.items.length;
  const it = c.items[lbState.i];
  // keep the album at the photo being viewed, so closing lands on it
  if (album) $(`.tile[data-ch="${c.key}"][data-i="${lbState.i}"]`)?.scrollIntoView({ block: "nearest" });
  gsap.timeline()
    .to(lbImg, { x: -60 * dir, opacity: 0, duration: .25, ease: "power2.in" })
    .add(() => { lbImg.src = it.url; lbLabel(); gsap.set(lbImg, { ...fitRect(it.w, it.h), ...SHOWN, x: 60 * dir }); })
    .to(lbImg, { x: 0, opacity: 1, duration: .5, ease: "expo.out" });
}
document.addEventListener("click", (e) => {
  const t = (e.target as Element).closest(".tile") as HTMLElement | null;
  if (!t) return;
  e.preventDefault();
  openLb(t.dataset.ch!, +t.dataset.i!);
});
$(".lb-close").addEventListener("click", closeLb);
lbBg.addEventListener("click", closeLb);
$(".lb-prev").addEventListener("click", () => stepLb(-1));
$(".lb-next").addEventListener("click", () => stepLb(1));
document.addEventListener("keydown", (e) => {
  if (!lbState) return;
  if (e.key === "Escape") closeLb();
  if (e.key === "ArrowRight") stepLb(1);
  if (e.key === "ArrowLeft") stepLb(-1);
  if (e.key === "Tab") { // keep focus inside the viewer
    const f = $$(".lb-btn");
    const idx = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }
});
// swipe on phones
let sx: number | null = null;
lb.addEventListener("touchstart", (e: TouchEvent) => (sx = e.touches[0].clientX), { passive: true });
lb.addEventListener("touchend", (e: TouchEvent) => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx;
  if (Math.abs(dx) > 50) stepLb(dx < 0 ? 1 : -1);
  sx = null;
});
window.addEventListener("resize", () => {
  if (!lbState) return;
  const it = chapterByKey(lbState.ch).items[lbState.i];
  gsap.set(lbImg, { ...fitRect(it.w, it.h), ...SHOWN });
});
