import { makeDb, type Data, type Db } from '../db.ts'

/** Changes one part of a model answer, to make a believable wrong build. */
export const swap = (sql: string, from: string, to: string) => { if (!sql.includes(from)) throw new Error(`Not in the model answer: ${from}`); return sql.replace(from, to) }

/** Parola Parcels, a small delivery company. All people, shops and numbers are made up. */
export const main = makeDb({
  customers: { cols: ['id', 'name', 'city', 'phone'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text'], rows: [
    [1, 'Casa Abaca', 'Legazpi', '0900 555 0311'], [2, 'Mayon Prints', 'Legazpi', '0900 555 0312'], [3, 'Noel Barrameda', 'Naga', '0900 555 0313'], [4, 'Pili House', 'Sorsogon', null], [5, 'Ines Villar', 'Iriga', '0900 555 0315'] ] },
  hubs: { cols: ['id', 'code', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'text NOT NULL'], rows: [[1, 'NGA', 'Naga'], [2, 'LGP', 'Legazpi'], [3, 'IRG', 'Iriga'], [4, 'SRS', 'Sorsogon']] },
  couriers: { cols: ['id', 'name', 'hub_id'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int NOT NULL REFERENCES hubs'], rows: [[1, 'Rhea Bonto', 1], [2, 'Kiko Sarte', 2], [3, 'Luz Marfil', 2], [4, 'Dante Orbita', 4], [5, 'Joy Pascua', 1]] },
  parcels: { cols: ['id', 'tracking_no', 'customer_id', 'hub_id', 'courier_id', 'weight_g', 'fee', 'created_on'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'int NOT NULL REFERENCES customers', 'int NOT NULL REFERENCES hubs', 'int REFERENCES couriers', 'int NOT NULL', 'int NOT NULL', 'date NOT NULL'], rows: [
    [1, 'PP-1001', 1, 2, 2, 2400, 180, '2026-02-02'], [2, 'PP-1002', 1, 1, 1, 900, 95, '2026-02-02'], [3, 'PP-1003', 2, 2, 3, 12000, 420, '2026-02-03'], [4, 'PP-1004', 5, 1, 1, 600, 140, '2026-02-04'],
    [5, 'PP-1005', 3, 3, null, 1500, 110, '2026-02-05'], [6, 'PP-1006', 2, 4, 4, 8000, 310, '2026-02-05'], [7, 'PP-1007', 1, 1, null, 3100, 260, '2026-02-06'], [8, 'PP-1008', 5, 1, null, 2000, 150, '2026-02-06'] ] },
})
/** An empty database, for examples that make their own tables. */
export const blank: Db = { data: {}, tables: {}, seed: '' }

export const rounds = makeDb({
  zones: { cols: ['id', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL'], rows: [[1, 'Old Town'], [2, 'Riverside'], [3, 'Market'], [4, 'Airport Road'], [5, 'University']] },
  couriers: { cols: ['id', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL'], rows: [[1, 'Rhea Bonto'], [2, 'Kiko Sarte'], [3, 'Luz Marfil'], [5, 'Joy Pascua']] },
  courier_zones: { cols: ['courier_id', 'zone_id', 'since'], types: ['int NOT NULL REFERENCES couriers', 'int NOT NULL REFERENCES zones', 'date NOT NULL, PRIMARY KEY (courier_id, zone_id)'], rows: [
    [1, 1, '2025-03-01'], [1, 2, '2025-03-01'], [2, 3, '2025-05-12'], [3, 3, '2025-06-02'], [3, 5, '2025-11-17'], [5, 1, '2026-01-05']] },
})
export const signups = makeDb({
  customers: { cols: ['id', 'name', 'phone', 'city'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text', 'text NOT NULL'], rows: [
    [1, 'Casa Abaca', '0900 555 0311', 'Legazpi'], [2, 'Mayon Prints', '0900 555 0312', 'Legazpi'], [3, 'Noel Barrameda', '0900 555 0313', 'Naga'], [4, 'Pili House', null, 'Sorsogon'],
    [5, 'Casa Abaca Shop', '0900 555 0311', 'Legazpi'], [6, 'Tomas Gerona', null, 'Naga'], [7, 'N. Barrameda', '0900 555 0313', 'Naga'], [8, 'casa abaca', '0900 555 0311', 'Legaspi'] ] },
})

/** The spreadsheet of the old office, with the mistakes that come from copies. Weights are text, as they often are in imports. */
export const sheetData: Data = {
  old_sheet: { cols: ['parcel_no', 'sender', 'sender_phone', 'hub', 'hub_phone', 'extras', 'weight', 'fee', 'sent_on'], types: ['text PRIMARY KEY', 'text', 'text', 'text', 'text', 'text', 'text', 'int', 'date'], rows: [
    ['P-101', 'Casa Abaca', '0900 555 0311', 'LGP', '052 555 0140', 'fragile', '2400', 180, '2025-11-03'],
    ['P-102', 'Casa Abaca', '0900 555 0311', 'NGA', '054 555 0120', null, '900', 95, '2025-11-03'],
    ['P-103', 'Mayon Prints', '0900 555 0312', 'LGP', '052 555 0140', 'express, insured', '12000', 420, '2025-11-04'],
    ['P-104', 'Ines Villar', '0900 555 0315', 'NGA', '054 555 0120', 'express', '600', 140, '2025-11-05'],
    ['P-105', 'Casa Abaca', '0900 555 0399', 'LGP', '052 555 0140', 'fragile, express', '3100', 260, '2025-11-10'],
    ['P-106', 'Noel Barrameda', '0900 555 0313', 'IRG', '054 555 0177', null, '1500', 110, '2025-11-11'],
    ['P-107', 'Mayon Prints', '0900 555 0312', 'LGP', '052 555 0104', 'insured', '8000', 310, '2025-11-12'],
    ['P-108', 'Ines Villar', '0900 555 0315', 'NGA', '054 555 0120', 'fragile', '2000', 150, '2025-11-12'] ] },
}
export const sheet = makeDb(sheetData)
const oldExtras: Data = { old_extras: { cols: ['parcel_no', 'extra', 'extra_price', 'added_by'], types: ['text', 'text', 'int NOT NULL', 'text NOT NULL, PRIMARY KEY (parcel_no, extra)'], rows: [
  ['P-101', 'fragile', 40, 'Mila'], ['P-103', 'express', 85, 'Mila'], ['P-103', 'insured', 60, 'Ramon'], ['P-104', 'express', 85, 'Ramon'], ['P-105', 'fragile', 40, 'Ramon'], ['P-105', 'express', 85, 'Mila'], ['P-107', 'insured', 60, 'Mila'], ['P-108', 'fragile', 40, 'Ramon']] } }
export const pairs = makeDb(oldExtras)
export const clean = makeDb({
  parcels: { cols: ['parcel_no', 'customer_id', 'hub_code', 'weight_g', 'fee', 'sent_on'], types: ['text PRIMARY KEY', 'int NOT NULL', 'text NOT NULL', 'int NOT NULL', 'int NOT NULL', 'date NOT NULL'], rows: [
    ['P-101', 1, 'LGP', 2400, 180, '2025-11-03'], ['P-102', 1, 'NGA', 900, 95, '2025-11-03'], ['P-103', 3, 'LGP', 12000, 420, '2025-11-04'], ['P-104', 2, 'NGA', 600, 140, '2025-11-05'],
    ['P-105', 1, 'LGP', 3100, 260, '2025-11-10'], ['P-106', 4, 'IRG', 1500, 110, '2025-11-11'], ['P-107', 3, 'LGP', 8000, 310, '2025-11-12'], ['P-108', 2, 'NGA', 2000, 150, '2025-11-12'] ] },
  customers: { cols: ['id', 'name', 'phone'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'text'], rows: [[1, 'Casa Abaca', '0900 555 0399'], [2, 'Ines Villar', '0900 555 0315'], [3, 'Mayon Prints', '0900 555 0312'], [4, 'Noel Barrameda', '0900 555 0313']] },
  hubs: { cols: ['code', 'phone'], types: ['text PRIMARY KEY', 'text NOT NULL'], rows: [['IRG', '054 555 0177'], ['LGP', '052 555 0140'], ['NGA', '054 555 0120']] },
  ...sheetData,
})
export const totals = makeDb({
  customers: { cols: ['id', 'name', 'parcel_count'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int NOT NULL'], rows: [[1, 'Casa Abaca', 3], [2, 'Mayon Prints', 1], [3, 'Noel Barrameda', 1], [4, 'Pili House', 2], [5, 'Ines Villar', 2]] },
  parcels: { cols: ['id', 'customer_id', 'fee'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES customers', 'int NOT NULL'], rows: [[1, 1, 180], [2, 1, 95], [3, 2, 420], [4, 5, 140], [5, 3, 110], [6, 2, 310], [7, 1, 260], [8, 5, 150]] },
})
export const reasons = makeDb({
  failure_reasons: { cols: ['code', 'label', 'is_our_fault'], types: ['text PRIMARY KEY', 'text NOT NULL', 'boolean NOT NULL'], rows: [['nobody_home', 'Nobody was home', 'false'], ['wrong_address', 'The address is wrong', 'false'], ['no_time', 'The courier ran out of time', 'true'], ['damaged', 'The parcel was damaged', 'true']] },
  failed_attempts: { cols: ['id', 'parcel_id', 'reason_code'], types: ['int PRIMARY KEY', 'int NOT NULL', 'text NOT NULL REFERENCES failure_reasons'], rows: [[1, 2, 'nobody_home'], [2, 3, 'no_time'], [3, 3, 'nobody_home'], [4, 6, 'wrong_address'], [5, 7, 'nobody_home'], [6, 8, 'no_time']] },
})
/** Event 16 was scanned first, but its scanner was offline and sent it last. */
export const track = makeDb({
  parcels: { cols: ['id', 'tracking_no'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE'], rows: [[1, 'PP-1001'], [2, 'PP-1002'], [3, 'PP-1003'], [4, 'PP-1004']] },
  parcel_events: { cols: ['id', 'parcel_id', 'status', 'happened_at'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES parcels', 'text NOT NULL', 'timestamptz NOT NULL'], rows: [
    [1, 1, 'registered', '2026-02-02 08:10:00+00'], [2, 2, 'registered', '2026-02-02 08:15:00+00'], [3, 1, 'at_hub', '2026-02-02 14:00:00+00'], [4, 2, 'at_hub', '2026-02-02 15:20:00+00'],
    [5, 2, 'out_for_delivery', '2026-02-03 08:40:00+00'], [6, 1, 'out_for_delivery', '2026-02-03 09:00:00+00'], [7, 3, 'registered', '2026-02-03 10:00:00+00'], [8, 2, 'failed', '2026-02-03 10:05:00+00'],
    [9, 1, 'delivered', '2026-02-03 11:30:00+00'], [10, 3, 'at_hub', '2026-02-03 16:30:00+00'], [11, 2, 'out_for_delivery', '2026-02-04 08:45:00+00'], [12, 3, 'out_for_delivery', '2026-02-04 09:10:00+00'],
    [13, 2, 'delivered', '2026-02-04 09:50:00+00'], [14, 3, 'failed', '2026-02-04 12:00:00+00'], [15, 4, 'at_hub', '2026-02-04 17:45:00+00'], [16, 4, 'registered', '2026-02-04 09:00:00+00'] ] },
})
export const moves = makeDb({
  customers: { cols: ['id', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL'], rows: [[1, 'Casa Abaca'], [3, 'Noel Barrameda'], [5, 'Ines Villar']] },
  customer_addresses: { cols: ['id', 'customer_id', 'street', 'city', 'valid_from', 'valid_to'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES customers', 'text NOT NULL', 'text NOT NULL', 'date NOT NULL', 'date'], rows: [
    [1, 1, '12 Rizal Street', 'Legazpi', '2025-03-01', '2026-01-15'], [2, 5, '7 Acacia Lane', 'Iriga', '2025-06-10', '2025-12-01'], [3, 3, '3 Mabini Street', 'Naga', '2025-09-20', null], [4, 5, '21 Station Road', 'Naga', '2025-12-01', null], [5, 1, '4 Harbor Road', 'Legazpi', '2026-01-15', null] ] },
})
export const tree = makeDb({
  areas: { cols: ['id', 'name', 'parent_id'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int REFERENCES areas'], rows: [[1, 'Bicol', null], [2, 'Albay', 1], [3, 'Camarines Sur', 1], [4, 'Sorsogon', 1], [5, 'Legazpi', 2], [6, 'Tabaco', 2], [7, 'Naga', 3], [8, 'Iriga', 3], [9, 'Old Town', 7], [10, 'Riverside', 7]] },
})
export const dropoff = makeDb({
  addresses: { cols: ['id', 'street', 'city'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL'], rows: [[1, '4 Harbor Road', 'Legazpi'], [2, '21 Station Road', 'Naga'], [3, '9 Orchid Street', 'Iriga']] },
  lockers: { cols: ['id', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL'], rows: [[1, 'Naga Bus Terminal'], [2, 'Legazpi Port']] },
  parcels: { cols: ['id', 'tracking_no', 'address_id', 'locker_id'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int REFERENCES addresses', 'int REFERENCES lockers, CHECK (num_nonnulls(address_id, locker_id) = 1)'], rows: [[1, 'PP-1001', 1, null], [2, 'PP-1002', null, 1], [3, 'PP-1003', 1, null], [4, 'PP-1004', null, 2], [5, 'PP-1005', 3, null], [6, 'PP-1006', null, 1], [7, 'PP-1007', 2, null]] },
})
export const archive = makeDb({
  customers: { cols: ['id', 'name', 'phone', 'archived_at'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text', 'timestamptz'], rows: [
    [1, 'Casa Abaca', '0900 555 0311', null], [2, 'Mayon Prints', '0900 555 0312', null], [3, 'Noel Barrameda', '0900 555 0313', '2026-01-20 09:00:00+00'], [4, 'Pili House', null, null], [5, 'Ines Villar', '0900 555 0315', '2026-01-28 16:30:00+00'], [6, 'Noel Barrameda', '0900 555 0313', null]] },
  parcels: { cols: ['id', 'customer_id', 'fee'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES customers', 'int NOT NULL'], rows: [[1, 1, 180], [2, 1, 95], [3, 2, 420], [4, 5, 140], [5, 3, 110], [6, 2, 310], [7, 6, 260], [8, 5, 150]] },
})

/** Twenty thousand parcels, so an index matters. Only the first rows are shown on screen. */
const cols = ['id', 'tracking_no', 'customer_id', 'hub_id', 'created_on', 'delivered_on']
const day = (n: number) => new Date(Date.UTC(2024, 0, 1 + n)).toISOString().slice(0, 10)
const bigTable = `CREATE TABLE parcels (
  id int PRIMARY KEY,
  tracking_no text NOT NULL UNIQUE,
  customer_id int NOT NULL,
  hub_id int NOT NULL,
  created_on date NOT NULL,
  delivered_on date
);
INSERT INTO parcels
SELECT n, 'PP-' || (100000 + n), 1 + n % 900, 1 + n % 12,
  DATE '2024-01-01' + n / 26, CASE WHEN n <= 19700 THEN DATE '2024-01-03' + n / 26 END
FROM generate_series(1, 20000) AS n;
ANALYZE parcels;`
export const big: Db = { seed: bigTable, tables: { parcels: cols }, data: { parcels: { cols, types: [], rows: [1, 2, 3, 26, 27, 20000].map((n) => [n, `PP-${100000 + n}`, 1 + (n % 900), 1 + (n % 12), day(Math.floor(n / 26)), n <= 19700 ? day(2 + Math.floor(n / 26)) : null]) } } }

/** The database behind the six requests. */
export const office = makeDb({
  hubs: main.data.hubs, couriers: main.data.couriers,
  customers: { cols: ['id', 'name', 'phone_1', 'phone_2'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text'], rows: [[1, 'Casa Abaca', '0900 555 0311', '0900 555 0399'], [2, 'Mayon Prints', '0900 555 0312', null], [3, 'Noel Barrameda', '0900 555 0313', null], [4, 'Pili House', '0900 555 0314', '0900 555 0344'], [5, 'Ines Villar', '0900 555 0315', null]] },
  parcels: { cols: ['id', 'tracking_no', 'customer_id', 'courier_id', 'weight_g', 'fee', 'created_on'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int NOT NULL REFERENCES customers', 'int REFERENCES couriers', 'int NOT NULL', 'int NOT NULL', 'date NOT NULL'], rows: [
    [1, 'PP-1001', 1, 2, 2400, 180, '2026-02-02'], [2, 'PP-1002', 1, 1, 900, 95, '2026-02-02'], [3, 'PP-1003', 2, 3, 12000, 420, '2026-02-03'], [4, 'PP-1004', 5, 1, 600, 140, '2026-02-04'], [5, 'PP-1003', 3, null, 1500, 110, '2026-02-05'], [6, 'PP-1006', 4, 4, 8000, 310, '2026-02-05'], [7, 'PP-1007', 1, null, 3100, 260, '2026-02-06']] },
})
/** Before the change: the hub is text, and some weights were never measured. */
export const legacy = makeDb({
  parcels: { cols: ['id', 'tracking_no', 'hub', 'weight_g'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'text NOT NULL', 'int'], rows: [[1, 'PP-1001', 'Legazpi', 2400], [2, 'PP-1002', 'Naga', 900], [3, 'PP-1003', 'Legazpi', 0], [4, 'PP-1004', 'Naga', 600], [5, 'PP-1005', 'Iriga', 1500], [6, 'PP-1006', 'Naga', 0]] },
})
