import { makeDb } from '../db.ts'

/** A bike rental in Baguio. All people and numbers are made up. */
export const rental = makeDb({
  bikes: { cols: ['id', 'model', 'kind', 'daily_rate', 'frame', 'in_service'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'numeric(8,2) NOT NULL', 'text', 'boolean NOT NULL'], rows: [
    [1, 'Ridge 29', 'Mountain', 650, 'M', 'true'], [2, 'Ridge 27 Junior', 'Mountain', 480, 'S', 'true'], [3, 'City Glide', 'City', 350, 'M', 'true'], [4, 'City Glide Step', 'City', 350, 'S', 'false'],
    [5, 'Volt Commuter', 'Electric', 1200, 'M', 'true'], [6, 'Volt Trail', 'Electric', 1550, 'L', 'true'], [7, 'Aero Sprint', 'Road', 900, 'L', 'false'], [8, 'Fold & Go', 'City', 420, null, 'true'] ] },
  riders: { cols: ['id', 'name', 'city', 'phone', 'joined'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text', 'date NOT NULL'], rows: [
    [1, 'Liza Moreno', 'Baguio', '0900 555 0301', '2025-01-12'], [2, 'Paolo Garcia', 'Manila', '0900 555 0302', '2025-02-03'], [3, 'Kim Tolentino', 'Baguio', null, '2025-02-20'],
    [4, 'Nora Valdez', 'Dagupan', '0900 555 0304', '2025-04-08'], [5, 'Jun Castillo', 'Manila', null, '2025-05-30'], [6, 'Trish Ong', 'La Trinidad', '0900 555 0306', '2025-06-14'] ] },
  rentals: { cols: ['id', 'bike_id', 'rider_id', 'start_date', 'end_date', 'paid'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES bikes', 'int NOT NULL REFERENCES riders', 'date NOT NULL', 'date', 'boolean NOT NULL'], rows: [
    [1, 1, 2, '2025-06-01', '2025-06-04', 'true'], [2, 3, 1, '2025-06-02', '2025-06-03', 'true'], [3, 5, 4, '2025-06-05', '2025-06-07', 'true'], [4, 1, 3, '2025-06-10', '2025-06-12', 'false'],
    [5, 6, 2, '2025-06-14', '2025-06-19', 'true'], [6, 3, 5, '2025-06-20', '2025-06-21', 'true'], [7, 2, 4, '2025-07-01', '2025-07-04', 'false'], [8, 8, 1, '2025-07-03', '2025-07-05', 'true'],
    [9, 5, 2, '2025-07-08', '2025-07-09', 'true'], [10, 1, 1, '2025-07-12', null, 'false'], [11, 3, 3, '2025-07-13', null, 'false'], [12, 6, 4, '2025-07-14', '2025-07-16', 'true'] ] },
})
