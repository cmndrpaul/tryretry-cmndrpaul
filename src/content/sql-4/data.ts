import { makeDb, type Data, type Db } from '../db.ts'

/** Tejo Pay, a made-up company from Lisbon with a wallet app. Amounts are whole euros. Every row is worked out from its number, so each run gives the same data. */
const pick = (list: string[], n: string) => `(ARRAY[${list.map((x) => `'${x}'`).join(', ')}])[${n}]`
const first = ['Ana', 'Rui', 'Marta', 'Diego', 'Sofia', 'Tiago', 'Elena', 'Nuno', 'Carla', 'Javier', 'Ines', 'Pedro', 'Lucia', 'Hugo', 'Beatriz', 'Omar', 'Clara', 'Miguel', 'Yara', 'Andre', 'Paula', 'Bruno', 'Irene', 'Luis', 'Teresa', 'Karim', 'Joana', 'Mateo', 'Vera', 'Filipe', 'Nadia', 'Jorge', 'Alba', 'Simao', 'Rosa', 'Emil', 'Laura', 'Duarte', 'Noor', 'Ivan']
const last = ['Almeida', 'Costa', 'Ferreira', 'Garcia', 'Moreau', 'Ribeiro', 'Santos', 'Vidal', 'Pinto', 'Navarro', 'Carvalho', 'Rocha', 'Molina', 'Teixeira', 'Lopes', 'Haddad', 'Marques', 'Ortega', 'Cunha', 'Barros', 'Nogueira', 'Serrano', 'Fonseca', 'Matos', 'Iglesias', 'Tavares', 'Correia', 'Prieto', 'Antunes', 'Reis', 'Campos', 'Duran', 'Melo', 'Simoes', 'Vargas', 'Freitas', 'Pires', 'Castro', 'Neves', 'Romero', 'Azevedo', 'Cardoso', 'Blanco', 'Leal', 'Monteiro', 'Soler', 'Guerra', 'Faria', 'Batista', 'Cruz']
/** 2000 different names: 40 first names times 50 last names. */
export const nameOf = (n: string) => `${pick(first, `(${n} - 1) % 40 + 1`)} || ' ' ||\n    ${pick(last, `((${n} - 1) / 40 + ${n} - 1) % 50 + 1`)}`

const shops: [string, string][] = [['Mercado Azul', 'groceries'], ['Padaria Sol', 'food'], ['Metro Norte', 'travel'], ['Livros do Rio', 'books'], ['Farmacia Luz', 'health'], ['Volta Bikes', 'travel'], ['Casa Verde', 'home'], ['Cine Estrela', 'leisure'], ['Ponto Telecom', 'phone'], ['Tapas Olmo', 'food'], ['Ginasio Forte', 'leisure'], ['Moda Lume', 'clothes'], ['Oficina Silva', 'cars'], ['Flores da Ana', 'home'], ['Electro Norte', 'electronics'], ['Hotel Miradouro', 'travel'], ['Pet Amigo', 'pets'], ['Taxi Capital', 'travel'], ['Sapatos Pina', 'clothes'], ['Joias Real', 'jewellery']]
const merchants = { cols: ['id', 'name', 'kind'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL'], rows: shops.map(([n, k], i) => [i + 1, n, k]) }
export const wallet = `CREATE TABLE merchants (id int PRIMARY KEY, name text NOT NULL, kind text NOT NULL);
INSERT INTO merchants VALUES ${merchants.rows.map((r) => `(${r[0]}, '${r[1]}', '${r[2]}')`).join(', ')};
CREATE TABLE accounts (id int PRIMARY KEY, name text NOT NULL, email text NOT NULL, city text NOT NULL, country text NOT NULL, opened_on date NOT NULL);
INSERT INTO accounts
SELECT n, a.name, LOWER(REPLACE(a.name, ' ', '.')) || '@example.com', c.city, c.country, DATE '2024-01-01' + (n * 37) % 720
FROM generate_series(1, 2000) n
CROSS JOIN LATERAL (SELECT ${nameOf('n')} AS name) a
JOIN (VALUES (0, 'Lisbon', 'Portugal'), (1, 'Lisbon', 'Portugal'), (2, 'Lisbon', 'Portugal'), (3, 'Porto', 'Portugal'), (4, 'Porto', 'Portugal'), (5, 'Braga', 'Portugal'), (6, 'Faro', 'Portugal'), (7, 'Madrid', 'Spain'), (8, 'Madrid', 'Spain'), (9, 'Seville', 'Spain')) c (k, city, country) ON c.k = (n * 7 + n / 10) % 10;
CREATE TABLE payments (id int PRIMARY KEY, account_id int NOT NULL, merchant_id int NOT NULL, amount int NOT NULL, status text NOT NULL, paid_at timestamp NOT NULL, reference text NOT NULL);
INSERT INTO payments
SELECT n, (n * 7919) % 1900 + 1, CASE WHEN (n + n / 1900) % 5 < 2 THEN 1 ELSE (n * 31 + n / 19) % 19 + 2 END, 3 + (n * 7 + n / 13) % 90 + CASE WHEN n % 47 = 0 THEN 400 ELSE 0 END,
  CASE WHEN n % 200 = 7 THEN 'failed' WHEN n % 40 = 3 THEN 'refunded' ELSE 'done' END,
  TIMESTAMP '2026-01-01 00:00' + n * INTERVAL '5 minutes', 'TP-' || LPAD(((n * 7717::bigint) % 1000003)::text, 7, '0')
FROM generate_series(1, 24000) n;
ANALYZE merchants, accounts, payments;`

/** The big tables show only their first rows. A test compares them with the real ones. */
const big: Data = {
  payments: { cols: ['id', 'account_id', 'merchant_id', 'amount', 'status', 'paid_at', 'reference'], types: ['int', 'int', 'int', 'int', 'text', 'timestamp', 'text'], note: 'The first 8 of 24,000 rows, one payment every 5 minutes. Amounts are whole euros.', rows: [
    [1, 320, 1, 10, 'done', '2026-01-01 00:05:00', 'TP-0007717'], [2, 639, 7, 17, 'done', '2026-01-01 00:10:00', 'TP-0015434'], [3, 958, 19, 24, 'refunded', '2026-01-01 00:15:00', 'TP-0023151'], [4, 1277, 12, 31, 'done', '2026-01-01 00:20:00', 'TP-0030868'],
    [5, 1596, 1, 38, 'done', '2026-01-01 00:25:00', 'TP-0038585'], [6, 15, 1, 45, 'done', '2026-01-01 00:30:00', 'TP-0046302'], [7, 334, 10, 52, 'failed', '2026-01-01 00:35:00', 'TP-0054019'], [8, 653, 3, 59, 'done', '2026-01-01 00:40:00', 'TP-0061736'] ] },
  accounts: { cols: ['id', 'name', 'email', 'city', 'country', 'opened_on'], types: ['int', 'text', 'text', 'text', 'text', 'date'], note: 'The first 6 of 2,000 rows.', rows: [
    [1, 'Ana Almeida', 'ana.almeida@example.com', 'Madrid', 'Spain', '2024-02-07'], [2, 'Rui Costa', 'rui.costa@example.com', 'Porto', 'Portugal', '2024-03-15'], [3, 'Marta Ferreira', 'marta.ferreira@example.com', 'Lisbon', 'Portugal', '2024-04-21'],
    [4, 'Diego Garcia', 'diego.garcia@example.com', 'Madrid', 'Spain', '2024-05-28'], [5, 'Sofia Moreau', 'sofia.moreau@example.com', 'Braga', 'Portugal', '2024-07-04'], [6, 'Tiago Ribeiro', 'tiago.ribeiro@example.com', 'Lisbon', 'Portugal', '2024-08-10'] ] },
  merchants,
}
const colsOf = (d: Data) => Object.fromEntries(Object.entries(d).map(([t, x]) => [t, x.cols]))
/** The wallet with something more made on top, such as indexes or a summary. */
const withMore = (more = '', extra: Data = {}): Db => { const data = { ...big, ...extra }; return { data, tables: colsOf(data), seed: `${wallet}\n${more}` } }
export const main = withMore()

/** One row for each day and shop, only payments that are done. */
export const daysTable = `CREATE TABLE merchant_days (day date NOT NULL, merchant_id int NOT NULL, payments int NOT NULL, amount int NOT NULL, PRIMARY KEY (day, merchant_id));
INSERT INTO merchant_days
SELECT paid_at::date, merchant_id, COUNT(*), SUM(amount)
FROM payments WHERE status = 'done' GROUP BY paid_at::date, merchant_id;`
const daysData: Data = { merchant_days: { cols: ['day', 'merchant_id', 'payments', 'amount'], types: ['date', 'int', 'int', 'int'], note: 'The first 5 of 1,680 rows. Only payments with the status done.', rows: [['2026-01-01', 1, 115, 6164], ['2026-01-01', 2, 6, 282], ['2026-01-01', 3, 9, 382], ['2026-01-01', 4, 10, 539], ['2026-01-01', 5, 9, 439]] } }
export const summary = withMore(daysTable, daysData)
/** The same summary, but two of its rows went wrong. */
export const broken = withMore(`${daysTable}\nUPDATE merchant_days SET amount = amount + 100 WHERE day = '2026-02-14' AND merchant_id = 9;\nDELETE FROM merchant_days WHERE day = '2026-03-02' AND merchant_id = 4;`, { merchant_days: { ...daysData.merchant_days, note: daysData.merchant_days.note!.replace('1,680', '1,679') } })

/** Payments arrive in loads. Two of them were made days before they arrived, because a phone was offline. */
export const feed = makeDb({
  feed: { cols: ['id', 'shop', 'amount', 'paid_at', 'loaded_at'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int NOT NULL', 'timestamp NOT NULL', 'timestamp NOT NULL'], rows: [
    [1, 'Padaria Sol', 12, '2026-03-10 08:10', '2026-03-11 02:00'], [2, 'Volta Bikes', 60, '2026-03-10 17:30', '2026-03-11 02:00'], [3, 'Padaria Sol', 9, '2026-03-11 08:05', '2026-03-12 02:00'], [4, 'Cine Estrela', 24, '2026-03-11 21:00', '2026-03-12 02:00'], [5, 'Volta Bikes', 35, '2026-03-12 10:15', '2026-03-13 02:00'],
    [6, 'Padaria Sol', 14, '2026-03-13 08:20', '2026-03-14 02:00'], [7, 'Metro Norte', 40, '2026-03-10 23:40', '2026-03-14 02:00'], [8, 'Cine Estrela', 18, '2026-03-13 20:45', '2026-03-14 02:00'], [9, 'Metro Norte', 22, '2026-03-11 06:50', '2026-03-14 02:00'] ] },
  days: { cols: ['day', 'payments', 'amount'], types: ['date PRIMARY KEY', 'int NOT NULL', 'int NOT NULL'], rows: [['2026-03-10', 2, 72], ['2026-03-11', 2, 33], ['2026-03-12', 1, 35]] },
  progress: { cols: ['job', 'loaded_until'], types: ['text PRIMARY KEY', 'timestamp NOT NULL'], rows: [['days', '2026-03-13 02:00']] },
})

const at = (time: string) => `2026-03-10 ${time}`
/** Unit 5: everything that has a beginning and an end. */
export const time = makeDb({
  outages: { cols: ['id', 'service', 'from_at', 'to_at'], types: ['int PRIMARY KEY', 'text NOT NULL', 'timestamp NOT NULL', 'timestamp NOT NULL'], rows: ([[1, 'cards', '08:00', '10:30'], [2, 'app', '08:45', '09:15'], [3, 'cards', '09:40', '10:00'], [4, 'transfers', '10:20', '11:10'], [5, 'app', '13:00', '13:40'], [6, 'cards', '13:40', '14:05'], [7, 'transfers', '16:00', '16:30'], [8, 'app', '16:10', '16:20']] as [number, string, string, string][]).map(([i, s, a, b]) => [i, s, at(a), at(b)]) },
  chats: { cols: ['id', 'agent', 'started_at', 'ended_at'], types: ['int PRIMARY KEY', 'text NOT NULL', 'timestamp NOT NULL', 'timestamp NOT NULL'], rows: ([[1, 'Vera', '09:00', '09:30'], [2, 'Ivan', '09:10', '09:20'], [3, 'Joana', '09:15', '09:45'], [4, 'Ivan', '09:20', '09:50'], [5, 'Joana', '09:45', '10:10'], [6, 'Vera', '10:30', '10:40'], [7, 'Ivan', '10:35', '10:50']] as [number, string, string, string][]).map(([i, s, a, b]) => [i, s, at(a), at(b)]) },
})
/** A kiosk where people pay cash into their wallet. A row of the kind "count" is money that somebody counted. */
export const cash = makeDb({
  cash_book: { cols: ['id', 'kiosk', 'written_at', 'kind', 'amount'], types: ['int PRIMARY KEY', 'text NOT NULL', 'timestamp NOT NULL', 'text NOT NULL', 'int NOT NULL'], rows: ([[1, 'Rossio', '08:00', 'count', 500], [2, 'Rossio', '09:10', 'in', 120], [3, 'Rossio', '10:25', 'out', 80], [4, 'Rossio', '12:40', 'out', 200], [5, 'Rossio', '13:00', 'count', 330], [6, 'Rossio', '15:15', 'in', 60], [7, 'Rossio', '17:30', 'out', 40], [8, 'Baixa', '08:00', 'count', 200], [9, 'Baixa', '11:20', 'in', 50], [10, 'Baixa', '13:00', 'count', 250], [11, 'Baixa', '16:45', 'out', 90]] as [number, string, string, string, number][]).map(([i, k, t, x, n]) => [i, k, at(t), x, n]) },
  rates: { cols: ['day', 'pounds'], types: ['date PRIMARY KEY', 'numeric(6,4)'], rows: [['2026-03-05', '0.8610'], ['2026-03-06', '0.8595'], ['2026-03-07', null], ['2026-03-08', null], ['2026-03-09', '0.8640'], ['2026-03-10', '0.8652'], ['2026-03-11', null], ['2026-03-12', '0.8633']] },
  logins: { cols: ['id', 'account_id', 'tried_at', 'worked'], types: ['int PRIMARY KEY', 'int NOT NULL', 'timestamp NOT NULL', 'boolean NOT NULL'], rows: ([[1, 11, '08:00', 'true'], [2, 11, '12:10', 'false'], [3, 12, '12:11', 'false'], [4, 11, '12:12', 'false'], [5, 12, '12:12', 'false'], [6, 12, '12:13', 'false'], [7, 11, '12:14', 'true'], [8, 12, '12:15', 'false'], [9, 12, '12:16', 'true'], [10, 13, '18:00', 'true'], [11, 13, '19:30', 'false'], [12, 11, '20:00', 'false']] as [number, number, string, string][]).map(([i, a, t, w]) => [i, a, at(t), w]) },
})
export const ads = makeDb({
  signups: { cols: ['account_id', 'name', 'signed_at', 'first_top_up'], types: ['int PRIMARY KEY', 'text NOT NULL', 'timestamp NOT NULL', 'int NOT NULL'], rows: [[1, 'Alba Molina', '2026-03-06 18:00', 50], [2, 'Hugo Reis', '2026-03-02 12:00', 100], [3, 'Irene Matos', '2026-03-09 09:00', 30], [4, 'Jorge Leal', '2026-03-05 20:00', 200], [5, 'Nadia Soler', '2026-03-07 10:00', 20], [6, 'Pedro Cunha', '2026-03-08 16:00', 40], [7, 'Yara Campos', '2026-03-09 21:00', 80]] },
  visits: { cols: ['id', 'account_id', 'channel', 'seen_at'], types: ['int PRIMARY KEY', 'int NOT NULL', 'text NOT NULL', 'timestamp NOT NULL'], rows: [[1, 3, 'video', '2026-02-10 19:00'], [2, 6, 'video', '2026-02-20 21:00'], [3, 1, 'search', '2026-03-01 08:00'], [4, 4, 'video', '2026-03-01 20:30'], [5, 2, 'friend', '2026-03-02 11:30'], [6, 4, 'video', '2026-03-03 20:00'], [7, 4, 'email', '2026-03-04 09:00'], [8, 4, 'search', '2026-03-04 19:00'], [9, 1, 'email', '2026-03-05 07:30'], [10, 3, 'search', '2026-03-08 22:00'], [11, 7, 'search', '2026-03-08 13:00'], [12, 7, 'email', '2026-03-10 08:00']] },
})

const spent: [number, number[]][] = [[71, [20, 25, 22, 30, 24, 26, 21, 900]], [72, [200, 450, 80, 320, 150, 500, 260, 90]], [73, [15, 15, 15, 15, 15, 15, 18]]]
/** Unit 6: three people with very different habits. */
export const habits = makeDb({ spending: { cols: ['id', 'account_id', 'day', 'amount'], types: ['int PRIMARY KEY', 'int NOT NULL', 'date NOT NULL', 'int NOT NULL'], rows: spent.flatMap(([a, all], k) => all.map((v, i) => [k * 8 + i + 1, a, `2026-03-${String(i + 2).padStart(2, '0')}`, v])) } })
const km: [string, string, number][] = [['Lisbon', 'Porto', 274], ['Lisbon', 'Madrid', 502], ['Lisbon', 'Faro', 217], ['Lisbon', 'Seville', 313], ['Porto', 'Madrid', 423], ['Porto', 'Faro', 464], ['Porto', 'Seville', 477], ['Madrid', 'Faro', 526], ['Madrid', 'Seville', 390], ['Faro', 'Seville', 177]]
export const distances = { cols: ['id', 'from_city', 'to_city', 'km'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL'], rows: km.flatMap(([a, b, n], i) => [[2 * i + 1, a, b, n], [2 * i + 2, b, a, n]]) }
export const moves = makeDb({
  card_payments: { cols: ['id', 'account_id', 'paid_at', 'city', 'channel', 'amount'], types: ['int PRIMARY KEY', 'int NOT NULL', 'timestamp NOT NULL', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL'], rows: ([[1, 83, '08:00', 'Porto', 'shop', 6], [2, 82, '09:00', 'Lisbon', 'shop', 14], [3, 82, '09:20', 'Madrid', 'shop', 310], [4, 84, '10:00', 'Seville', 'shop', 22], [5, 84, '10:00', 'Porto', 'shop', 180], [6, 83, '11:00', 'Lisbon', 'shop', 19], [7, 83, '11:10', 'Madrid', 'online', 45], [8, 83, '11:30', 'Lisbon', 'shop', 11], [9, 81, '14:02', 'Lisbon', 'online', 50], [10, 81, '14:03', 'Lisbon', 'online', 50], [11, 81, '14:05', 'Lisbon', 'online', 50], [12, 81, '14:08', 'Lisbon', 'online', 50], [13, 81, '14:09', 'Lisbon', 'online', 50], [14, 81, '14:11', 'Lisbon', 'online', 50], [15, 85, '14:10', 'Faro', 'shop', 8], [16, 85, '14:16', 'Faro', 'shop', 12], [17, 85, '14:35', 'Faro', 'shop', 30]] as [number, number, string, string, string, number][]).map(([i, a, t, c, h, n]) => [i, a, at(t), c, h, n]) },
  distances,
})
export const network = makeDb({ account_devices: { cols: ['id', 'account_id', 'device'], types: ['int PRIMARY KEY', 'int NOT NULL', 'text NOT NULL'], rows: ([[201, 'phone-A'], [202, 'phone-A'], [202, 'phone-B'], [203, 'phone-B'], [203, 'phone-C'], [204, 'phone-C'], [210, 'phone-D'], [211, 'phone-E'], [212, 'phone-E'], [212, 'shop-tablet'], [220, 'shop-tablet'], [221, 'shop-tablet'], [222, 'shop-tablet'], [223, 'shop-tablet'], [224, 'phone-F']] as [number, string][]).map(([a, d], i) => [i + 1, a, d]) } })
/** Benford needs numbers of every size. These grow like real invoices, worked out from the row number. */
export const digits: Db = (() => {
  const data: Data = {
    transfers: { cols: ['id', 'account_id', 'sent_at', 'amount'], types: ['int PRIMARY KEY', 'int NOT NULL', 'timestamp NOT NULL', 'int NOT NULL'], rows: [[1, 301, '2026-03-10 09:05', 950], [2, 302, '2026-03-10 09:30', 1200], [3, 301, '2026-03-10 11:40', 980], [4, 303, '2026-03-10 12:00', 990], [5, 304, '2026-03-10 13:15', 920], [6, 301, '2026-03-10 16:20', 940], [7, 305, '2026-03-10 17:00', 40], [8, 304, '2026-03-11 10:00', 930], [9, 305, '2026-03-11 10:30', 960], [10, 304, '2026-03-12 09:45', 910], [11, 305, '2026-03-12 11:00', 35], [12, 305, '2026-03-12 18:10', 55]] },
    invoices: { cols: ['id', 'supplier', 'amount'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int NOT NULL'], note: 'The first 6 of 1,200 rows.', rows: [[1, 'Norte Pecas', 714], [2, 'Norte Pecas', 51], [3, 'Norte Pecas', 3647], [4, 'Norte Pecas', 260], [5, 'Norte Pecas', 18], [6, 'Norte Pecas', 1330]] } }
  const t = makeDb({ transfers: data.transfers })
  return { data, tables: colsOf(data), seed: `${t.seed}
CREATE TABLE invoices (id int PRIMARY KEY, supplier text NOT NULL, amount int NOT NULL);
INSERT INTO invoices SELECT n, 'Norte Pecas', FLOOR(POWER(10, 1 + 3 * ((n * 618) % 1000) / 1000.0)) FROM generate_series(1, 600) n;
INSERT INTO invoices SELECT n, 'Obras Lima', 400 + (n * 37) % 500 FROM generate_series(601, 1000) n;
INSERT INTO invoices SELECT n, 'Ginasio Forte', 35 FROM generate_series(1001, 1200) n;` }
})()
/** 1000 accounts that people looked at closely, so the truth is known. */
export const reviewed: Db = (() => {
  const data: Data = { reviewed: { cols: ['account_id', 'score', 'is_fraud'], types: ['int PRIMARY KEY', 'int NOT NULL', 'boolean NOT NULL'], note: 'The first 6 of 1,000 rows. Of all accounts, 20 were fraud.', rows: [[1, 95, 'true'], [2, 90, 'true'], [3, 85, 'true'], [4, 80, 'true'], [5, 95, 'true'], [6, 90, 'true']] } }
  return { data, tables: colsOf(data), seed: `CREATE TABLE reviewed (account_id int PRIMARY KEY, score int NOT NULL, is_fraud boolean NOT NULL);
INSERT INTO reviewed SELECT n, CASE WHEN n <= 8 THEN 95 - (n - 1) % 4 * 5 WHEN n <= 15 THEN 50 + n % 3 * 10 WHEN n <= 18 THEN 35 WHEN n <= 20 THEN 10
  WHEN n <= 23 THEN 80 WHEN n <= 50 THEN 50 + n % 3 * 10 WHEN n <= 140 THEN 30 + n % 2 * 10 ELSE n % 6 * 5 END, n <= 20 FROM generate_series(1, 1000) n;` }
})()
