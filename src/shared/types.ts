export type SectionType = "about" | "marquee" | "gallery" | "testimonials" | "text" | "brands" | "equipment";

/** A picture with its pixel size, so layouts can be worked out before it loads. */
export interface Pic {
  url: string;
  width: number;
  height: number;
  /** set when the file was uploaded to the media bucket (so it can be deleted later) */
  storage_path?: string | null;
}

/** [left %, top %, width %, height %] inside a collage */
export type Box = [number, number, number, number];

export interface Photo extends Pic {
  id: string;
  section_id: string;
  storage_path: string | null;
  alt: string;
  position: number;
  /** only used while the gallery keeps the layout from the original PDF */
  box: Box | null;
}

export interface AboutContent {
  title: string;
  /** **double asterisks** make text bold */
  intro: string;
  bullets: string[];
  tag: string;
  photo: Pic | null;
}
export interface MarqueeContent {
  /** empty = use the gallery titles */
  words: string[];
}
export interface GalleryContent {
  title: string;
  note: string;
  exposure: string;
  /** "original" keeps the boxes measured from the PDF; "auto" lays photos out by itself */
  layout: "original" | "auto";
  /** height / width of the original collage (only for "original") */
  ratio?: number;
  /** the photo on this gallery's cover (its id); empty = the first upright photo */
  cover?: string;
  /** which part of the cover photo stays in view when it is cropped, 0 to 100 */
  coverPos?: number;
}
/** The logos are the section's photos. */
export interface BrandsContent {
  title: string;
}
/** What he shoots with. The section stays off the page until at least one item is filled in. */
export interface EquipmentContent {
  title: string;
  groups: { name: string; items: string[] }[];
}
export interface Testimonial {
  name: string;
  quote: string;
  stars: number;
}
export interface TestimonialsContent {
  title: string;
  hint: string;
  items: Testimonial[];
}
export interface TextContent {
  heading: string;
  body: string;
}

export type SectionContent = AboutContent | MarqueeContent | GalleryContent | TestimonialsContent | TextContent | BrandsContent | EquipmentContent;

export interface Section<C = SectionContent> {
  id: string;
  type: SectionType;
  position: number;
  visible: boolean;
  content: C;
  photos: Photo[];
}

/** How every gallery is shown: the collage that deals out, or ("sideways") one row of covers that open as albums. */
export type WorkStyle = "collage" | "sideways";

export interface SiteContent {
  work: { style: WorkStyle; title: string };
  hero: { subtitle: string; photos: Pic[] };
  cta: { line1: string; line2: string; button: string };
  contact: { email: string; instagram: string; facebook: string; phone: string };
  footer: { tagline: string };
  seo: { title: string; description: string };
}

export interface Content {
  site: SiteContent;
  sections: Section[];
}
