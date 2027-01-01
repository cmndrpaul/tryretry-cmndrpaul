import { makeDb } from '../db.ts'
import type { Step } from '../types.ts'

/** Woolly Heron, a yarn shop on the web. The shop, its people and its products are made up. */
const products = { cols: ['id', 'name', 'kind', 'price', 'stock', 'details'], types: ['INT PRIMARY KEY', 'VARCHAR(60) NOT NULL', "ENUM('yarn', 'needle', 'kit') NOT NULL", 'DECIMAL(6,2) NOT NULL', 'INT NOT NULL', 'JSON NOT NULL'], rows: [
  [1, 'Heron Merino, Moss', 'yarn', 8.5, 40, '{"fiber":"merino","metres":225}'], [2, 'Heron Merino, Rust', 'yarn', 8.5, 6, '{"fiber":"merino","metres":225}'],
  [3, 'Harbour Cotton, Chalk', 'yarn', 6.2, 55, '{"fiber":"cotton","metres":170}'], [4, 'Fell Alpaca, Oat', 'yarn', 11, 18, '{"fiber":"alpaca","metres":180}'],
  [5, 'Tide Linen, Ink', 'yarn', 9.75, 0, '{"fiber":"linen","metres":300}'], [6, 'Cloud Mohair, Blush', 'yarn', 13.4, 22, '{"fiber":"mohair","metres":420}'],
  [7, 'Sock Twist, Bramble', 'yarn', 12, 31, '{"fiber":"merino","metres":400}'], [8, 'Bamboo Needles 4 mm', 'needle', 5, 70, '{"size_mm":4}'],
  [9, 'Circular Needles 5 mm', 'needle', 9, 25, '{"size_mm":5}'], [10, 'Beanie Kit, Moss', 'kit', 24, 12, '{"fiber":"merino","level":"easy"}'],
  [11, 'Shawl Kit, Ink', 'kit', 46, 4, '{"fiber":"linen","level":"hard"}'], [12, 'Harbour Cotton, Sea', 'yarn', 6.2, 48, '{"fiber":"cotton","metres":170}']] }

const customers = { cols: ['id', 'name', 'email', 'town'], types: ['INT PRIMARY KEY', 'VARCHAR(60) NOT NULL', 'VARCHAR(80) NOT NULL UNIQUE', 'VARCHAR(40) NOT NULL'], rows:
  ['Ada Novak,Ghent', 'Bilal Haddad,Leeds', 'Cleo Martens,Porto', 'Dag Eriksen,Lund', 'Esme Laurent,Ghent', 'Farid Tehrani,Graz', 'Greta Holm,Lund', 'Hana Mori,Leeds', 'Ivo Baran,Porto', 'Juno Okafor,Ghent']
    .map((x, i) => { const [name, town] = x.split(','); return [i + 1, name, `${name.split(' ')[0].toLowerCase()}@example.com`, town] as (string | number)[] }) }

/** When each order was placed. The sale opened on 4 October at 09:00, and five orders arrived in that same second. */
const placed = ['09-02 10:15', '09-03 18:40', '09-05 08:05', '09-08 12:30', '09-09 21:10', '09-12 07:55', '09-14 16:20', '09-16 11:00', '09-18 19:45', '09-21 09:30', '09-23 14:05', '09-25 20:15', '09-27 10:50', '09-29 13:25', '10-01 08:40', '10-02 17:35', '10-03 22:10',
  '10-04 09:00', '10-04 09:00', '10-04 09:00', '10-04 09:00', '10-04 09:00', '10-04 09:12', '10-04 11:47', '10-04 15:03', '10-05 10:22', '10-05 18:09', '10-06 07:31', '10-06 12:58', '10-07 09:16']
const buyer = (id: number) => ((id * 5) % 9) + 1
const priceOf = (id: number) => products.rows[id - 1][3] as number
const lines: number[][] = []
for (let id = 1; id <= placed.length; id++) {
  const first = ((id * 5) % 12) + 1
  lines.push([id, first, 1 + (id % 3), priceOf(first)])
  if (id % 3 === 0) { const more = ((id * 5 + 4) % 12) + 1; lines.push([id, more, 1, priceOf(more)]) }
}
const status = (id: number) => (id === 7 || id === 15 ? 'cancelled' : id >= 27 || id === 22 ? 'new' : id >= 23 ? 'paid' : 'sent')
const orders = { cols: ['id', 'customer_id', 'placed_at', 'status', 'total'], types: ['INT AUTO_INCREMENT PRIMARY KEY', 'INT NOT NULL REFERENCES customers (id)', 'DATETIME NOT NULL', "ENUM('new', 'paid', 'sent', 'cancelled') NOT NULL", 'DECIMAL(8,2) NOT NULL'],
  rows: placed.map((at, i) => [i + 1, buyer(i + 1), `2025-${at}:00`, status(i + 1), Math.round(lines.filter((l) => l[0] === i + 1).reduce((s, l) => s + l[2] * l[3], 0) * 100) / 100] as (string | number)[]) }
const order_lines = { cols: ['order_id', 'product_id', 'qty', 'price'], types: ['INT NOT NULL REFERENCES orders (id)', 'INT NOT NULL REFERENCES products (id)', 'INT NOT NULL', 'DECIMAL(6,2) NOT NULL, PRIMARY KEY (order_id, product_id)'], rows: lines }

export const shop = makeDb({ products, customers, orders, order_lines })

/** What a real MySQL 8.0 recorded for a copy of the shop with 300,000 orders. The texts of the queries are shortened. */
export const stats = makeDb({
  query_stats: { cols: ['id', 'query_text', 'runs', 'total_ms', 'avg_ms', 'rows_examined', 'rows_sent'], types: ['INT PRIMARY KEY', 'VARCHAR(80) NOT NULL', 'INT NOT NULL', 'INT NOT NULL', 'DECIMAL(8,2) NOT NULL', 'INT NOT NULL', 'INT NOT NULL'], rows: [
    [1, 'orders WHERE status = ? ORDER BY placed_at', 60, 2411, 40.19, 18001200, 1200],
    [2, 'orders ORDER BY placed_at, id LIMIT ? OFFSET ?', 25, 1506, 60.26, 11200500, 500],
    [3, 'orders WHERE DATE(placed_at) = ?', 12, 419, 34.88, 3600000, 12],
    [4, 'best sellers of the week', 3, 144, 48.16, 926559, 15],
    [5, 'orders WHERE customer_id = ?', 400, 59, 0.15, 10000, 4000],
    [6, 'products WHERE id = ?', 900, 59, 0.07, 900, 900]] },
  slow_log: { cols: ['id', 'query_time', 'rows_sent', 'rows_examined', 'query_text'], types: ['INT PRIMARY KEY', 'DECIMAL(8,3) NOT NULL', 'INT NOT NULL', 'INT NOT NULL', 'VARCHAR(80) NOT NULL'], rows: [
    [1, 0.061, 20, 400020, 'orders page at OFFSET 100000'], [2, 0.051, 5, 308853, 'best sellers of the week'], [3, 0.063, 20, 468020, 'orders page at OFFSET 168000'],
    [4, 0.060, 20, 464020, 'orders page at OFFSET 164000'], [5, 0.064, 20, 496020, 'orders page at OFFSET 196000'], [6, 0.051, 5, 308853, 'best sellers of the week'], [7, 0.062, 20, 484020, 'orders page at OFFSET 184000']] },
})

/** Numbers read from real MySQL 8.0 servers, kept as tables so that you can ask questions about them. */
export const ops = makeDb({
  pool_tests: { cols: ['id', 'test', 'pool_mb', 'page_requests', 'disk_reads'], types: ['INT PRIMARY KEY', 'VARCHAR(40) NOT NULL', 'INT NOT NULL', 'INT NOT NULL', 'INT NOT NULL'], rows: [
    [1, 'two scans, small pool', 32, 13574, 1413], [2, 'two scans, large pool', 128, 7668, 0]] },
  binlog_events: { cols: ['end_pos', 'gtid_no', 'event', 'table_name'], types: ['INT PRIMARY KEY', 'INT NOT NULL', 'VARCHAR(20) NOT NULL', 'VARCHAR(30) NOT NULL'], rows: [
    [3252, 11, 'Write_rows', 'orders'], [3576, 12, 'Delete_rows', 'orders'], [3861, 13, 'Write_rows', 'orders']] },
  replicas: { cols: ['name', 'io_running', 'sql_running', 'seconds_behind'], types: ['VARCHAR(20) PRIMARY KEY', "ENUM('Yes', 'No') NOT NULL", "ENUM('Yes', 'No') NOT NULL", 'INT'], rows: [
    ['reports', 'Yes', 'Yes', 0], ['shop-pages', 'Yes', 'Yes', 8], ['old-copy', 'Yes', 'No', null]] },
})

/** Changes one part of an answer to make a believable mistake, and stops the tests if that part is not there. */
export const but = (text: string, from: string, to: string) => { if (!text.includes(from)) throw new Error(`not found: ${from}`); return text.replace(from, () => to) }

/** Two connections, line by line. Every one of these scenes was played with two connections on a real MySQL 8.0. */
export const scene = (who: [string, string], ...steps: [by: 0 | 1, code: string, note?: string, bad?: true][]): Pick<Step, 'show'> => ({ show: { k: 'sessions', who, steps: steps.map(([by, code, note, bad]) => ({ by, code, note, bad })) } })
