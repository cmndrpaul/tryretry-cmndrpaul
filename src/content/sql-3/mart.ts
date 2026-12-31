import { makeDb } from '../db.ts'

/** One big sheet, the way small offices keep their tickets. The same facts are typed again and again, and no longer agree. */
export const sheet = makeDb({
  ticket_sheet: { cols: ['ticket_no', 'email', 'passenger', 'route', 'to_port', 'paid', 'travel_on', 'extras'], types: ['text PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL', 'date NOT NULL', 'text'], rows: [
    ['T-701', 'mara.lim@example.com', 'Mara Lim', 'CEB-TAG', 'Tagbilaran City', 500, '2026-03-09', 'bike, meal'], ['T-702', 'jun.abad@example.com', 'Jun Abad', 'CEB-ORM', 'Ormoc', 700, '2026-03-09', null],
    ['T-703', 'mara.lim@example.com', 'Mara Lim', 'CEB-ORM', 'Ormoc', 700, '2026-03-11', 'meal'], ['T-704', 'rosa.tan@example.com', 'Rosa Tan', 'CEB-TAG', 'Tagbilaran', 500, '2026-03-11', 'window seat'],
    ['T-705', 'jun.abad@example.com', 'Jun Abad', 'CEB-TAG', 'Tagbilaran', 550, '2026-03-12', 'meal, bike'], ['T-706', 'mara.lim@example.com', 'Mara Lim-Reyes', 'DGT-SIQ', 'Siquijor', 200, '2026-03-14', null] ] },
})

/** Prices with a period. CEB-ORM has two prices for some days and DGT-SIQ has none for two weeks, on purpose. */
export const prices = makeDb({
  sales: { cols: ['id', 'route', 'sold_on', 'seats'], types: ['int PRIMARY KEY', 'text NOT NULL', 'date NOT NULL', 'int NOT NULL'], rows: [
    [1, 'CEB-TAG', '2025-11-30', 2], [2, 'CEB-TAG', '2025-12-01', 1], [3, 'CEB-ORM', '2025-12-20', 1], [4, 'CEB-TAG', '2026-01-20', 1], [5, 'CEB-ORM', '2026-02-10', 2], [6, 'CEB-TAG', '2026-03-10', 3] ] },
  fares: { cols: ['id', 'route', 'fare', 'valid_from', 'valid_to'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int NOT NULL', 'date NOT NULL', 'date'], rows: [
    [1, 'CEB-TAG', 450, '2025-06-01', '2025-12-01'], [2, 'CEB-TAG', 500, '2025-12-01', '2026-03-10'], [3, 'CEB-TAG', 550, '2026-03-10', null], [4, 'CEB-ORM', 650, '2025-06-01', '2026-02-01'], [5, 'CEB-ORM', 700, '2026-01-15', null],
    [6, 'DGT-SIQ', 180, '2025-06-01', '2025-11-01'], [7, 'DGT-SIQ', 200, '2025-11-15', null] ] },
})

/** A small star: trips from Friday 13 to Monday 16 March 2026, and the fuel in each tank every evening. */
const day = (k: number, d: string, w: string, end: string) => [k, d, w, end]
export const mart = makeDb({
  dim_date: { cols: ['date_key', 'day', 'weekday', 'is_weekend'], types: ['int PRIMARY KEY', 'date NOT NULL', 'text NOT NULL', 'boolean NOT NULL'], rows: [
    day(20260313, '2026-03-13', 'Fri', 'false'), day(20260314, '2026-03-14', 'Sat', 'true'), day(20260315, '2026-03-15', 'Sun', 'true'), day(20260316, '2026-03-16', 'Mon', 'false') ] },
  dim_route: { cols: ['route_key', 'code', 'region'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL'], rows: [[1, 'CEB-ORM', 'North'], [2, 'CEB-TAG', 'South'], [3, 'DGT-SIQ', 'South']] },
  dim_vessel: { cols: ['vessel_key', 'name', 'home_port'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL'], rows: [[1, 'Amelia', 'Cebu'], [2, 'Bituin', 'Cebu'], [3, 'Coral', 'Dumaguete']] },
  fact_trips: { cols: ['trip_id', 'date_key', 'route_key', 'vessel_key', 'passengers', 'seats', 'revenue'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES dim_date', 'int NOT NULL REFERENCES dim_route', 'int NOT NULL REFERENCES dim_vessel', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL'], rows: [
    [101, 20260313, 1, 1, 90, 180, 63000], [102, 20260313, 2, 2, 110, 200, 55000], [103, 20260313, 3, 3, 60, 120, 12000], [104, 20260314, 1, 1, 171, 180, 119700], [105, 20260314, 2, 2, 190, 200, 95000], [106, 20260314, 3, 3, 108, 120, 21600],
    [107, 20260315, 2, 2, 180, 200, 90000], [108, 20260315, 3, 3, 114, 120, 22800], [109, 20260316, 1, 1, 45, 180, 31500], [110, 20260316, 2, 2, 70, 200, 35000] ] },
  fact_fuel: { cols: ['fuel_id', 'date_key', 'vessel_key', 'litres'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES dim_date', 'int NOT NULL REFERENCES dim_vessel', 'int NOT NULL'], rows: [
    [1, 20260313, 1, 4000], [2, 20260313, 2, 5200], [3, 20260313, 3, 2100], [4, 20260314, 1, 3100], [5, 20260314, 2, 4300], [6, 20260314, 3, 1500], [7, 20260315, 1, 3100], [8, 20260315, 2, 3400], [9, 20260315, 3, 900], [10, 20260316, 1, 2200], [11, 20260316, 2, 6000], [12, 20260316, 3, 2400] ] },
})

/** The Coral moved from Dumaguete to Tagbilaran on 15 March, so it has two rows. */
export const history = makeDb({
  dim_vessel: { cols: ['vessel_key', 'code', 'name', 'home_port', 'valid_from', 'valid_to', 'is_current'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text NOT NULL', 'date NOT NULL', 'date', 'boolean NOT NULL'], rows: [
    [1, 'V-01', 'Amelia', 'Cebu', '2026-01-01', null, 'true'], [2, 'V-02', 'Bituin', 'Cebu', '2026-01-01', null, 'true'], [3, 'V-03', 'Coral', 'Dumaguete', '2026-01-01', '2026-03-15', 'false'], [4, 'V-03', 'Coral', 'Tagbilaran', '2026-03-15', null, 'true'] ] },
  fact_trips: { cols: ['trip_id', 'sailed_on', 'vessel_key', 'passengers'], types: ['int PRIMARY KEY', 'date NOT NULL', 'int NOT NULL REFERENCES dim_vessel', 'int NOT NULL'], rows: [
    [101, '2026-03-13', 1, 90], [102, '2026-03-13', 2, 110], [103, '2026-03-13', 3, 60], [104, '2026-03-14', 1, 171], [105, '2026-03-14', 2, 190], [106, '2026-03-14', 3, 108], [107, '2026-03-15', 2, 180], [108, '2026-03-15', 4, 114], [109, '2026-03-16', 1, 45], [110, '2026-03-16', 2, 70] ] },
  new_trips: { cols: ['trip_id', 'vessel_code', 'sailed_on', 'passengers'], types: ['int PRIMARY KEY', 'text NOT NULL', 'date NOT NULL', 'int NOT NULL'], rows: [
    [111, 'V-01', '2026-03-17', 88], [112, 'V-03', '2026-03-14', 40], [113, 'V-03', '2026-03-15', 72], [114, 'V-03', '2026-03-17', 95] ] },
})

/** A file from the pier: everything is text, one trip came twice, one line is a test, and the boat V-09 is unknown. */
export const raw = makeDb({
  raw_trips: { cols: ['line', 'trip_no', 'vessel', 'day', 'passengers', 'revenue'], types: ['int PRIMARY KEY', 'text', 'text', 'text', 'text', 'text'], rows: [
    [1, ' 201', 'v-01', '2026-03-20', '120', '84,000'], [2, '202', 'V-02', '2026-03-20', '150', '75,000'], [3, '202', 'V-02', '2026-03-20', '155', '77,500'], [4, '203', 'V-03 ', '2026-03-21', '80', '16,000'], [5, '', 'V-01', '2026-03-21', '1', '1'], [6, '204', 'V-09', '2026-03-21', '64', '19,200'] ] },
  dim_vessel: { cols: ['vessel_key', 'code', 'name'], types: ['int PRIMARY KEY', 'text NOT NULL UNIQUE', 'text NOT NULL'], rows: [[0, 'unknown', 'Unknown boat'], [1, 'V-01', 'Amelia'], [2, 'V-02', 'Bituin'], [3, 'V-03', 'Coral']] },
})
/** The cleaned version of raw_trips, used by the later steps. */
export const cleanTrips = "CREATE VIEW clean_trips AS\nWITH numbered AS (\n  SELECT TRIM(trip_no)::int AS trip_id, UPPER(TRIM(vessel)) AS vessel,\n    day::date AS sailed_on, passengers::int AS passengers,\n    REPLACE(revenue, ',', '')::int AS revenue,\n    ROW_NUMBER() OVER (PARTITION BY TRIM(trip_no) ORDER BY line DESC) AS n\n  FROM raw_trips\n  WHERE TRIM(trip_no) <> ''\n)\nSELECT trip_id, vessel, sailed_on, passengers, revenue\nFROM numbered WHERE n = 1;"
export const loading = { ...raw, seed: `${raw.seed}\n${cleanTrips}`, data: { ...raw.data, clean_trips: { cols: ['trip_id', 'vessel', 'sailed_on', 'passengers', 'revenue'], types: [], rows: [[201, 'V-01', '2026-03-20', 120, 84000], [202, 'V-02', '2026-03-20', 155, 77500], [203, 'V-03', '2026-03-21', 80, 16000], [204, 'V-09', '2026-03-21', 64, 19200]] } } }
loading.tables = Object.fromEntries(Object.entries(loading.data).map(([t, d]) => [t, d.cols]))
