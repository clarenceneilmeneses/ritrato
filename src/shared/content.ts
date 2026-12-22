import defaults from "./defaults.json";
import { supabase } from "./supabase";
import type { Content, GalleryContent, Photo, Section, SiteContent } from "./types";

export const DEFAULT_CONTENT = defaults as unknown as Content;

/** Fill in anything missing in the saved settings from the defaults, so old rows never break the page. */
export function mergeSite(saved: Partial<SiteContent> | null | undefined): SiteContent {
  const d = DEFAULT_CONTENT.site;
  const s = saved || {};
  return {
    work: { ...d.work, ...(s.work || {}) },
    hero: { ...d.hero, ...(s.hero || {}) },
    cta: { ...d.cta, ...(s.cta || {}) },
    contact: { ...d.contact, ...(s.contact || {}) },
    footer: { ...d.footer, ...(s.footer || {}) },
    seo: { ...d.seo, ...(s.seo || {}) },
  };
}

/** The photo on a gallery's cover: the one picked in the admin, or its first upright photo. */
export function coverOf(content: GalleryContent, photos: Photo[]): Photo | undefined {
  return photos.find((p) => p.id === content.cover) ?? photos.find((p) => p.height > p.width) ?? photos[0];
}

export function sortSections(sections: Section[]): Section[] {
  return [...sections]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({ ...s, photos: [...(s.photos || [])].sort((a, b) => a.position - b.position) }));
}

/**
 * Loads the site from Supabase. Falls back to the built-in content when the
 * database is unreachable or not set up yet, so the portfolio never shows blank.
 */
export async function loadContent(): Promise<{ content: Content; source: "database" | "built-in" }> {
  if (!supabase) return { content: DEFAULT_CONTENT, source: "built-in" };
  try {
    const [site, sections] = await Promise.all([
      supabase.from("site").select("content").eq("id", 1).maybeSingle(),
      supabase.from("sections").select("*, photos(*)").eq("visible", true).order("position"),
    ]);
    if (site.error || sections.error || !sections.data?.length) throw site.error || sections.error || new Error("empty");
    return {
      content: { site: mergeSite(site.data?.content), sections: sortSections(sections.data as Section[]) },
      source: "database",
    };
  } catch (err) {
    console.warn("[ritrato] using built-in content:", err);
    return { content: DEFAULT_CONTENT, source: "built-in" };
  }
}
