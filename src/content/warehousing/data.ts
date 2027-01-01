import { makeDb, type Data, type Db } from '../db.ts'

/** Changes one part of a model answer, to make a believable wrong build. The text is used as it is, also with `$$` in it. */
export const swap = (sql: string, from: string, to: string) => { if (!sql.includes(from)) throw new Error(`Not in the model answer: ${from}`); return sql.replace(from, () => to) }
/** Row names for a picture, when the first column is text. */
export const ids = (...l: string[]) => l as unknown as number[]

/** Merienda Machines runs snack and drink machines. All places, codes and numbers are made up. */
export const blank: Db = { data: {}, tables: {}, seed: '' }

const lines: [string, number, number, number, number, number][] = [
  ['R-5001', 1, 20260227, 1, 1, 2], ['R-5001', 2, 20260227, 1, 4, 1], ['R-5002', 1, 20260227, 2, 3, 1], ['R-5003', 1, 20260227, 3, 2, 1], ['R-5003', 2, 20260227, 3, 6, 1],
  ['R-5004', 1, 20260228, 1, 3, 3], ['R-5005', 1, 20260228, 2, 2, 2], ['R-5006', 1, 20260228, 1, 5, 2], ['R-5007', 1, 20260301, 1, 1, 1], ['R-5007', 2, 20260301, 1, 3, 1],
  ['R-5008', 1, 20260301, 2, 6, 1], ['R-5009', 1, 20260302, 3, 2, 3], ['R-5010', 1, 20260302, 4, 4, 2], ['R-5010', 2, 20260302, 4, 1, 1], ['R-5011', 1, 20260302, 1, 3, 2],
  ['R-5012', 1, 20260304, 4, 3, 1], ['R-5012', 2, 20260304, 4, 4, 1], ['R-5013', 1, 20260304, 2, 1, 2], ['R-5014', 1, 20260304, 3, 6, 2] ]
const price = [0, 45, 60, 25, 35, 30, 55], cost = [0, 22, 30, 9, 16, 13, 33]
const day = (k: number) => `${String(k).slice(0, 4)}-${String(k).slice(4, 6)}-${String(k).slice(6)}`

const products = [[1, 'P-10', 'Mango Juice', 'Drinks'], [2, 'P-11', 'Cold Coffee', 'Drinks'], [3, 'P-12', 'Water', 'Drinks'], [4, 'P-20', 'Banana Chips', 'Snacks'], [5, 'P-21', 'Peanut Mix', 'Snacks'], [6, 'P-30', 'Cheese Roll', 'Fresh']] as const
const machines = [[1, 'M-01', 'Molo Bus Terminal', 'Station', 'Iloilo'], [2, 'M-02', 'Santa Rita Hospital', 'Hospital', 'Iloilo'], [3, 'M-03', 'Lacson Office Park', 'Office', 'Bacolod'], [4, 'M-04', 'Bacolod City College', 'School', 'Bacolod']] as const
const dates: Data[string] = { cols: ['date_key', 'day', 'weekday', 'month', 'is_weekend'], types: ['int PRIMARY KEY', 'date NOT NULL UNIQUE', 'text NOT NULL', 'date NOT NULL', 'boolean NOT NULL'], rows: [
  [20260227, '2026-02-27', 'Fri', '2026-02-01', 'false'], [20260228, '2026-02-28', 'Sat', '2026-02-01', 'true'], [20260301, '2026-03-01', 'Sun', '2026-03-01', 'true'], [20260302, '2026-03-02', 'Mon', '2026-03-01', 'false'], [20260303, '2026-03-03', 'Tue', '2026-03-01', 'false'], [20260304, '2026-03-04', 'Wed', '2026-03-01', 'false']] }
const dimProduct: Data[string] = { cols: ['product_key', 'product_code', 'name', 'category'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'text NOT NULL', 'text NOT NULL'], rows: products.map((p) => [...p]) }
const dimMachine: Data[string] = { cols: ['machine_key', 'machine_code', 'place', 'place_type', 'city'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'text NOT NULL', 'text NOT NULL', 'text NOT NULL'], rows: machines.map((m) => [...m]) }
const star: Data = {
  fact_sales: { cols: ['receipt_no', 'line_no', 'date_key', 'machine_key', 'product_key', 'quantity', 'amount', 'cost'], types: ['text NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL, PRIMARY KEY (receipt_no, line_no)'],
    rows: lines.map(([r, n, d, m, p, q]) => [r, n, d, m, p, q, q * price[p], q * cost[p]]) },
  dim_date: dates, dim_machine: dimMachine, dim_product: dimProduct,
}
export const main = makeDb(star)

/** The database behind the machines, with each fact in one place, as the course Data modeling teaches it. */
export const app = makeDb({
  cities: { cols: ['id', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL'], rows: [[1, 'Iloilo'], [2, 'Bacolod']] },
  sites: { cols: ['id', 'name', 'kind', 'city_id'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL REFERENCES cities'], rows: [[1, 'Molo Bus Terminal', 'Station', 1], [2, 'Santa Rita Hospital', 'Hospital', 1], [3, 'Lacson Office Park', 'Office', 2], [4, 'Bacolod City College', 'School', 2]] },
  machines: { cols: ['id', 'code', 'site_id'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'int NOT NULL REFERENCES sites'], rows: [[1, 'M-01', 1], [2, 'M-02', 2], [3, 'M-03', 3], [4, 'M-04', 4]] },
  categories: { cols: ['id', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL'], rows: [[1, 'Drinks'], [2, 'Snacks'], [3, 'Fresh']] },
  products: { cols: ['id', 'code', 'name', 'category_id', 'price'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'text NOT NULL', 'int NOT NULL REFERENCES categories', 'int NOT NULL'], rows: products.map(([k, c, n, g]) => [k, c, n, g === 'Drinks' ? 1 : g === 'Snacks' ? 2 : 3, price[k]]) },
  receipts: { cols: ['id', 'receipt_no', 'machine_id', 'paid_on'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'int NOT NULL REFERENCES machines', 'date NOT NULL'], rows: lines.filter((l) => l[1] === 1).map(([r, , d, m]) => [+r.slice(2), r, m, day(d)]) },
  receipt_items: { cols: ['receipt_id', 'line_no', 'product_id', 'quantity', 'unit_price'], types: ['int NOT NULL REFERENCES receipts', 'int NOT NULL', 'int NOT NULL REFERENCES products', 'int NOT NULL', 'int NOT NULL, PRIMARY KEY (receipt_id, line_no)'], rows: lines.map(([r, n, , , p, q]) => [+r.slice(2), n, p, q, price[p]]) },
})

/** The card company takes 2 pesos for each receipt, and someone copied the fee to every line. */
export const fees = makeDb({ sales_with_fee: { cols: ['receipt_no', 'line_no', 'product', 'amount', 'card_fee'], types: ['text', 'int', 'text NOT NULL', 'int NOT NULL', 'int NOT NULL, PRIMARY KEY (receipt_no, line_no)'], rows: [
  ['R-5001', 1, 'Mango Juice', 90, 2], ['R-5001', 2, 'Banana Chips', 35, 2], ['R-5002', 1, 'Water', 25, 2], ['R-5003', 1, 'Cold Coffee', 60, 2], ['R-5003', 2, 'Cheese Roll', 55, 2], ['R-5004', 1, 'Water', 75, 0], ['R-5005', 1, 'Cold Coffee', 120, 2]] } })

/** A row for "unknown", and new sales with two codes that nobody has listed. */
export const gaps = makeDb({
  new_sales: { cols: ['receipt_no', 'product_code', 'amount'], types: ['text PRIMARY KEY', 'text', 'int NOT NULL'], rows: [['R-5101', 'P-10', 45], ['R-5102', 'P-12', 50], ['R-5103', 'P-77', 40], ['R-5104', 'P-20', 35], ['R-5105', null, 60], ['R-5106', 'P-10', 90]] },
  dim_product: { ...dimProduct, rows: [[0, 'unknown', 'Unknown product', 'Unknown'], ...dimProduct.rows] },
  old_sales: { cols: ['receipt_no', 'product_key', 'amount'], types: ['text PRIMARY KEY', 'int', 'int NOT NULL'], rows: [['R-4901', 1, 45], ['R-4902', null, 40], ['R-4903', 3, 25], ['R-4904', null, 60], ['R-4905', 4, 70]] },
})

const methods = ['card', 'cash', 'phone'], yes = ['false', 'true']
export const flags = makeDb({
  new_sales: { cols: ['receipt_no', 'pay_method', 'used_app', 'was_offline', 'amount'], types: ['text PRIMARY KEY', 'text NOT NULL', 'boolean NOT NULL', 'boolean NOT NULL', 'int NOT NULL'], rows: [['R-5101', 'card', 'false', 'false', 45], ['R-5102', 'cash', 'false', 'true', 50], ['R-5103', 'phone', 'true', 'false', 40], ['R-5104', 'phone', 'true', 'false', 35], ['R-5105', 'card', 'true', 'false', 60], ['R-5106', 'cash', 'false', 'false', 90]] },
  dim_payment: { cols: ['payment_key', 'pay_method', 'used_app', 'was_offline'], types: ['int PRIMARY KEY', 'text NOT NULL', 'boolean NOT NULL', 'boolean NOT NULL, UNIQUE (pay_method, used_app, was_offline)'], rows: methods.flatMap((m, i) => yes.flatMap((a, j) => yes.map((o, k) => [1 + i * 4 + j * 2 + k, m, a, o]))) },
})

export const stock = makeDb({
  fact_stock: { cols: ['day', 'machine_code', 'units'], types: ['date', 'text', 'int NOT NULL, PRIMARY KEY (day, machine_code)'], rows: [
    ['2026-01-30', 'M-01', 60], ['2026-01-30', 'M-02', 45], ['2026-01-31', 'M-01', 48], ['2026-01-31', 'M-02', 40], ['2026-02-27', 'M-01', 22], ['2026-02-27', 'M-02', 51], ['2026-02-28', 'M-01', 70], ['2026-02-28', 'M-02', 47], ['2026-03-01', 'M-01', 58], ['2026-03-01', 'M-02', 0], ['2026-03-02', 'M-01', 41], ['2026-03-02', 'M-02', 80]] },
})
export const repairs = makeDb({
  fact_repairs: { cols: ['repair_no', 'machine_code', 'reported_on', 'visited_on', 'fixed_on'], types: ['text PRIMARY KEY', 'text NOT NULL', 'date NOT NULL', 'date', 'date'], rows: [
    ['F-301', 'M-01', '2026-02-02', '2026-02-03', '2026-02-03'], ['F-302', 'M-03', '2026-02-05', '2026-02-06', '2026-02-12'], ['F-303', 'M-02', '2026-02-10', '2026-02-10', '2026-02-11'], ['F-304', 'M-01', '2026-02-20', '2026-02-23', '2026-02-24'], ['F-305', 'M-04', '2026-02-26', '2026-02-27', null], ['F-306', 'M-03', '2026-03-02', '2026-03-04', null], ['F-307', 'M-02', '2026-03-04', null, null]] },
})
export const offers = makeDb({
  fact_offers: { cols: ['day', 'machine_code', 'product_code'], types: ['date', 'text', 'text, PRIMARY KEY (day, machine_code, product_code)'], rows: [
    ['2026-03-01', 'M-01', 'P-10'], ['2026-03-01', 'M-01', 'P-12'], ['2026-03-01', 'M-01', 'P-21'], ['2026-03-01', 'M-02', 'P-10'], ['2026-03-01', 'M-02', 'P-30'], ['2026-03-02', 'M-01', 'P-10'], ['2026-03-02', 'M-01', 'P-12'], ['2026-03-02', 'M-01', 'P-21'], ['2026-03-02', 'M-02', 'P-10'], ['2026-03-02', 'M-02', 'P-30']] },
  fact_sales: { cols: ['receipt_no', 'day', 'machine_code', 'product_code', 'quantity'], types: ['text PRIMARY KEY', 'date NOT NULL', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL'], rows: [
    ['R-5201', '2026-03-01', 'M-01', 'P-10', 1], ['R-5202', '2026-03-01', 'M-01', 'P-12', 2], ['R-5203', '2026-03-01', 'M-01', 'P-12', 1], ['R-5204', '2026-03-01', 'M-02', 'P-30', 1], ['R-5205', '2026-03-02', 'M-01', 'P-12', 2], ['R-5206', '2026-03-02', 'M-01', 'P-10', 1], ['R-5207', '2026-03-02', 'M-02', 'P-10', 2]] },
  dim_product: { cols: ['product_code', 'name'], types: ['text PRIMARY KEY', 'text NOT NULL'], rows: [['P-10', 'Mango Juice'], ['P-12', 'Water'], ['P-21', 'Peanut Mix'], ['P-30', 'Cheese Roll']] },
})
/** Two fact tables, one set of dimensions. Tuna Bun was thrown away, and never sold. */
export const waste = makeDb({
  fact_sales: { cols: ['sale_id', 'month', 'product_key', 'machine_key', 'units'], types: ['int PRIMARY KEY', 'date NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL'], rows: [[1, '2026-02-01', 1, 1, 30], [2, '2026-02-01', 1, 2, 20], [3, '2026-02-01', 2, 1, 12], [4, '2026-02-01', 3, 2, 25], [5, '2026-03-01', 1, 1, 30], [6, '2026-03-01', 2, 2, 18], [7, '2026-03-01', 3, 1, 31]] },
  fact_waste: { cols: ['waste_id', 'month', 'product_key', 'machine_key', 'units'], types: ['int PRIMARY KEY', 'date NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL'], rows: [[1, '2026-02-01', 1, 1, 2], [2, '2026-02-01', 2, 1, 5], [3, '2026-03-01', 2, 2, 4], [4, '2026-03-01', 4, 1, 6], [5, '2026-03-01', 1, 2, 1]] },
  fact_targets: { cols: ['month', 'city', 'target_units'], types: ['date', 'text', 'int NOT NULL, PRIMARY KEY (month, city)'], rows: [['2026-02-01', 'Bacolod', 50], ['2026-02-01', 'Iloilo', 45], ['2026-03-01', 'Bacolod', 25], ['2026-03-01', 'Iloilo', 60]] },
  dim_product: { cols: ['product_key', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL'], rows: [[1, 'Mango Juice'], [2, 'Cheese Roll'], [3, 'Water'], [4, 'Tuna Bun']] },
  dim_machine: { cols: ['machine_key', 'machine_code', 'city'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL'], rows: [[1, 'M-01', 'Iloilo'], [2, 'M-03', 'Bacolod']] },
})

/** Machine M-03 moved from an office park to a hospital on 10 March, so it has two rows. */
export const versionTypes = ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text NOT NULL', 'date NOT NULL', 'date NOT NULL', 'boolean NOT NULL']
const versionCols = ['machine_key', 'machine_code', 'place', 'place_type', 'valid_from', 'valid_to', 'is_current'], far = '9999-12-31'
export const history = makeDb({
  dim_machine: { cols: versionCols, types: versionTypes, rows: [
    [1, 'M-01', 'Molo Bus Terminal', 'Station', '2025-01-01', far, 'true'], [2, 'M-02', 'Santa Rita Hospital', 'Hospital', '2025-01-01', far, 'true'], [3, 'M-03', 'Lacson Office Park', 'Office', '2025-06-01', '2026-03-10', 'false'], [4, 'M-04', 'Bacolod City College', 'School', '2025-09-01', far, 'true'], [5, 'M-03', 'Riverside Hospital', 'Hospital', '2026-03-10', far, 'true']] },
  fact_sales: { cols: ['receipt_no', 'sold_on', 'machine_key', 'amount'], types: ['text PRIMARY KEY', 'date NOT NULL', 'int NOT NULL REFERENCES dim_machine', 'int NOT NULL'], rows: [
    ['R-5301', '2026-03-08', 1, 300], ['R-5302', '2026-03-08', 3, 520], ['R-5303', '2026-03-09', 2, 260], ['R-5304', '2026-03-09', 3, 480], ['R-5305', '2026-03-10', 4, 150], ['R-5306', '2026-03-10', 5, 190], ['R-5307', '2026-03-11', 1, 340], ['R-5308', '2026-03-11', 5, 210]] },
  new_sales: { cols: ['receipt_no', 'machine_code', 'sold_on', 'loaded_on', 'amount'], types: ['text PRIMARY KEY', 'text NOT NULL', 'date NOT NULL', 'date NOT NULL', 'int NOT NULL'], rows: [
    ['R-5401', 'M-01', '2026-03-12', '2026-03-13', 90], ['R-5402', 'M-03', '2026-03-12', '2026-03-13', 60], ['R-5403', 'M-03', '2026-03-09', '2026-03-13', 45], ['R-5404', 'M-03', '2026-03-10', '2026-03-13', 25], ['R-5405', 'M-07', '2026-03-12', '2026-03-13', 70], ['R-5406', 'M-07', '2026-03-12', '2026-03-13', 35]] },
})
/** Tonight's export: M-03 moved, M-04 got a partner, M-05 is new. */
export const moves = makeDb({
  dim_machine: { cols: ['machine_key', 'machine_code', 'place', 'partner', 'valid_from', 'valid_to', 'is_current'], types: ['int GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text', 'date NOT NULL', "date NOT NULL DEFAULT '9999-12-31'", 'boolean NOT NULL DEFAULT true'], rows: [
    [1, 'M-01', 'Molo Bus Terminal', null, '2025-01-01', far, 'true'], [2, 'M-02', 'Santa Rita Hospital', 'Panay Foods', '2025-01-01', far, 'true'], [3, 'M-03', 'Lacson Office Park', 'Panay Foods', '2025-06-01', far, 'true'], [4, 'M-04', 'Bacolod City College', null, '2025-09-01', far, 'true']] },
  export_machines: { cols: ['machine_code', 'place', 'partner', 'exported_on'], types: ['text PRIMARY KEY', 'text NOT NULL', 'text', 'date NOT NULL'], rows: [
    ['M-01', 'Molo Bus Terminal', null, '2026-03-10'], ['M-02', 'Santa Rita Hospital', 'Panay Foods', '2026-03-10'], ['M-03', 'Riverside Hospital', 'Panay Foods', '2026-03-10'], ['M-04', 'Bacolod City College', 'Negros Snacks', '2026-03-10'], ['M-05', 'Jaro Night Market', null, '2026-03-10']] },
})
moves.seed += '\nALTER TABLE dim_machine ALTER COLUMN machine_key RESTART WITH 5;'

/** Lines as the machines send them: text, spaces, small letters, copies and a test line. */
export const rawLines: Data[string] = { cols: ['row_id', 'receipt_no', 'line_no', 'machine', 'product', 'sold_at', 'amount'], types: ['int PRIMARY KEY', 'text', 'text', 'text', 'text', 'text', 'text'], rows: [
  [1, 'R-5501', '1', 'M-01', 'P-10', '2026-03-12 08:05', '45'], [2, 'R-5501', '2', 'M-01', 'P-20', '2026-03-12 08:05', '35'], [3, 'r-5502', '1', ' m-02', 'P-12', '2026-03-12 09:40', '1,250'], [4, 'R-5503', '1', 'M-03', 'P-11', '2026-03-12 11:15', '60'], [5, 'R-5503', '1', 'M-03', 'P-11', '2026-03-12 11:15', '60'], [6, 'TEST', '1', 'M-99', 'P-00', '2026-03-12 12:00', '0'], [7, 'R-5504', '1', 'M-01 ', 'p-30', '2026-03-12 17:30', '55'], [8, 'R-5502', '1', 'M-02', 'P-12', '2026-03-12 09:40', '125']] }
export const feed = makeDb({ raw_sales: rawLines })

export const nights = makeDb({
  fact_sales: { cols: ['receipt_no', 'line_no', 'sold_on', 'amount'], types: ['text', 'int', 'date NOT NULL', 'int NOT NULL, PRIMARY KEY (receipt_no, line_no)'], rows: [['R-5501', 1, '2026-03-12', 45], ['R-5501', 2, '2026-03-12', 35], ['R-5502', 1, '2026-03-12', 1250], ['R-5503', 1, '2026-03-12', 60]] },
  clean_sales: { cols: ['receipt_no', 'line_no', 'sold_on', 'amount', 'batch_no'], types: ['text', 'int', 'date NOT NULL', 'int NOT NULL', 'int NOT NULL, PRIMARY KEY (receipt_no, line_no)'], rows: [['R-5501', 1, '2026-03-12', 45, 1], ['R-5501', 2, '2026-03-12', 35, 1], ['R-5502', 1, '2026-03-12', 125, 2], ['R-5503', 1, '2026-03-12', 60, 1], ['R-5490', 1, '2026-03-08', 70, 2], ['R-5601', 1, '2026-03-13', 90, 2], ['R-5602', 1, '2026-03-13', 25, 2]] },
  load_log: { cols: ['batch_no', 'finished_on', 'line_count'], types: ['int PRIMARY KEY', 'date NOT NULL', 'int NOT NULL'], rows: [[1, '2026-03-13', 4]] },
})
export const catalogue = makeDb({
  dim_product: { cols: ['product_key', 'product_code', 'name', 'category'], types: ['int GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY', 'text NOT NULL UNIQUE', 'text NOT NULL', 'text NOT NULL'], rows: [[1, 'P-10', 'Mango Juice', 'Drinks'], [2, 'P-11', 'Cold Cofee', 'Drinks'], [3, 'P-12', 'Water', 'Drinks'], [4, 'P-20', 'Banana Chips', 'Snacks']] },
  export_products: { cols: ['product_code', 'name', 'category'], types: ['text PRIMARY KEY', 'text NOT NULL', 'text NOT NULL'], rows: [['P-10', 'Mango Juice', 'Drinks'], ['P-11', 'Cold Coffee', 'Drinks'], ['P-12', 'Water', 'Drinks'], ['P-31', 'Tuna Bun', 'Fresh']] },
})
catalogue.seed += '\nALTER TABLE dim_product ALTER COLUMN product_key RESTART WITH 5;'

/** A warehouse without rules, where one night went wrong: a line twice, a day short, a key without a machine, and two broken periods. */
export const doubtful = makeDb({
  fact_sales: { cols: ['receipt_no', 'line_no', 'sold_on', 'machine_key', 'amount'], types: ['text', 'int', 'date', 'int', 'int'], rows: [['R-5601', 1, '2026-03-13', 1, 90], ['R-5602', 1, '2026-03-13', 2, 25], ['R-5602', 1, '2026-03-13', 2, 25], ['R-5603', 1, '2026-03-13', 9, 60], ['R-5604', 1, '2026-03-14', 1, 60], ['R-5605', 1, '2026-03-15', 5, 110], ['R-5605', 2, '2026-03-15', 5, 45]] },
  clean_sales: { cols: ['receipt_no', 'line_no', 'sold_on', 'amount'], types: ['text', 'int', 'date', 'int'], rows: [['R-5601', 1, '2026-03-13', 90], ['R-5602', 1, '2026-03-13', 25], ['R-5603', 1, '2026-03-13', 60], ['R-5604', 1, '2026-03-14', 60], ['R-5605', 1, '2026-03-15', 110], ['R-5605', 2, '2026-03-15', 45], ['R-5606', 1, '2026-03-16', 75]] },
  dim_machine: { cols: ['machine_key', 'machine_code', 'place', 'valid_from', 'valid_to'], types: ['int', 'text', 'text', 'date', 'date'], rows: [[1, 'M-01', 'Molo Bus Terminal', '2025-01-01', far], [2, 'M-02', 'Santa Rita Hospital', '2025-01-01', '2026-02-01'], [3, 'M-02', 'Capiz Port', '2026-02-10', far], [4, 'M-03', 'Lacson Office Park', '2025-06-01', far], [5, 'M-03', 'Riverside Hospital', '2026-03-10', far]] },
})

/** One table in monthly parts, with 24000 rows. Only the first rows are shown. */
const parted = `CREATE TABLE fact_sales (
  receipt_no text NOT NULL,
  sold_on date NOT NULL,
  product text NOT NULL,
  amount int NOT NULL,
  PRIMARY KEY (receipt_no, sold_on)
) PARTITION BY RANGE (sold_on);
CREATE TABLE fact_sales_2026_01 PARTITION OF fact_sales
  FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE fact_sales_2026_02 PARTITION OF fact_sales
  FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE fact_sales_2026_03 PARTITION OF fact_sales
  FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
INSERT INTO fact_sales
SELECT 'R-' || (600000 + n), DATE '2026-01-01' + n % 90,
  (ARRAY['Mango Juice', 'Cold Coffee', 'Water'])[1 + n % 3],
  (ARRAY[45, 60, 25])[1 + n % 3]
FROM generate_series(0, 23999) AS n;
ANALYZE fact_sales;`
const partCols = ['receipt_no', 'sold_on', 'product', 'amount'], jan = (n: number) => new Date(Date.UTC(2026, 0, 1 + (n % 90))).toISOString().slice(0, 10)
export const parts: Db = { seed: parted, tables: { fact_sales: partCols }, data: { fact_sales: { cols: partCols, types: [], rows: [0, 1, 2, 31, 32, 89, 23999].map((n) => [`R-${600000 + n}`, jan(n), ['Mango Juice', 'Cold Coffee', 'Water'][n % 3], [45, 60, 25][n % 3]]) } } }

/** The members of the app, with facts that no report needs. */
export const memberRows: Data[string] = { cols: ['member_no', 'full_name', 'phone', 'birth_date', 'city', 'joined_on'], types: ['text PRIMARY KEY', 'text', 'text', 'date', 'text', 'date'], rows: [['C-801', 'Amihan Reyes', '0900 555 0711', '1998-04-17', 'Iloilo', '2025-02-11'], ['C-802', 'Jonas Villaluz', '0900 555 0712', '1971-11-02', 'Bacolod', '2025-02-20'], ['C-803', 'Tala Mercado', '0900 555 0713', '2004-08-30', 'Iloilo', '2025-05-06'], ['C-804', 'Berto Salonga', '0900 555 0714', null, 'Bacolod', '2025-07-19']] }
export const members = makeDb({ raw_members: memberRows })

/** Three months of a small star, for the week of requests. */
const reqLines = Array.from({ length: 90 }, (_, i) => {
  const at = new Date(Date.UTC(2026, 0, 2 + Math.floor((i * 86) / 90))), d = at.toISOString().slice(0, 10), march = d >= '2026-03-01'
  const m = [1, 2, 3, 1, 4, 3, 2, 1][i % 8], machine = m === 3 && d >= '2026-02-01' ? 5 : m === 4 && march ? 1 : m, p = 1 + (i * 5) % 6, q = 1 + (i * 7) % 3
  return [`R-${7001 + Math.floor(i / 3) * 2 + (i % 3 === 2 ? 1 : 0)}`, i % 3 === 1 ? 2 : 1, i % 3 === 1 ? i - 1 : i, d, machine, p, q] as const
}).map(([r, n, , d, m, p, q], i, all) => (n === 2 ? [r, n, all[i - 1][3], all[i - 1][4], p, q] : [r, n, d, m, p, q]) as [string, number, string, number, number, number])
const allDays = Array.from({ length: 90 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i))), iso = (d: Date) => d.toISOString().slice(0, 10), key = (d: string) => +d.replaceAll('-', '')
export const requests = makeDb({
  fact_sales: { cols: ['receipt_no', 'line_no', 'date_key', 'machine_key', 'product_key', 'quantity', 'amount'], types: ['text NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL, PRIMARY KEY (receipt_no, line_no)'], rows: reqLines.map(([r, n, d, m, p, q]) => [r, n, key(d), m, p, q, q * price[p]]) },
  clean_sales: { cols: ['receipt_no', 'line_no', 'sold_on', 'machine_code', 'product_code', 'quantity', 'amount'], types: ['text NOT NULL', 'int NOT NULL', 'date NOT NULL', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL', 'int NOT NULL, PRIMARY KEY (receipt_no, line_no)'], rows: [
    ['R-7060', 1, '2026-03-28', 'M-03', 'P-30', 2, 110], ['R-7101', 1, '2026-03-30', 'M-01', 'P-10', 1, 45], ['R-7101', 2, '2026-03-30', 'M-01', 'P-20', 2, 70], ['R-7102', 1, '2026-01-28', 'M-03', 'P-11', 2, 120], ['R-7103', 1, '2026-03-30', 'M-08', 'P-12', 3, 75], ['R-7104', 1, '2026-03-30', 'M-02', 'P-41', 1, 65], ['R-7105', 1, '2026-02-01', 'M-03', 'P-12', 1, 25]] },
  dim_machine: { cols: versionCols, types: versionTypes, rows: [
    [0, 'unknown', 'Unknown place', 'Unknown', '1900-01-01', far, 'true'], [1, 'M-01', 'Molo Bus Terminal', 'Station', '2025-01-01', far, 'true'], [2, 'M-02', 'Santa Rita Hospital', 'Hospital', '2025-01-01', far, 'true'], [3, 'M-03', 'Lacson Office Park', 'Office', '2025-06-01', '2026-02-01', 'false'], [4, 'M-04', 'Bacolod City College', 'School', '2025-09-01', far, 'true'], [5, 'M-03', 'Riverside Hospital', 'Hospital', '2026-02-01', far, 'true'], [6, 'M-05', 'Jaro Night Market', 'Market', '2026-03-05', far, 'true']] },
  dim_product: { ...dimProduct, rows: [[0, 'unknown', 'Unknown product', 'Unknown'], ...dimProduct.rows] },
  dim_date: { cols: ['date_key', 'day', 'month', 'is_weekend'], types: ['int PRIMARY KEY', 'date NOT NULL UNIQUE', 'date NOT NULL', 'boolean NOT NULL'], rows: allDays.map((d) => [key(iso(d)), iso(d), `${iso(d).slice(0, 7)}-01`, String(d.getUTCDay() % 6 === 0)]) },
})
