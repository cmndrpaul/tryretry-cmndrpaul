import { expect, test } from 'vitest'
import { big, main, market, orders, shop, smart, tagged } from '../../src/content/postgresql-3/data.ts'
import { finished } from '../../src/content/postgresql-3/store.ts'
import { explainError } from '../../src/engine/grade.ts'
import { runIn, tableOf } from '../harness.ts'

test('the tables a learner sees hold what the database holds', async () => {
  for (const db of [main, orders, tagged, shop, big, market, finished]) for (const [t, d] of Object.entries(db.data)) if (d.cols.includes('id')) {
    const q = `SELECT ${d.cols.join(', ')} FROM ${t} ORDER BY id LIMIT ${d.rows.length}`
    expect(tableOf(await runIn('postgres', db.seed, q), q).rows.map((r) => r.map((v) => (v !== null && /^\d+\.\d+$/.test(v) ? String(+v) : v))), t).toEqual(d.rows.map((r) => r.map((v) => (v === null ? null : String(v)))))
  }
}, 60_000)

test('the word list shows the most common words', async () => {
  for (const db of [smart, finished]) {
    const q = 'SELECT word, products FROM search_words ORDER BY products DESC, word LIMIT 10', d = db.data.search_words
    expect(tableOf(await runIn('postgres', db.seed, q), q).rows).toEqual(d.rows.map((r) => r.map(String)))
  }
}, 60_000)

test('errors with JSON, lists, indexes and search are explained', async () => {
  for (const [sql, title] of [
    ["SELECT attrs->>'power'->>'watts' FROM products", /arrow after plain text/], ["SELECT attrs->'top' = 'spruce' FROM products", /not valid JSON/], ["SELECT attrs @> '{top: 1}' FROM products", /not valid JSON/],
    ["SELECT attrs->>'weight_kg'::numeric FROM products", /Brackets are missing/], ["SELECT 'a' = '{a,b}'::text[]", /not a list/], ["SELECT jsonb_array_elements(attrs) FROM products", /not a JSON list/], ["SELECT jsonb_array_length(attrs->'power') FROM products", /not a JSON list/],
    ["SELECT attrs @? '$.a ? (@ > ' FROM products", /path does not add up/], ["SELECT to_tsquery('english', 'bass guitar')", /not a search query/], ["CREATE INDEX a ON products (attrs->>'top')", /own brackets/], ['CREATE INDEX a ON products USING gin (name)', /GIN does not know/],
    ["SELECT similarity('a', 'b')", /extension is missing/], ["SELECT unaccent('a')", /extension is missing/], ['CREATE EXTENSION pgtrgm', /No extension called pgtrgm/], ['CREATE TABLE a (n text, s tsvector GENERATED ALWAYS AS (to_tsvector(n)) STORED)', /Which language/], ['SELECT * FROM products WHERE id = \'x\'', /number belongs/],
  ] as const) { const r = await runIn('postgres', main.seed, sql); expect(r.ok, sql).toBe(false); if (!r.ok) expect(explainError(r.error, sql, main.tables).title, sql).toMatch(title) }
}, 60_000)
