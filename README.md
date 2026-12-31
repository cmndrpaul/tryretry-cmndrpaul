# Tryretry

Interactive coding courses that run in the browser. All four Beginner courses are open: **SQL** (18 lessons, two projects), **PostgreSQL**, **MySQL** and **Python** (12 lessons and a project each). **Intermediate SQL** is open too (18 lessons, two projects), and ends with a dashboard that joins three databases. Every course ends with something the learner builds and downloads, and a certificate. Three job paths start with these courses.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints.

## Where things are

| What | Where |
|---|---|
| Colors | `src/theme.css` |
| App name and logo | `src/brand.ts` |
| Lessons | `src/content/<course>/`, written with the helpers in `make.ts` |
| Course and career lists | `src/content/catalog.ts` |
| Practice databases | `schema.ts`, `library.ts` or `data.ts` in each course |
| Engines | `src/engine/`: PostgreSQL (PGlite), Python (Pyodide), and MySQL answers on top of PostgreSQL (`mysql.ts`) |
| Answer checking and explanations | `src/engine/grade.ts` |
| Photos and their sources | `src/photos/` |
| Saved progress | `src/lib/progress.ts` |
| Login and saving to an account | `src/lib/account.ts`, `src/lib/merge.ts`. People log in with Google. Set `VITE_EMAIL_LOGIN=on` to bring back email and password, once Supabase can send email to everyone |
| Picture for shared links | `public/og.png`, drawn by `node scripts/og.mjs`. Its address is in the head of `index.html` and the pages in `public/` |
| Privacy, cookies and terms | `public/*.html` |
| Database table and rules for Supabase | `supabase/setup.sql` |

## Checks

`npm test` runs every example, model answer and expected mistake on real PostgreSQL and real Python. MySQL lessons run on our practice engine and on real MariaDB, and both must give the same answer. MariaDB is only used for tests and is not shipped, because its license (GPL-2.0) and its browser requirements would limit where the app can run. A lesson with a wrong answer key fails.

`COURSE=python-1 node test/play.mjs` plays a whole course in a browser. Build first and keep `npx vite preview --port 4173` running. It needs Playwright.

## Fonts and photos

Gabarito, Figtree and JetBrains Mono, all under the SIL Open Font License 1.1, which allows commercial use. The files are bundled with the app. The photos come from Unsplash, whose license also allows commercial use.
