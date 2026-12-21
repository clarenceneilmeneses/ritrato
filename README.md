# Ritrato ni Max — portfolio + CMS

- **/** — the public portfolio (GSAP + Lenis). It reads its content from Supabase.
- **/admin/** — where Max signs in to edit text and sections, upload, replace, reorder or delete photos, choose the hero photos, and fill in contact details. Saved changes go live as soon as the page is reloaded.

Built with Vite (vanilla TS site + React admin), Supabase (Postgres, Auth, Storage).
If the database can't be reached, the site shows the content in `src/shared/defaults.json`, so it never shows a blank page.

## Supabase setup (once)
In the Supabase dashboard, open the SQL editor and run, in this order:
1. `supabase/schema.sql` — tables, security rules, and the public `media` bucket for uploads.
2. `supabase/seed.sql` — the portfolio content as built from his PDF (it only fills an empty site).
3. Authentication → Users → **Add user** with Max's email and a password (tick *Auto Confirm User*).
   Then put that email into `supabase/admin.sql` and run it.
4. Recommended: Authentication → Sign In / Providers → turn off **Allow new users to sign up**.
5. Authentication → URL Configuration: set the Site URL to the live domain and add `https://<domain>/admin/` to the redirect URLs (used by "Forgot your password?").

## Develop
```
npm install
npm run dev          # http://localhost:5173 and /admin/
npm run build        # type-check + build to dist/
```
`.env.local` holds `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. These are public, browser-safe keys; the security rules in schema.sql decide who can write.

## Deploy (Vercel)
Import the repo. Vite is detected automatically. Add the two `VITE_SUPABASE_*` variables in Project → Settings → Environment Variables, deploy, then add the domain.
`vercel.json` makes `/admin` open the admin.

## How things work
- **Sections** (`sections` table) are the page from top to bottom: About, Brands, Scrolling words, Gallery, Testimonials, Text. They can be added, hidden, reordered and deleted in the admin. The hero and the closing "Book a shoot" part are always there; their text lives in the `site` row.
- **Galleries**: the five original galleries keep the exact layout from the PDF (`photos.box`). Once their photos are changed, they switch to the automatic layout (`src/shared/layout.ts`): when the first and last photos are portrait, they become tall photos on each side, and the rest fill justified rows in between. A gallery too tall for one screen shows its photos one by one instead of pinning.
- **Uploads** are shrunk in the browser (longest side 2200 px, WebP, or JPEG on Safari) and stored in the `media` bucket. The original 36 photos ship with the site in `public/img`.
- **Brands**: logos are a section's photos. The admin trims each upload and turns it white on transparent (`prepareLogo` in `src/admin/api.ts`).
- `npm run seed-sql` regenerates `supabase/seed.sql` from `src/shared/defaults.json`.
