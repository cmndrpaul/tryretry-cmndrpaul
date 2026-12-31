import type { Db } from '../db.ts'
import { accents, commonWords, items, json, weighted } from './data.ts'

const lit = (s: string) => `'${s.replace(/'/g, "''")}'`

/** The parts of the final project, each one a model answer. */
export const table = `CREATE TABLE products (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price > 0),
  description text NOT NULL DEFAULT '',
  attrs jsonb NOT NULL DEFAULT '{}'
    CHECK (jsonb_typeof(attrs) = 'object')
);`

export const column = weighted.replaceAll("'english'", "'shop_english'")

const clean = (attrs: (typeof items)[number]['attrs']) => Object.fromEntries(Object.entries(attrs).filter(([, v]) => v !== null).map(([k, v]) => [k, k === 'length_m' ? Number(v) : v]))
/** The whole catalogue, clean this time: a cable length is a number, and unknown colors are left out. */
export const stock = `INSERT INTO products (name, category, price, description, attrs) VALUES
${items.map((p) => `(${lit(p.name)}, ${lit(p.category)}, ${p.price},\n  ${lit(p.text)},\n  ${lit(json(clean(p.attrs)))})`).join(',\n')};`

export const indexes = `CREATE INDEX products_search_idx
  ON products USING gin (search);
CREATE INDEX products_attrs_idx
  ON products USING gin (attrs jsonb_path_ops);
CREATE INDEX products_shelf_idx
  ON products (category, price);`

export const synonymTable = `CREATE TABLE synonyms (
  word text PRIMARY KEY,
  means text NOT NULL
);
INSERT INTO synonyms VALUES
  ('uke', 'ukulele'), ('mic', 'microphone'),
  ('amp', 'amplifier'), ('headset', 'headphones');`

export const searchQuery = `CREATE FUNCTION search_query(typed text)
RETURNS tsquery
LANGUAGE sql STABLE AS $$
  SELECT ts_rewrite(
    websearch_to_tsquery('shop_english', typed),
    'SELECT to_tsquery(''shop_english'', word),
            to_tsquery(''shop_english'', means)
     FROM synonyms'
  );
$$;`

export const match = `CREATE FUNCTION match_products(
  typed text,
  in_category text DEFAULT NULL,
  max_price numeric DEFAULT NULL,
  wanted jsonb DEFAULT '{}'
)
RETURNS TABLE (id int, rank numeric)
LANGUAGE sql STABLE AS $$
  SELECT p.id, hits.rank
  FROM (
    SELECT s.id, ROUND(ts_rank(s.search, q)::numeric, 4) AS rank
    FROM products s, search_query(typed) AS q
    WHERE s.search @@ q
    UNION ALL
    SELECT s.id, 0
    FROM products s, search_query(typed) AS q
    WHERE numnode(q) = 0
  ) AS hits
  JOIN products p ON p.id = hits.id
  WHERE (in_category IS NULL OR p.category = in_category)
    AND (max_price IS NULL OR p.price <= max_price)
    AND p.attrs @> wanted;
$$;`

export const page = `CREATE FUNCTION search_page(
  typed text,
  in_category text DEFAULT NULL,
  max_price numeric DEFAULT NULL,
  wanted jsonb DEFAULT '{}',
  after_rank numeric DEFAULT NULL,
  after_id int DEFAULT NULL
)
RETURNS TABLE (id int, name text, price numeric,
  rank numeric, snippet text)
LANGUAGE sql STABLE AS $$
  SELECT p.id, p.name, p.price, m.rank,
    ts_headline('shop_english', p.description,
      search_query(typed), 'StartSel=[[, StopSel=]]')
  FROM match_products(typed, in_category, max_price, wanted) AS m
  JOIN products p ON p.id = m.id
  WHERE after_rank IS NULL
    OR m.rank < after_rank
    OR (m.rank = after_rank AND p.id > after_id)
  ORDER BY m.rank DESC, p.id
  LIMIT 5;
$$;`

export const facets = `CREATE FUNCTION search_facets(
  typed text,
  in_category text DEFAULT NULL,
  max_price numeric DEFAULT NULL,
  wanted jsonb DEFAULT '{}'
)
RETURNS TABLE (facet text, value text, products bigint)
LANGUAGE sql STABLE AS $$
  SELECT 'category', p.category, COUNT(*)
  FROM match_products(typed, NULL, max_price, wanted) AS m
  JOIN products p ON p.id = m.id
  GROUP BY p.category
  UNION ALL
  SELECT 'price',
    CASE WHEN p.price < 5000 THEN 'under 5000'
      WHEN p.price < 15000 THEN '5000 to 15000'
      ELSE '15000 and more' END,
    COUNT(*)
  FROM match_products(typed, in_category, NULL, wanted) AS m
  JOIN products p ON p.id = m.id
  GROUP BY 2;
$$;`

export const wordList = `CREATE EXTENSION pg_trgm;

CREATE MATERIALIZED VIEW search_words AS
SELECT word, ndoc AS products
FROM ts_stat($$
  SELECT to_tsvector('simple',
    public.unaccent(name || ' ' || description))
  FROM public.products
$$)
WHERE length(word) >= 3;

CREATE INDEX search_words_idx
  ON search_words USING gin (word gin_trgm_ops);`

export const meant = `CREATE FUNCTION did_you_mean(typed text)
RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT string_agg(COALESCE(
      (SELECT w.word FROM search_words w
       WHERE w.word % t.word
       ORDER BY similarity(w.word, t.word) DESC,
         w.products DESC, w.word
       LIMIT 1),
      t.word), ' ' ORDER BY t.place)
  FROM regexp_split_to_table(
    lower(unaccent(trim(typed))), ' +'
  ) WITH ORDINALITY AS t (word, place);
$$;`

export const suggest = `CREATE FUNCTION suggest(typed text)
RETURNS TABLE (id int, name text)
LANGUAGE sql STABLE AS $$
  SELECT p.id, p.name
  FROM products p
  WHERE typed <> ''
    AND to_tsvector('simple', unaccent(p.name))
      @@ to_tsquery('simple',
        quote_literal(unaccent(typed)) || ':*')
  ORDER BY p.name
  LIMIT 5;
$$;`

export const answer = `CREATE FUNCTION search_json(
  typed text,
  in_category text DEFAULT NULL,
  max_price numeric DEFAULT NULL,
  wanted jsonb DEFAULT '{}',
  after_rank numeric DEFAULT NULL,
  after_id int DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object(
    'total', total,
    'did_you_mean',
      CASE WHEN total = 0
        THEN NULLIF(did_you_mean(typed), lower(typed)) END,
    'items', (
      SELECT COALESCE(jsonb_agg(to_jsonb(i)
        ORDER BY i.rank DESC, i.id), '[]')
      FROM search_page(typed, in_category, max_price,
        wanted, after_rank, after_id) AS i),
    'categories', (
      SELECT COALESCE(jsonb_object_agg(value, products), '{}')
      FROM search_facets(typed, in_category, max_price, wanted)
      WHERE facet = 'category')
  )
  FROM (
    SELECT COUNT(*) AS total
    FROM match_products(typed, in_category, max_price, wanted)
  ) AS found;
$$;`

const all = [table, accents, column, stock, indexes, synonymTable, searchQuery, match, page, facets, wordList, meant, suggest, answer]
/** The finished project, for the last exercises. */
export const finished: Db = { data: {
  products: { cols: ['id', 'name', 'category', 'price', 'description', 'attrs'], types: [], rows: items.map((p, i) => [i + 1, p.name, p.category, p.price, p.text, json(clean(p.attrs))]) },
  synonyms: { cols: ['word', 'means'], types: [], rows: [['uke', 'ukulele'], ['mic', 'microphone'], ['amp', 'amplifier'], ['headset', 'headphones']] },
  search_words: commonWords }, tables: { products: ['id', 'name', 'category', 'price', 'description', 'attrs', 'search'], synonyms: ['word', 'means'], search_words: ['word', 'products'] }, seed: all.join('\n') }
