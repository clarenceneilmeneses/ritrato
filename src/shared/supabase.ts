import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** null when the env vars are missing: the public site then shows its built-in content */
export const supabase = url && key ? createClient(url, key) : null;

export const MEDIA_BUCKET = "media";
