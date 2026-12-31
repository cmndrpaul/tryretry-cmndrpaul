import { insert, makeDb, type Data } from '../db.ts'

/** The project: three systems of one company, which do not write their codes the same way. */
const store: Data = {
  'store.products': { cols: ['sku', 'name', 'price'], types: ['text PRIMARY KEY', 'text NOT NULL', 'int NOT NULL'], rows: [
    ['BAG-40', 'Trail Backpack 40L', 3200], ['BAG-18', 'Day Pack 18L', 1450], ['TNT-02', 'Two-Person Tent', 5400], ['STV-01', 'Camp Stove', 1800], ['BTL-07', 'Steel Bottle', 650], ['LMP-03', 'Headlamp', 780] ] },
  'store.orders': { cols: ['id', 'sku', 'quantity', 'unit_price', 'status', 'ordered_on'], types: ['int PRIMARY KEY', 'text NOT NULL REFERENCES store.products', 'int NOT NULL', 'int NOT NULL', 'text NOT NULL', 'date NOT NULL'], rows: [
    [1001, 'BAG-40', 1, 3200, 'delivered', '2025-09-02'], [1002, 'BTL-07', 2, 650, 'delivered', '2025-09-05'], [1003, 'TNT-02', 1, 5400, 'delivered', '2025-09-11'], [1004, 'TNT-02', 1, 5400, 'cancelled', '2025-09-14'], [1005, 'STV-01', 1, 1800, 'delivered', '2025-09-20'],
    [1006, 'BTL-07', 3, 650, 'delivered', '2025-09-28'], [1007, 'BAG-18', 2, 1450, 'delivered', '2025-10-02'], [1008, 'BAG-40', 1, 3000, 'delivered', '2025-10-06'], [1009, 'STV-01', 2, 1800, 'delivered', '2025-10-09'], [1010, 'BTL-07', 1, 650, 'shipped', '2025-10-13'] ] },
}
const others: Data = {
  'warehouse.stock': { cols: ['item_code', 'on_hand', 'reorder_at'], types: ['text PRIMARY KEY', 'int NOT NULL', 'int NOT NULL'], rows: [['bag-40', 2, 5], ['bag-18', 14, 5], ['tnt-02', 0, 2], ['stv-01', 6, 4], ['btl-07', 40, 10], ['tnt-04', 3, 2]] },
  'support.tickets': { cols: ['id', 'order_no', 'topic', 'opened_on', 'closed_on'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'date NOT NULL', 'date'], rows: [
    [1, 'ORD-1003', 'Bent tent pole', '2025-09-16', '2025-09-20'], [2, 'ORD-1005', 'Gas valve leaks', '2025-09-24', null], [3, 'ORD-1006', 'Loose lid', '2025-10-01', '2025-10-03'], [4, 'ORD-1009', 'Gas valve leaks', '2025-10-12', null], [5, 'ORD-1009', 'Wrong colour', '2025-10-12', '2025-10-14'], [6, 'ORD-1099', 'Never arrived', '2025-10-15', null] ] },
}
export const schemas = 'CREATE SCHEMA store;\nCREATE SCHEMA warehouse;\nCREATE SCHEMA support;'
export const storeTables = 'CREATE TABLE store.products (\n  sku text PRIMARY KEY,\n  name text NOT NULL,\n  price int NOT NULL\n);\n\nCREATE TABLE store.orders (\n  id int PRIMARY KEY,\n  sku text NOT NULL REFERENCES store.products (sku),\n  quantity int NOT NULL,\n  unit_price int NOT NULL,\n  status text NOT NULL,\n  ordered_on date NOT NULL\n);'
/** What the three teams typed in themselves. */
export const imported = `${Object.entries(store).map(([t, d]) => insert(t, d.rows)).join('\n')}\n${makeDb(others).seed}`

export const views = {
  stock: 'CREATE VIEW clean_stock AS\nSELECT UPPER(item_code) AS sku, on_hand, reorder_at\nFROM warehouse.stock;',
  tickets: "CREATE VIEW clean_tickets AS\nSELECT id, REPLACE(order_no, 'ORD-', '')::int AS order_id, topic,\n  closed_on IS NULL AS is_open\nFROM support.tickets;",
  sales: "CREATE VIEW product_sales AS\nSELECT sku, SUM(quantity) AS units, SUM(quantity * unit_price) AS revenue\nFROM store.orders\nWHERE status <> 'cancelled'\nGROUP BY sku;",
  dashboard: "CREATE VIEW product_dashboard AS\nWITH open_tickets AS (\n  SELECT o.sku, COUNT(*) AS tickets\n  FROM clean_tickets t\n  JOIN store.orders o ON o.id = t.order_id\n  WHERE t.is_open\n  GROUP BY o.sku\n)\nSELECT p.sku, p.name,\n  COALESCE(s.units, 0) AS units,\n  COALESCE(s.revenue, 0) AS revenue,\n  k.on_hand,\n  COALESCE(t.tickets, 0) AS open_tickets,\n  CASE WHEN t.tickets >= 2 THEN 'check quality'\n       WHEN k.on_hand IS NULL THEN 'count stock'\n       WHEN k.on_hand <= k.reorder_at THEN 'reorder'\n       ELSE 'ok' END AS action\nFROM store.products p\nLEFT JOIN product_sales s ON s.sku = p.sku\nLEFT JOIN clean_stock k ON k.sku = p.sku\nLEFT JOIN open_tickets t ON t.sku = p.sku;",
  monthly: "CREATE VIEW monthly_sales AS\nSELECT DATE_TRUNC('month', ordered_on)::date AS month,\n  COUNT(*) AS orders, SUM(quantity * unit_price) AS revenue\nFROM store.orders\nWHERE status <> 'cancelled'\nGROUP BY month;",
  problems: "CREATE VIEW data_problems AS\nSELECT k.sku AS code, 'warehouse' AS source, 'product is not in the store' AS problem\nFROM clean_stock k\nLEFT JOIN store.products p ON p.sku = k.sku\nWHERE p.sku IS NULL\nUNION ALL\nSELECT p.sku, 'store', 'no stock record'\nFROM store.products p\nLEFT JOIN clean_stock k ON k.sku = p.sku\nWHERE k.sku IS NULL\nUNION ALL\nSELECT t.order_id::text, 'support', 'order does not exist'\nFROM clean_tickets t\nLEFT JOIN store.orders o ON o.id = t.order_id\nWHERE o.id IS NULL;",
}
const raw = makeDb({ ...store, ...others })
export const company = { ...raw, seed: `${schemas}\n${raw.seed}` }
/** After the build. The rows are for looking at only, and a test compares them with the real views. */
export const dashboard: Data = {
  product_dashboard: { cols: ['sku', 'name', 'units', 'revenue', 'on_hand', 'open_tickets', 'action'], types: [], rows: [
    ['BAG-18', 'Day Pack 18L', 2, 2900, 14, 0, 'ok'], ['BAG-40', 'Trail Backpack 40L', 2, 6200, 2, 0, 'reorder'], ['BTL-07', 'Steel Bottle', 6, 3900, 40, 0, 'ok'], ['LMP-03', 'Headlamp', 0, 0, null, 0, 'count stock'], ['STV-01', 'Camp Stove', 3, 5400, 6, 2, 'check quality'], ['TNT-02', 'Two-Person Tent', 1, 5400, 0, 0, 'reorder'] ] },
  monthly_sales: { cols: ['month', 'orders', 'revenue'], types: [], rows: [['2025-09-01', 5, 13650], ['2025-10-01', 4, 10150]] },
  data_problems: { cols: ['code', 'source', 'problem'], types: [], rows: [['1099', 'support', 'order does not exist'], ['LMP-03', 'store', 'no stock record'], ['TNT-04', 'warehouse', 'product is not in the store']] },
}
const all = { ...dashboard, ...raw.data }
export const finished = { data: all, tables: Object.fromEntries(Object.entries(all).map(([t, d]) => [t, d.cols])), seed: `${company.seed}\n${Object.values(views).join('\n')}` }
