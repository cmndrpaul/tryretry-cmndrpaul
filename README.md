# Caret

Interactive coding courses that run in the browser. Phase 1 has the full lesson player and **Introduction to SQL** (12 lessons, a final project and a certificate).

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
| Answer checking and explanations | `src/engine/grade.ts` |
| Saved progress | `src/lib/progress.ts` |

## Checks

`npm test` runs every example, model answer and expected mistake against a real PostgreSQL engine. A lesson with a wrong answer key fails.

`node test/play.mjs` plays the whole course in a browser. Build first and keep `npx vite preview --port 4173` running. It needs Playwright.

## Fonts

JetBrains Mono and IBM Plex Sans, both under the SIL Open Font License 1.1, which allows commercial use. The files are bundled with the app.
