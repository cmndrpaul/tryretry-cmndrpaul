import { insert, makeDb, type Data, type Db } from '../db.ts'

/** The final build: a garden supplier with three warehouses. Names and numbers are made up. */
export const base = `CREATE DOMAIN sku_code AS text
  CHECK (VALUE ~ '^[A-Z]{3}-[0-9]{3}$');

CREATE TABLE warehouses (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  city text NOT NULL UNIQUE
);

CREATE TABLE products (
  sku sku_code PRIMARY KEY,
  name text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price > 0)
);`
export const stock = `CREATE TABLE stock (
  warehouse_id int REFERENCES warehouses (id),
  sku sku_code REFERENCES products (sku),
  on_hand int NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reorder_at int NOT NULL DEFAULT 10 CHECK (reorder_at >= 0),
  PRIMARY KEY (warehouse_id, sku)
);`
export const movements = `CREATE TYPE move_reason AS ENUM
  ('received', 'sold', 'damaged', 'transfer', 'correction');

CREATE TABLE movements (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  warehouse_id int NOT NULL REFERENCES warehouses (id),
  sku sku_code NOT NULL REFERENCES products (sku),
  change int NOT NULL CHECK (change <> 0),
  reason move_reason NOT NULL,
  note text,
  moved_by text NOT NULL DEFAULT session_user,
  moved_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT received_adds
    CHECK (reason <> 'received' OR change > 0),
  CONSTRAINT sold_and_damaged_take
    CHECK (reason NOT IN ('sold', 'damaged') OR change < 0),
  CONSTRAINT correction_needs_note
    CHECK (reason <> 'correction' OR note IS NOT NULL)
);`
export const apply = `CREATE FUNCTION apply_movement() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_on_hand int;
BEGIN
  INSERT INTO stock (warehouse_id, sku)
  VALUES (NEW.warehouse_id, NEW.sku)
  ON CONFLICT DO NOTHING;

  SELECT on_hand INTO v_on_hand FROM stock
  WHERE warehouse_id = NEW.warehouse_id AND sku = NEW.sku
  FOR UPDATE;

  IF v_on_hand + NEW.change < 0 THEN
    RAISE EXCEPTION 'Only % of % left, % needed',
      v_on_hand, NEW.sku, -NEW.change
      USING ERRCODE = 'ST001';
  END IF;

  UPDATE stock SET on_hand = on_hand + NEW.change
  WHERE warehouse_id = NEW.warehouse_id AND sku = NEW.sku;

  RETURN NEW;
END;
$$;

CREATE TRIGGER apply_movement
AFTER INSERT ON movements
FOR EACH ROW EXECUTE FUNCTION apply_movement();`
export const keep = `CREATE FUNCTION keep_movements() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Movements are history. Add a correction instead'
    USING ERRCODE = 'ST002';
END;
$$;

CREATE TRIGGER keep_movements
BEFORE UPDATE OR DELETE ON movements
FOR EACH ROW EXECUTE FUNCTION keep_movements();`
const lists: Data = {
  warehouses: { cols: ['id', 'city'], types: [], rows: [[1, 'Calamba'], [2, 'Cebu City'], [3, 'Davao City']] },
  products: { cols: ['sku', 'name', 'price'], types: [], rows: [['PMP-310', 'Hand water pump', 1890], ['POT-120', 'Clay pot 20 cm', 145], ['SDL-205', 'Seedling tray, 50 cells', 95.5], ['SOI-101', 'Potting soil 25 L', 320], ['TRL-440', 'Steel trowel', 260]] },
}
/** Typed for the learner: the lists, and the paper count of the first day, as people wrote it. */
export const counted = `INSERT INTO warehouses (city) VALUES ('Calamba'), ('Cebu City'), ('Davao City');
${insert('products', lists.products.rows)}
${makeDb({ count_sheet: { cols: ['line', 'city', 'item', 'counted'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL'], rows: [
  [1, 'Calamba', 'SOI-101', 120], [2, 'Calamba', 'POT-120', 64], [3, 'Calamba', 'sdl-205', 200], [4, 'Calamba', 'PMP-310', 9], [5, 'Cebu City', 'SOI-101', 45], [6, 'Cebu City', 'pot-120', 0], [7, 'Cebu City', 'TRL-440', 38], [8, 'Davao City', 'soi-101', 8], [9, 'Davao City', 'SDL-205', 75], [10, 'Davao City', 'TRL-440', 12] ] } }).seed}`
export const opening = `INSERT INTO movements (warehouse_id, sku, change, reason, note)
SELECT w.id, upper(c.item), c.counted, 'received', 'Opening count'
FROM count_sheet c
JOIN warehouses w ON w.city = c.city
WHERE c.counted > 0
ORDER BY c.line;`
export const transferStart = `CREATE FUNCTION transfer_stock(
  p_sku sku_code, p_from int, p_to int, p_quantity int
) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  -- Lock both rows in the same order every time, so no deadlock can form
  PERFORM 1 FROM stock
  WHERE sku = p_sku AND warehouse_id IN (p_from, p_to)
  ORDER BY warehouse_id
  FOR UPDATE;

  
END;
$$;`
export const transfer = transferStart.replace('\n  \nEND', `
  IF p_from = p_to OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Choose two warehouses and a quantity above 0'
      USING ERRCODE = 'ST003';
  END IF;

  INSERT INTO movements (warehouse_id, sku, change, reason) VALUES
    (p_from, p_sku, -p_quantity, 'transfer'),
    (p_to, p_sku, p_quantity, 'transfer');
END`)
export const views = `CREATE VIEW stock_list AS
SELECT w.city, s.sku, p.name, s.on_hand, s.reorder_at,
  s.on_hand <= s.reorder_at AS reorder
FROM stock s
JOIN warehouses w ON w.id = s.warehouse_id
JOIN products p ON p.sku = s.sku;

CREATE VIEW stock_check AS
SELECT s.warehouse_id, s.sku, s.on_hand,
  COALESCE(SUM(m.change), 0) AS logged
FROM stock s
LEFT JOIN movements m
  ON m.warehouse_id = s.warehouse_id AND m.sku = s.sku
GROUP BY s.warehouse_id, s.sku, s.on_hand
HAVING s.on_hand <> COALESCE(SUM(m.change), 0);`
export const value = `CREATE MATERIALIZED VIEW stock_value AS
SELECT w.id AS warehouse_id, w.city, SUM(s.on_hand * p.price) AS value
FROM warehouses w
JOIN stock s ON s.warehouse_id = w.id
JOIN products p ON p.sku = s.sku
GROUP BY w.id, w.city;

CREATE UNIQUE INDEX stock_value_key ON stock_value (warehouse_id);`
export const rights = `CREATE ROLE stock_clerk;

GRANT SELECT ON stock_list, products, warehouses TO stock_clerk;
GRANT INSERT (warehouse_id, sku, change, reason, note)
  ON movements TO stock_clerk;

ALTER FUNCTION apply_movement()
  SECURITY DEFINER SET search_path = public;
ALTER FUNCTION transfer_stock(sku_code, int, int, int)
  SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION transfer_stock(sku_code, int, int, int)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION transfer_stock(sku_code, int, int, int)
  TO stock_clerk;`

/** After the build. These rows are for looking at only, and a test compares them with the real ones. */
export const shown: Data = {
  stock_list: { cols: ['city', 'sku', 'name', 'on_hand', 'reorder_at', 'reorder'], types: [], rows: [] },
  ...lists,
  movements: { cols: ['id', 'warehouse_id', 'sku', 'change', 'reason', 'note'], types: [], rows: [] },
}
const names = Object.fromEntries(lists.products.rows.map((r) => [r[0], r[1]]))
const cities = Object.fromEntries(lists.warehouses.rows.map((r) => [r[0], r[1]]))
const first: [number, string, number][] = [[1, 'SOI-101', 120], [1, 'POT-120', 64], [1, 'SDL-205', 200], [1, 'PMP-310', 9], [2, 'SOI-101', 45], [2, 'TRL-440', 38], [3, 'SOI-101', 8], [3, 'SDL-205', 75], [3, 'TRL-440', 12]]
shown.movements.rows = first.map(([w, sku, n], i) => [i + 1, w, sku, n, 'received', 'Opening count'])
shown.stock_list.rows = first.map(([w, sku, n]) => [cities[w], sku, names[sku], n, 10, String(n <= 10)])
const tables = { ...Object.fromEntries(Object.entries(shown).map(([t, d]) => [t, d.cols])), stock: ['warehouse_id', 'sku', 'on_hand', 'reorder_at'], stock_check: ['warehouse_id', 'sku', 'on_hand', 'logged'], stock_value: ['warehouse_id', 'city', 'value'] }
export const finished: Db = { data: shown, tables, seed: [base, stock, movements, apply, keep, counted, opening, transfer, views, value, rights].join('\n') }
