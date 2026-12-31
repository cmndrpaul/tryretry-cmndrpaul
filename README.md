# Caret

Interactive coding courses that run in the browser. Phase 1 has the full lesson player and **Introduction to SQL** (18 lessons, two projects and a certificate). In the last project the learner designs, builds and downloads a relational database.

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
| App name | `src/brand.ts` |
| Lessons | `src/content/sql-1/` |
| Course and career lists | `src/content/catalog.ts` |
| Practice databases | `src/content/sql-1/schema.ts` (café), `library.ts` (library) |
| Answer checking and explanations | `src/engine/grade.ts` |
| Photos and their sources | `src/photos/` |
| Saved progress | `src/lib/progress.ts` |

## Checks

`npm test` runs every example, model answer and expected mistake against a real PostgreSQL engine. A lesson with a wrong answer key fails.

`node test/play.mjs` plays the whole course in a browser. Build first and keep `npx vite preview --port 4173` running. It needs Playwright.

## Fonts and photos

Gabarito, Figtree and JetBrains Mono, all under the SIL Open Font License 1.1, which allows commercial use. The files are bundled with the app. The photos come from Unsplash, whose license also allows commercial use.
