import { makeDb, type Data, type Db } from '../db.ts'

type Json = string | number | boolean | null | Json[] | { [k: string]: Json }
/** Writes JSON the way PostgreSQL shows a jsonb value: short keys first, with spaces. */
export const json = (v: Json): string => Array.isArray(v) ? `[${v.map(json).join(', ')}]` : v !== null && typeof v === 'object'
  ? `{${Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map((k) => `"${k}": ${json(v[k])}`).join(', ')}}` : JSON.stringify(v)
const list = (tags: string[]) => `{${tags.map((t) => (/[\s,]/.test(t) ? `"${t}"` : t)).join(',')}}`

/** A music shop in Cebu that also sells online. Products, brands and people are made up. */
type Item = { name: string; brand: string; category: string; price: number; attrs: { [k: string]: Json }; tags: string[]; text: string }
export const items: Item[] = [
  { name: 'Marabel D-20 Acoustic Guitar', brand: 'Marabel', category: 'Guitars', price: 12500, attrs: { strings: 6, top: 'spruce', pickup: false, weight_kg: 2.1 }, tags: ['acoustic', 'beginner'], text: 'Warm, full sound for strumming and singing. Solid spruce top.' },
  { name: 'Marabel D-20E Acoustic Guitar', brand: 'Marabel', category: 'Guitars', price: 15900, attrs: { strings: 6, top: 'spruce', pickup: true, weight_kg: 2.3 }, tags: ['acoustic', 'stage'], text: 'The D-20 with a built-in pickup. Plug into an amplifier and play on stage.' },
  { name: 'Marabel T-12 Acoustic Guitar', brand: 'Marabel', category: 'Guitars', price: 18900, attrs: { strings: 12, top: 'mahogany', pickup: true, weight_kg: 2.6 }, tags: ['acoustic', 'stage'], text: 'Twelve strings for a bright, shimmering sound. With pickup and tuner.' },
  { name: 'Duyan Classical Guitar 3/4', brand: 'Duyan', category: 'Guitars', price: 6800, attrs: { strings: 6, pickup: false, color: null, weight_kg: 1.6 }, tags: ['acoustic', 'beginner', 'kids'], text: 'Small guitar with nylon strings, for players from 7 to 11 years.' },
  { name: 'Hollis Jet Electric Guitar', brand: 'Hollis', category: 'Guitars', price: 21500, attrs: { strings: 6, color: 'red', weight_kg: 3.5 }, tags: ['electric', 'stage'], text: 'Slim neck and two pickups. Needs an amplifier to be heard.' },
  { name: 'Hollis Deep Four Bass Guitar', brand: 'Hollis', category: 'Guitars', price: 19800, attrs: { strings: 4, color: 'black', weight_kg: 4.1 }, tags: ['electric', 'stage'], text: 'Four heavy strings and a deep, round sound. The ground under every band.' },
  { name: 'Duyan Concert Ukulele', brand: 'Duyan', category: 'Ukuleles', price: 3200, attrs: { strings: 4, pickup: false, weight_kg: 0.6 }, tags: ['acoustic', 'travel'], text: 'A sweet, clear sound, in a comfortable size for adults. Nylon strings.' },
  { name: 'Duyan Soprano Ukulele Set', brand: 'Duyan', category: 'Ukuleles', price: 1950, attrs: { strings: 4, weight_kg: 0.9, includes: ['bag', 'tuner', 'spare strings'] }, tags: ['acoustic', 'beginner', 'kids', 'travel'], text: 'Everything to begin with: ukulele, bag, tuner and spare strings.' },
  { name: 'Ostrova P-88 Digital Piano', brand: 'Ostrova', category: 'Keyboards', price: 38500, attrs: { keys: 88, weighted: true, power: { volts: 12, watts: 24 }, weight_kg: 11.4, includes: ['stand', 'pedal'] }, tags: ['electric', 'quiet'], text: 'Weighted keys that feel like a real piano. Practice at night with headphones.' },
  { name: 'Ostrova K-61 Keyboard', brand: 'Ostrova', category: 'Keyboards', price: 9900, attrs: { keys: 61, weighted: false, power: { volts: 9, watts: 12 }, color: null, weight_kg: 4.4 }, tags: ['electric', 'beginner'], text: 'Light, with 61 keys, 300 sounds and speakers. Runs on batteries too.' },
  { name: 'Ostrova Mini 25 Controller', brand: 'Ostrova', category: 'Keyboards', price: 4500, attrs: { keys: 25, weighted: false, power: { volts: 5, watts: 2 }, weight_kg: 0.7 }, tags: ['electric', 'studio', 'travel'], text: 'Small keyboard that plays the instruments in your computer. Fits in a backpack.' },
  { name: 'Silang Cajón', brand: 'Silang', category: 'Drums', price: 5400, attrs: { wood: 'birch', weight_kg: 4.8, includes: ['bag'] }, tags: ['acoustic', 'travel'], text: 'Sit on it and play it. A wooden box drum for small stages and street music.' },
  { name: 'Silang Five-Piece Drum Kit', brand: 'Silang', category: 'Drums', price: 28900, attrs: { pieces: 5, weight_kg: 31.5, includes: ['stool', 'pedal', 'cymbals'] }, tags: ['acoustic', 'stage'], text: 'Complete kit with stool, pedal and cymbals. Loud, so tell your neighbors.' },
  { name: 'Corvina V7 Microphone', brand: 'Corvina', category: 'Microphones', price: 4900, attrs: { connector: 'XLR', weight_kg: 0.3, includes: ['bag', 'clip'] }, tags: ['stage'], text: 'Singers love it. Keeps out the noise of a loud stage.' },
  { name: 'Corvina USB Microphone', brand: 'Corvina', category: 'Microphones', price: 5600, attrs: { connector: 'USB', weight_kg: 0.5, includes: [] }, tags: ['studio'], text: 'Connect it to your computer and record songs, lessons and podcasts.' },
  { name: 'Corvina Cable 10 m', brand: 'Corvina', category: 'Accessories', price: 690, attrs: { connector: 'XLR', length_m: '10' }, tags: ['stage'], text: 'Long microphone cable with strong metal plugs.' },
  { name: 'Corvina Cable 3 m', brand: 'Corvina', category: 'Accessories', price: 350, attrs: { connector: 'XLR', length_m: 3 }, tags: ['studio'], text: 'Short microphone cable for the desk.' },
  { name: 'Duyan Nylon Strings', brand: 'Duyan', category: 'Accessories', price: 420, attrs: { strings: 6, weight_kg: 0.1 }, tags: ['acoustic'], text: 'Six soft strings for a classical guitar.' },
  { name: 'Ostrova Studio Headphones', brand: 'Ostrova', category: 'Accessories', price: 3400, attrs: { color: 'black', length_m: 3, weight_kg: 0.3 }, tags: ['quiet', 'studio'], text: 'Closed headphones for late practice and clean recordings.' },
  { name: 'Hollis Room 10 Amplifier', brand: 'Hollis', category: 'Accessories', price: 6200, attrs: { color: 'black', power: { volts: 220, watts: 10 }, weight_kg: 5.2 }, tags: ['electric', 'quiet'], text: 'Small amplifier for guitar and bass, with a plug for headphones.' },
  { name: 'Silang Practice Pad', brand: 'Silang', category: 'Drums', price: 1250, attrs: { color: 'gray', weight_kg: 0.8 }, tags: ['beginner', 'quiet'], text: 'Quiet rubber pad, for drumming while others sleep.' },
  { name: 'Duyan Señorita Guitar', brand: 'Duyan', category: 'Guitars', price: 8400, attrs: { strings: 6, top: 'cedar', pickup: false, weight_kg: 1.4 }, tags: ['acoustic', 'travel'], text: 'A slim guitar in the old Spanish style, light enough for any trip.' },
]
const id = 'int GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY'
const next = (t: string, n: number) => `ALTER TABLE ${t} ALTER COLUMN id RESTART WITH ${n + 1};`
const plus = (db: Db, more: string): Db => ({ ...db, seed: `${db.seed}\n${more}` })

const first = items.slice(0, 17)
const products: Data[string] = { cols: ['id', 'name', 'category', 'price', 'attrs'], types: [id, 'text NOT NULL', 'text NOT NULL', 'numeric(10,2) NOT NULL', "jsonb NOT NULL DEFAULT '{}'"], rows: first.map((p, i) => [i + 1, p.name, p.category, p.price, json(p.attrs)]) }
export const main = plus(makeDb({ products }), next('products', 17))

/** What the website sends: one JSON document for each order. Order 3 has no items, and order 4 has no coupon key. */
const order = (name: string, city: string, lines: [number, number][], rest: { [k: string]: Json }) => json({ customer: { name, city }, items: lines.map(([p, qty]) => ({ product_id: p, qty, price: items[p - 1].price })), ...rest })
const web_orders: Data[string] = { cols: ['id', 'placed_on', 'payload'], types: [id, 'date NOT NULL', 'jsonb NOT NULL'], rows: [
  [1, '2026-02-02', order('Ivy Ramos', 'Cebu', [[7, 1], [17, 2]], { coupon: 'FEB10' })],
  [2, '2026-02-02', order('Dan Uy', 'Davao', [[2, 1]], { coupon: null })],
  [3, '2026-02-03', order('Pia Navarro', 'Cebu', [], { coupon: null })],
  [4, '2026-02-04', order('Ramon Sison', 'Iloilo', [[14, 2], [16, 2]], {})],
  [5, '2026-02-05', order('Ivy Ramos', 'Cebu', [[8, 3]], { coupon: 'FEB10' })] ] }
export const orders = plus(makeDb({ web_orders, products }), `${next('web_orders', 5)}\n${next('products', 17)}`)

/** The same products with a list of tags. */
export const tagged = plus(makeDb({ products: { cols: ['id', 'name', 'price', 'tags'], types: [id, 'text NOT NULL', 'numeric(10,2) NOT NULL', "text[] NOT NULL DEFAULT '{}'"], rows: first.map((p, i) => [i + 1, p.name, p.price, list(p.tags)]) } }), next('products', 17))

/** 20,000 sales of the last two years, worked out by formulas so they are the same on every run. The table a learner sees holds the first ones only. */
const salesSeed = `CREATE TABLE sales (id int PRIMARY KEY, receipt text NOT NULL, email text NOT NULL, shop text NOT NULL, sold_on date NOT NULL, amount numeric(10,2) NOT NULL, status text NOT NULL);
INSERT INTO sales SELECT g, 'R-' || (100000 + g), 'buyer' || (g * 7919 % 4000 + 1) || '@example.com', (ARRAY['Cebu', 'Davao', 'Iloilo', 'Online'])[1 + (g * 31 + g / 7) % 4],
  date '2024-01-01' + g / 28, 200 + g * 79 % 3001 * 10, CASE WHEN g % 200 = 0 THEN 'waiting' WHEN g % 40 = 3 THEN 'returned' ELSE 'done' END FROM generate_series(1, 20000) g;
ANALYZE sales;`
const day = (n: number) => new Date(Date.UTC(2024, 0, 1 + n)).toISOString().slice(0, 10)
const saleRow = (g: number) => [g, `R-${100000 + g}`, `buyer${g * 7919 % 4000 + 1}@example.com`, ['Cebu', 'Davao', 'Iloilo', 'Online'][(g * 31 + Math.floor(g / 7)) % 4], day(Math.floor(g / 28)), 200 + g * 79 % 3001 * 10, g % 200 === 0 ? 'waiting' : g % 40 === 3 ? 'returned' : 'done']
const sales: Data[string] = { cols: ['id', 'receipt', 'email', 'shop', 'sold_on', 'amount', 'status'], types: [], rows: Array.from({ length: 12 }, (_, i) => saleRow(i + 1)) }
export const big: Db = { data: { sales }, tables: { sales: sales.cols }, seed: salesSeed }

/** 8,000 second-hand instruments that customers sell through the shop. */
const words = { brand: ['Marabel', 'Hollis', 'Duyan', 'Ostrova', 'Silang', 'Corvina', 'Belmonte', 'Tarsis', 'Lantaw', 'Kestrel'], kind: ['acoustic guitar', 'electric guitar', 'bass guitar', 'concert ukulele', 'digital piano', 'keyboard', 'drum kit', 'cajon', 'violin', 'saxophone', 'trumpet', 'flute', 'amplifier'], color: ['black', 'red', 'natural', 'white', 'sunburst', 'blue', 'green'], city: ['Cebu', 'Davao', 'Iloilo', 'Bacolod', 'Tacloban'] }
const pick = (l: string[], g: string) => `(ARRAY[${l.map((x) => `'${x}'`).join(', ')}])[1 + ${g} % ${l.length}]`
const marketSeed = `CREATE TABLE listings (id int PRIMARY KEY, title text NOT NULL, city text NOT NULL, price int NOT NULL, listed_on date NOT NULL, attrs jsonb NOT NULL, tags text[] NOT NULL);
INSERT INTO listings SELECT g, ${pick(words.brand, 'g * 7')} || ' ' || ${pick(words.kind, 'g * 5')} || ' no. ' || g, ${pick(words.city, 'g * 3')}, 500 + g * 37 % 500 * 50, date '2025-06-01' + g / 40,
  jsonb_build_object('color', ${pick(words.color, 'g * 3')}, 'year', 1970 + g * 11 % 54, 'left_handed', g % 90 = 0), CASE WHEN g % 150 = 0 THEN '{rare,vintage}' WHEN g % 20 = 0 THEN '{vintage}' WHEN g % 3 = 0 THEN '{repaired}' ELSE '{}' END::text[] FROM generate_series(1, 8000) g;
ANALYZE listings;`
const at = (l: string[], n: number) => l[n % l.length]
const listings: Data[string] = { cols: ['id', 'title', 'city', 'price', 'listed_on', 'attrs', 'tags'], types: [], rows: Array.from({ length: 12 }, (_, i) => i + 1).map((g) => [g, `${at(words.brand, g * 7)} ${at(words.kind, g * 5)} no. ${g}`, at(words.city, g * 3), 500 + g * 37 % 500 * 50, new Date(Date.UTC(2025, 5, 1 + Math.floor(g / 40))).toISOString().slice(0, 10), json({ color: at(words.color, g * 3), year: 1970 + g * 11 % 54, left_handed: g % 90 === 0 }), g % 3 ? '{}' : '{repaired}']) }
export const market: Db = { data: { listings }, tables: { listings: listings.cols }, seed: marketSeed }
/** The same, with the extension for typing mistakes. */
export const fuzzy: Db = plus(market, 'CREATE EXTENSION pg_trgm;')

/** The catalogue with descriptions, for the lessons about search. */
const catalog: Data = {
  products: { cols: ['id', 'name', 'category', 'price', 'description'], types: [id, 'text NOT NULL', 'text NOT NULL', 'numeric(10,2) NOT NULL', 'text NOT NULL'], rows: items.map((p, i) => [i + 1, p.name, p.category, p.price, p.text]) } }
export const shop = plus(makeDb(catalog), next('products', items.length))
const seen = (db: Db): Db => ({ ...db, tables: { ...db.tables, products: [...db.tables.products, 'search'] } })
/** The catalogue with a column of search words. */
export const searchable = seen(plus(shop, `ALTER TABLE products ADD COLUMN search tsvector
  GENERATED ALWAYS AS (to_tsvector('english', name || ' ' || description)) STORED;`))
/** The same, but a word in the name counts more than one in the description. */
export const weighted = `ALTER TABLE products
  ADD COLUMN search tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', name), 'A') ||
    setweight(to_tsvector('english', category), 'B') ||
    setweight(to_tsvector('english', description), 'C')
  ) STORED;`
export const ranked = seen(plus(shop, weighted))
/** A search that knows accents, synonyms and all the words of the shop. */
export const accents = `CREATE EXTENSION unaccent;

CREATE TEXT SEARCH CONFIGURATION shop_english (COPY = english);
ALTER TEXT SEARCH CONFIGURATION shop_english
  ALTER MAPPING FOR hword, hword_part, word
  WITH unaccent, english_stem;`
const pairs = [['amp', 'amplifier'], ['headset', 'headphones'], ['mic', 'microphone'], ['uke', 'ukulele']]
const smartSeed = `CREATE EXTENSION pg_trgm;
${accents}
${weighted.replaceAll("'english'", "'shop_english'")}
CREATE TABLE synonyms (word text PRIMARY KEY, means text NOT NULL);
INSERT INTO synonyms VALUES ${pairs.map(([a, b]) => `('${a}', '${b}')`).join(', ')};
CREATE TABLE search_words AS SELECT word, ndoc AS products FROM ts_stat($$ SELECT to_tsvector('simple', unaccent(name || ' ' || description)) FROM products $$) WHERE length(word) >= 3 AND word !~ '[0-9]';
ALTER TABLE search_words ADD PRIMARY KEY (word);`
/** What a learner sees of the word list: the most common ones. */
export const commonWords: Data[string] = { cols: ['word', 'products'], types: [], rows: [['and', 12], ['for', 11], ['guitar', 9], ['with', 9], ['strings', 6], ['the', 6], ['duyan', 5], ['corvina', 4], ['microphone', 4], ['ostrova', 4]] }
export const smart: Db = { ...seen(plus(shop, smartSeed)), data: { ...shop.data, synonyms: { cols: ['word', 'means'], types: [], rows: pairs }, search_words: commonWords } }
smart.tables = { ...smart.tables, synonyms: ['word', 'means'], search_words: ['word', 'products'] }

/** Changes one thing in a model answer, to make a believable wrong one. */
export const swap = (sql: string, from: string, to: string) => { if (!sql.includes(from)) throw new Error(`Not in the model answer: ${from}`); return sql.replace(from, to) }

/** A hidden test: can an index answer this query? The tables of the course are small, so reading the whole table is switched off first. */
export const byIndex = (query: string) => `SET enable_seqscan = off;
CREATE FUNCTION hidden_by_index(q text) RETURNS boolean LANGUAGE plpgsql AS $f$
DECLARE line text;
BEGIN
  FOR line IN EXECUTE 'EXPLAIN (COSTS OFF) ' || q LOOP
    IF line LIKE '%Index Cond%' THEN RETURN true; END IF;
  END LOOP;
  RETURN false;
END;
$f$;
SELECT hidden_by_index($q$${query}$q$) AS uses_an_index`
