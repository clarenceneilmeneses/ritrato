export type Effect = "pile" | "toss" | "iris" | "flash" | "serve";
export type SectionType = "about" | "marquee" | "gallery" | "testimonials" | "text";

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
  effect: Effect;
  exposure: string;
  /** "original" keeps the boxes measured from the PDF; "auto" lays photos out by itself */
  layout: "original" | "auto";
  /** height / width of the original collage (only for "original") */
  ratio?: number;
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

export type SectionContent = AboutContent | MarqueeContent | GalleryContent | TestimonialsContent | TextContent;

export interface Section<C = SectionContent> {
  id: string;
  type: SectionType;
  position: number;
  visible: boolean;
  content: C;
  photos: Photo[];
}

export interface SiteContent {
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

export const EFFECTS: { value: Effect; label: string; hint: string }[] = [
  { value: "pile", label: "Print pile", hint: "A stack of prints deals out and develops from black and white" },
  { value: "toss", label: "Cap toss", hint: "Photos are thrown up and land in place" },
  { value: "iris", label: "Lens iris", hint: "Soft circular openings, one by one" },
  { value: "flash", label: "Camera flash", hint: "Each photo pops in with a flash" },
  { value: "serve", label: "Served", hint: "Photos slide in from both sides" },
];
