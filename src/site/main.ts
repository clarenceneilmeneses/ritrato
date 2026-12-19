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
import { loadContent } from "../shared/content";
import { collageLayout } from "../shared/layout";
import type {
  AboutContent, Box, Content, Effect, GalleryContent, MarqueeContent, Pic, Section,
  TestimonialsContent, TextContent,
} from "../shared/types";

gsap.registerPlugin(ScrollTrigger, SplitText, Draggable, InertiaPlugin);

// always start at the top so the intro plays from the hero
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);

/* eslint-disable @typescript-eslint/no-explicit-any */
const $ = (s: string, r: ParentNode = document) => r.querySelector(s) as any;
const $$ = (s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as any[];
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const AP_ORIGIN = "1187.27 324.07"; // centre of the aperture in the logo's SVG space

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const bold = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

/* ------------------------------------------------------------ state ---- */
interface Chapter {
  key: string;
  title: string;
  fx: Effect;
  note: string;
  exp: string;
  ratio: number;
  fits: boolean; // short enough to pin on one screen
  items: { url: string; w: number; h: number; box: Box; alt: string }[];
}
let CHAPTERS: Chapter[] = [];
let TOTAL_FRAMES = 0;
let CONTACT = { email: "", instagram: "", facebook: "", phone: "" };
const chapterByKey = (k: string) => CHAPTERS.find((c) => c.key === k)!;

/* ============================================================ render == */
function render(content: Content) {
  const { site, sections } = content;
  CONTACT = site.contact;

  document.title = site.seo.title;
  $('meta[name="description"]')?.setAttribute("content", site.seo.description);
  $('meta[property="og:title"]')?.setAttribute("content", site.seo.title);
  $('meta[property="og:description"]')?.setAttribute("content", site.seo.description);

  // hero
  const sub = site.hero.subtitle.trim().split(/\s+/);
  $(".hero-sub").innerHTML = sub.map((w) => `<span>${esc(w)}</span>`).join(" ");
  buildHeroPhotos(site.hero.photos);

  // the sections, in the order set in the admin
  const galleries = sections.filter((s) => s.type === "gallery");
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
      case "marquee": return renderMarquee(s as Section<MarqueeContent>, galleries);
      case "gallery": return renderGallery(s as Section<GalleryContent>, gi++, anchor(gi === 1 ? "work" : "g-" + s.id.slice(0, 6), "g-" + s.id.slice(0, 6)));
      case "testimonials": return renderTestimonials(s as Section<TestimonialsContent>, anchor("kind-words", "kind-" + s.id.slice(0, 6)));
      case "text": return renderText(s as Section<TextContent>, "t-" + s.id.slice(0, 6));
      default: return "";
    }
  }).join("\n");
  $("#sections").innerHTML = html;
  TOTAL_FRAMES = CHAPTERS.reduce((n, c) => n + c.items.length, 0);

  // nav: hide links to sections that are not on the page
  $$("[data-nav]").forEach((a) => { if (!$(a.getAttribute("href"))) a.remove(); });

  // CTA + footer
  $('[data-cta="line1"]').textContent = site.cta.line1;
  $('[data-cta="line2"]').textContent = site.cta.line2;
  $('[data-cta="button"]').textContent = site.cta.button;
  $(".book-ring textPath").textContent = `${site.cta.button} · ${site.cta.button} · TARA NA · `.toUpperCase();
  $(".nav-cta").textContent = site.cta.button;
  $(".foot-tag").textContent = site.footer.tagline;
  buildContact();
  $(".hud-br").innerHTML = `FRM <span class="hud-frm">000</span>/${String(TOTAL_FRAMES).padStart(3, "0")}`;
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

function renderMarquee(s: Section<MarqueeContent>, galleries: Section[]) {
  const words = s.content.words?.filter(Boolean).length
    ? s.content.words.filter(Boolean)
    : galleries.map((g) => (g.content as GalleryContent).title);
  if (!words.length) return "";
  return `<div class="marquee" aria-hidden="true"><div class="marquee-track">${words.map((w) => `<span>${esc(w)}</span><b>✦</b>`).join("")}</div></div>`;
}

function renderGallery(s: Section<GalleryContent>, index: number, id: string) {
  const c = s.content;
  const photos = s.photos || [];
  if (!photos.length) return "";
  const layout = collageLayout(c, photos);
  const ch: Chapter = {
    key: s.id, title: c.title, fx: c.effect || "pile", note: c.note || "", exp: c.exposure || "",
    ratio: layout.ratio, fits: layout.ratio <= 0.62,
    items: photos.map((p, i) => ({ url: p.url, w: p.width, h: p.height, box: layout.boxes[i], alt: p.alt || `${c.title} photo ${i + 1}` })),
  };
  CHAPTERS.push(ch);
  const tiles = ch.items.map((it, i) => {
    const [x, y, bw, bh] = it.box;
    return `<a class="tile${it.w / it.h > 1.2 ? " is-wide" : ""}" href="${esc(it.url)}" data-ch="${s.id}" data-i="${i}" data-lock
      style="left:${x}%;top:${y}%;width:${bw}%;height:${bh}%"
      aria-label="${esc(c.title)} photo ${i + 1} of ${ch.items.length}, open larger">
      <div class="tile-in"><img src="${esc(it.url)}" alt="${esc(it.alt)}" width="${it.w}" height="${it.h}" loading="lazy" decoding="async"><span class="tile-flash"></span></div></a>`;
  }).join("");
  return `<section class="chapter${ch.fits ? "" : " is-tall"}" id="${id}" data-key="${s.id}" data-hud="${esc(c.title)}">
    <div class="ch-head">
      <h2 class="ch-title"><span class="ch-num">${String(index + 1).padStart(2, "0")}</span><span class="ch-word">${esc(c.title)}</span></h2>
      <p class="ch-meta"><strong>${String(ch.items.length).padStart(2, "0")} frames</strong>${esc(ch.note)}</p>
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
  [29, 5, 13, .6], [33, 76, 15, .8], [56, 3, 12, .7], [-1.5, 35, 8.5, .5], [55, 80, 8.5, 1.1],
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
    el.innerHTML = `<div class="hp-in"><img src="${esc(p.url)}" alt=""></div>`;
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

function buildContact() {
  const items: [string, string][] = [];
  if (CONTACT.email) items.push([`mailto:${CONTACT.email}`, CONTACT.email]);
  if (CONTACT.instagram) items.push([normUrl(CONTACT.instagram, "instagram.com"), "Instagram ↗"]);
  if (CONTACT.facebook) items.push([normUrl(CONTACT.facebook, "facebook.com"), "Facebook ↗"]);
  if (CONTACT.phone) items.push([`tel:${CONTACT.phone.replace(/[^\d+]/g, "")}`, CONTACT.phone]);
  $(".contact-links").innerHTML = items.map(([href, label]) => {
    const ext = href.startsWith("http") ? ' target="_blank" rel="noopener"' : "";
    return `<li><a href="${esc(href)}"${ext} data-hover>${esc(label)}</a></li>`;
  }).join("");
  const btn = $("[data-contact-primary]");
  if (items.length) {
    btn.href = items[0][0];
    if (items[0][0].startsWith("http")) { btn.target = "_blank"; btn.rel = "noopener"; }
  } else {
    btn.href = "#book";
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
  if (lenis) lenis.scrollTo(target as any, { duration: 1.6, easing: (t: number) => 1 - Math.pow(1 - t, 4) });
  else if (typeof target === "number") window.scrollTo({ top: target });
  else $(target)?.scrollIntoView();
}
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest('a[href^="#"]');
  if (!a || a.hasAttribute("data-contact-primary")) return;
  const id = a.getAttribute("href")!;
  e.preventDefault();
  scrollToTarget(id === "#top" ? 0 : id);
});

/* ================================================================ HUD == */
const DEFAULT_EXP = "f/1.8  1/250  ISO 200";
function setHud(name: string, exp?: string) {
  const hudSec = $(".hud-sec");
  if (hudSec.textContent !== name) {
    gsap.fromTo(hudSec, { opacity: 0 }, { opacity: 1, duration: .4 });
    hudSec.textContent = name;
  }
  scramble($(".hud-exp"), (exp || DEFAULT_EXP).replace(/ {2}/g, "\u00a0\u00a0"));
}
function scramble(el: any, text: string) {
  if (el._to === text) return;
  el._to = text;
  const chars = "0123456789/.";
  const o = { p: 0 };
  gsap.to(o, {
    p: 1, duration: .5, ease: "none",
    onUpdate() {
      const n = Math.floor(o.p * text.length);
      el.textContent = text.slice(0, n) + [...text.slice(n)].map((c) => (/\s/.test(c) ? c : chars[(Math.random() * chars.length) | 0])).join("");
    },
    onComplete() { el.textContent = text; },
  });
}
let lastFrame = -1;
function setFrame(n: number) {
  n = Math.max(0, Math.min(TOTAL_FRAMES, Math.round(n)));
  if (n !== lastFrame) { $(".hud-frm").textContent = String(n).padStart(3, "0"); lastFrame = n; }
}

/* ============================================================= cursor == */
function initCursor() {
  const cursor = $(".cursor");
  if (!finePointer || reduced) return;
  document.body.classList.add("has-cursor");
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  let lockEl: Element | null = null, hoverEl: Element | null = null;
  const qx = gsap.quickTo(cursor, "x", { duration: .32, ease: "power3" });
  const qy = gsap.quickTo(cursor, "y", { duration: .32, ease: "power3" });
  const qw = gsap.quickTo(cursor, "width", { duration: .35, ease: "power3" });
  const qh = gsap.quickTo(cursor, "height", { duration: .35, ease: "power3" });
  window.addEventListener("pointermove", (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    gsap.to(cursor, { opacity: 1, duration: .3, overwrite: "auto" });
  });
  document.addEventListener("pointerover", (e) => {
    const t = e.target as Element;
    lockEl = t.closest("[data-lock]");
    hoverEl = lockEl ? null : t.closest("a, button, [data-hover], .note");
    cursor.classList.toggle("is-lock", !!lockEl);
  });
  document.documentElement.addEventListener("pointerleave", () => gsap.to(cursor, { opacity: 0, duration: .3 }));
  gsap.ticker.add(() => {
    if (lockEl && !$(".lb:not([hidden])")) {
      const r = lockEl.getBoundingClientRect();
      const pad = 10;
      qx(r.left + pad); qy(r.top + pad); qw(r.width - pad * 2); qh(r.height - pad * 2);
    } else {
      const s = hoverEl ? 56 : 34;
      qx(mouse.x - s / 2); qy(mouse.y - s / 2); qw(s); qh(s);
    }
  });
}

/* ============================================================ preload == */
const shown = { v: 0 };
const setCount = () => ($(".lc-num").textContent = String(Math.round(shown.v)).padStart(3, "0"));
function preloadImages(srcs: string[]) {
  let done = 0;
  const bump = () => {
    done++;
    // data is the first 20%, pictures the rest
    gsap.to(shown, { v: 20 + (done / srcs.length) * 80, duration: .5, ease: "power2.out", overwrite: true, onUpdate: setCount });
  };
  return Promise.all(srcs.map((s) => new Promise<void>((res) => {
    const im = new Image();
    im.onload = im.onerror = () => { bump(); res(); };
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
  gsap.to(shown, { v: 20, duration: .4, onUpdate: setCount });
  render(content);
  wrapHeroLetters();
  initCursor();
  const first = [...content.site.hero.photos.slice(0, HERO_SLOTS.length).map((p) => p.url)];
  const about = content.sections.find((s) => s.type === "about")?.content as AboutContent | undefined;
  if (about?.photo) first.push(about.photo.url);
  await Promise.all([preloadImages(first), minTime, document.fonts ? document.fonts.ready : null]);
  await new Promise<void>((r) => gsap.to(shown, { v: 100, duration: .35, onUpdate: setCount, onComplete: r }));

  loaderSpin.kill();
  if (reduced) {
    $(".loader").remove();
    document.body.classList.remove("is-loading");
    gsap.set([".nav", ".hud"], { opacity: 1 });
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

  gsap.set(".hero-center", { filter: "blur(18px)" });
  gsap.set(letters, { y: 140, opacity: 0 });
  gsap.set(nimax, { opacity: 0, x: -20 });
  gsap.set(ap, { scale: 0, rotation: -240, svgOrigin: AP_ORIGIN });
  gsap.set(".hero-sub", { letterSpacing: ".9em", opacity: 0 });
  gsap.set(photos, { scale: .3, opacity: 0, rotation: () => gsap.utils.random(-14, 14) });
  gsap.set(".scroll-hint", { opacity: 0 });

  const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
  tl.to(".loader-count", { y: -24, opacity: 0, duration: .5, ease: "power2.in" })
    .to(".loader-ap .ap-spin", { rotation: "+=180", duration: .7, ease: "power3.in" }, "<")
    .to(".loader-ap", { scale: 0, duration: .55, ease: "back.in(2)" }, "-=.45")
    // the shutter fires
    .to(".flash", { opacity: .85, duration: .06, ease: "none" })
    .to(".flash", { opacity: 0, duration: .9, ease: "power2.out" })
    .to(iris, { r: 85, a: 120, duration: 1.4, ease: "expo.inOut", onUpdate: drawIris }, "<-.05")
    .add(() => document.body.classList.remove("is-loading"), "<.3")
    // the lens racks into focus
    .to(".hero-center", { filter: "blur(0px)", duration: 1.8, ease: "power3.out" }, "<.35")
    .to(letters, { y: 0, opacity: 1, duration: 1.3, stagger: .07 }, "<")
    .to(ap, { scale: 1, rotation: 0, duration: 1.6, ease: "elastic.out(1, .55)" }, "<.35")
    .to(nimax, { opacity: 1, x: 0, duration: .8, stagger: .05 }, "<.3")
    .to(".hero-sub", { letterSpacing: ".14em", opacity: 1, duration: 1.6 }, "<-.2")
    .to(photos, { scale: 1, opacity: 1, rotation: () => gsap.utils.random(-5, 5), duration: 1.6, stagger: { each: .06, from: "random" } }, "<-.6")
    .to([".nav", ".hud"], { opacity: 1, duration: 1 }, "<.4")
    .to(".scroll-hint", { opacity: 1, duration: 1 }, "<.3")
    .add(() => {
      $(".loader").remove();
      gsap.set(".hero-center", { clearProps: "filter" });
      if (lenis) lenis.start();
      initScroll();
    }, "-=.6");
}

/* ===================================================== scroll effects == */
function initScroll() {
  heroMouse();
  const mm = gsap.matchMedia();
  mm.add({
    desktop: "(min-width: 761px)",
    mobile: "(max-width: 760px)",
    motion: "(prefers-reduced-motion: no-preference)",
  }, (ctx) => {
    const { desktop, motion } = ctx.conditions as Record<string, boolean>;
    if (motion) {
      heroTunnel();
      $$(".about").forEach(aboutIn);
      $$(".marquee").forEach(marquee);
      CHAPTERS.forEach((ch) => (desktop && ch.fits ? chapterPinned(ch) : chapterReveal(ch)));
      $$(".kind").forEach((k) => kindIn(k, desktop));
      $$(".textblock").forEach(textIn);
      bookIn();
      // the nav aperture turns as you scroll
      ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => gsap.set(".nav-logo .lg-ap", { rotation: s.scroll() * .25, svgOrigin: AP_ORIGIN }) });
    }
    hudTriggers(desktop && motion);
  });
  ScrollTrigger.refresh();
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

/* scrolling the hero flies the camera through the photos */
function heroTunnel() {
  const tl = gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "+=110%", pin: true, scrub: 1 } });
  tl.to(".hero-logo", { scale: .55, opacity: 0, filter: "blur(10px)", ease: "power2.in" }, 0)
    .to(".hero-logo .lg-ap", { rotation: 300, svgOrigin: AP_ORIGIN, ease: "none" }, 0)
    .to(".hero-sub", { letterSpacing: "1.2em", opacity: 0, ease: "power2.in" }, 0)
    .to(".scroll-hint", { opacity: 0, duration: .2 }, 0);
  $$(".hp").forEach((el) => {
    const r = el.getBoundingClientRect();
    const dx = r.left + r.width / 2 - innerWidth / 2;
    const dy = r.top + r.height / 2 - innerHeight / 2;
    const d = +el.dataset.depth;
    tl.to($(".hp-in", el), { x: dx * (1.2 + d), y: dy * (1.2 + d), scale: 2.2 + d * 1.6, ease: "power2.in" }, 0)
      .to($(".hp-in", el), { opacity: 0, ease: "power1.in", duration: .4 }, .6);
  });
}

function aboutIn(sec: HTMLElement) {
  const title = new SplitText($(".about-title", sec), { type: "words,chars", mask: "chars" });
  const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: "top 70%" } });
  const photo = $(".about-photo-in", sec);
  if (photo) {
    tl.from(photo, { clipPath: "inset(100% 0% 0% 0%)", duration: 1.4, ease: "expo.inOut" })
      .from($("img", photo), { scale: 1.35, duration: 1.8, ease: "expo.out" }, "<.3");
  }
  tl.from(title.chars, { yPercent: 110, rotation: 8, duration: 1, stagger: .035, ease: "expo.out" }, photo ? "<-.6" : 0)
    .from($(".about-line", sec), { scaleX: 0, duration: 1.2, ease: "expo.inOut" }, "<.3")
    .from($$(".about-hi, .about-list li", sec), { y: 30, opacity: 0, duration: .9, stagger: .09, ease: "power3.out" }, "<.4");
  const tag = $(".about-tag", sec);
  if (tag) tl.from(tag, { scale: 0, rotation: -30, duration: .9, ease: "back.out(2)" }, "<.2");
  if (photo) gsap.to($("img", photo), { yPercent: -10, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true } });
}

function marquee(el: HTMLElement) {
  const track = $(".marquee-track", el);
  if (!track.dataset.cloned) { track.innerHTML += track.innerHTML; track.dataset.cloned = "1"; }
  const loop = gsap.to(track, { xPercent: -50, duration: 28, ease: "none", repeat: -1 });
  const skew = gsap.quickTo(track, "skewX", { duration: .5, ease: "power3" });
  ScrollTrigger.create({
    trigger: el, start: "top bottom", end: "bottom top",
    onUpdate: (s) => {
      const v = s.getVelocity();
      gsap.to(loop, { timeScale: s.direction * (1 + Math.min(Math.abs(v) / 300, 5)), duration: .3, overwrite: true });
      skew(gsap.utils.clamp(-12, 12, -v / 120));
    },
  });
}

/* ----------------------------------------------- chapters, pinned ---- */
function chapterPinned(ch: Chapter) {
  const sec = $(`[data-key="${ch.key}"]`);
  const collage = $(".collage", sec);
  const tiles = $$(".tile", sec);
  const ins = tiles.map((t) => $(".tile-in", t));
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
      onUpdate: (s) => setFrame(framesBefore(ch.key) + s.progress * 1.25 * ch.items.length),
      onToggle: (s) => { if (s.isActive) setHud(ch.title, ch.exp); },
    },
  });

  switch (ch.fx) {
    case "pile": // a stack of prints deals out, developing from black and white
      tiles.forEach((t, i) => {
        tl.fromTo(t,
          { x: () => (.5 - centre(i).x) * W(), y: () => (.5 - centre(i).y) * H(), rotation: () => rnd(-24, 24), scale: .55, zIndex: 10 + tiles.length - i },
          { x: 0, y: 0, rotation: 0, scale: 1, duration: 1 }, i * .1);
        tl.fromTo(imgs[i], { filter: "grayscale(1) brightness(.35) contrast(1.3)" }, { filter: "grayscale(0) brightness(1) contrast(1)", duration: .9, ease: "none" }, i * .1 + .3);
      });
      break;
    case "toss": // thrown up like caps, landing in their places
      tiles.forEach((t) => {
        tl.fromTo(t,
          { y: () => innerHeight * rnd(.85, 1.3), x: () => rnd(-180, 180), rotation: () => rnd(-80, 80), scale: .75 },
          { y: 0, x: 0, rotation: 0, scale: 1, duration: 1, ease: "back.out(1.1)" }, rnd(0, .5));
      });
      break;
    case "iris": // soft circular openings
      gsap.utils.shuffle(tiles.map((_, i) => i)).forEach((i, k) => {
        tl.fromTo(ins[i], { clipPath: "circle(0% at 50% 50%)", scale: 1.25 }, { clipPath: "circle(75% at 50% 50%)", scale: 1, duration: 1, ease: "power2.inOut" }, k * .16);
      });
      break;
    case "flash": // each frame pops with a camera flash
      tiles.forEach((t, i) => {
        tl.fromTo(t, { autoAlpha: 0, scale: 1.14 }, { autoAlpha: 1, scale: 1, duration: .25, ease: "power4.out" }, i * .22)
          .fromTo($(".tile-flash", t), { opacity: 1 }, { opacity: 0, duration: .5, ease: "power2.out" }, i * .22 + .02);
      });
      break;
    case "serve": // plates slide in from both sides of the table
      tiles.forEach((t, i) => {
        const left = centre(i).x < .5;
        tl.fromTo(t,
          { x: () => (left ? -1 : 1) * innerWidth * .75, rotation: () => (left ? -1 : 1) * rnd(18, 32), scale: .85 },
          { x: 0, rotation: 0, scale: 1, duration: 1, ease: "power4.out" }, i * .14);
      });
      break;
  }
  tl.to({}, { duration: .35 }); // hold the finished collage for a moment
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
    gsap.fromTo($("img", t), { filter: "grayscale(1) brightness(.4)" }, {
      filter: "grayscale(0) brightness(1)", duration: 1.4, ease: "power2.out",
      scrollTrigger: { trigger: t, start: "top 85%" },
    });
  });
  ScrollTrigger.create({
    trigger: sec, start: "top 60%", end: "bottom 60%",
    onUpdate: (s) => setFrame(framesBefore(ch.key) + s.progress * ch.items.length),
    onToggle: (s) => { if (s.isActive) setHud(ch.title, ch.exp); },
  });
}

function titleIn(sec: HTMLElement) {
  const split = new SplitText($(".ch-word", sec), { type: "words,chars", mask: "chars" });
  gsap.timeline({ scrollTrigger: { trigger: sec, start: "top 75%" } })
    .from(split.chars, { yPercent: 115, rotation: 6, duration: 1.1, stagger: .03, ease: "expo.out" })
    .from($(".ch-num", sec), { opacity: 0, x: -20, duration: .8 }, "<.2")
    .from($(".ch-meta", sec), { opacity: 0, y: 20, duration: .8 }, "<.2");
}

function framesBefore(key: string) {
  let n = 0;
  for (const c of CHAPTERS) { if (c.key === key) break; n += c.items.length; }
  return n;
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
    .from(".book-btn", { scale: 0, rotation: -180, duration: 1.2, ease: "elastic.out(1, .55)" }, "<.5")
    .from(".contact-links li", { y: 20, opacity: 0, duration: .7, stagger: .08 }, "<.2");

  // the button leans toward the cursor
  const btn = $(".book-btn");
  if (finePointer) {
    const bx = gsap.quickTo(btn, "x", { duration: .6, ease: "elastic.out(1, .4)" });
    const by = gsap.quickTo(btn, "y", { duration: .6, ease: "elastic.out(1, .4)" });
    btn.addEventListener("pointermove", (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      bx((e.clientX - r.left - r.width / 2) * .35);
      by((e.clientY - r.top - r.height / 2) * .35);
    });
    btn.addEventListener("pointerleave", () => { bx(0); by(0); });
  }
}
// pressing "Book a shoot" fires the flash first
$("[data-contact-primary]").addEventListener("click", (e: MouseEvent) => {
  const href = (e.currentTarget as HTMLAnchorElement).getAttribute("href");
  if (!href || href === "#book") e.preventDefault();
  if (reduced) return;
  const f = document.createElement("div");
  f.className = "flash";
  document.body.appendChild(f);
  gsap.timeline({ onComplete: () => f.remove() })
    .to(f, { opacity: .9, duration: .05 })
    .to(f, { opacity: 0, duration: .8, ease: "power2.out" });
});

/* ---------------------------------------------------------------- HUD ---- */
function hudTriggers(pinned: boolean) {
  $$("[data-hud]").forEach((sec) => {
    if (sec.classList.contains("chapter")) return; // galleries update the HUD themselves
    ScrollTrigger.create({
      trigger: sec, start: "top 55%", end: "bottom 55%",
      onToggle: (s) => { if (s.isActive) setHud(sec.dataset.hud); },
    });
  });
  const firstChapter = $(".chapter");
  if (firstChapter) ScrollTrigger.create({ trigger: firstChapter, start: "top 60%", onLeaveBack: () => setFrame(0) });
  ScrollTrigger.create({ trigger: ".book", start: "top 60%", onEnter: () => setFrame(TOTAL_FRAMES) });
  void pinned;
}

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
function lbLabel() {
  const { ch, i } = lbState!;
  const c = chapterByKey(ch);
  $(".lb-cat").textContent = c.title;
  $(".lb-count").textContent = `${String(i + 1).padStart(2, "0")} / ${String(c.items.length).padStart(2, "0")}`;
  lbImg.alt = c.items[i].alt;
}
function openLb(ch: string, i: number) {
  const it = chapterByKey(ch).items[i];
  lbState = { ch, i, opener: document.activeElement };
  lbImg.src = it.url;
  lbLabel();
  lb.hidden = false;
  lenis?.stop();
  document.body.style.overflow = "hidden";
  gsap.set(lbImg, { ...tileRect(ch, i), x: 0, opacity: 1 });
  gsap.timeline()
    .fromTo(lbBg, { opacity: 0 }, { opacity: 1, duration: .5 })
    .to(lbImg, { ...fitRect(it.w, it.h), duration: reduced ? 0 : .8, ease: "expo.inOut" }, 0)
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
      lenis?.start();
      (opener as HTMLElement | null)?.focus?.({ preventScroll: true });
    },
  })
    .to(lbUi, { opacity: 0, duration: .2 })
    .to(lbImg, { ...tileRect(ch, i), x: 0, duration: reduced ? 0 : .7, ease: "expo.inOut" }, 0)
    .to(lbBg, { opacity: 0, duration: .5 }, .2);
}
function stepLb(dir: number) {
  if (!lbState) return;
  const c = chapterByKey(lbState.ch);
  lbState.i = (lbState.i + dir + c.items.length) % c.items.length;
  const it = c.items[lbState.i];
  gsap.timeline()
    .to(lbImg, { x: -60 * dir, opacity: 0, duration: .25, ease: "power2.in" })
    .add(() => { lbImg.src = it.url; lbLabel(); gsap.set(lbImg, { ...fitRect(it.w, it.h), x: 60 * dir }); })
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
  gsap.set(lbImg, fitRect(it.w, it.h));
});
