import { makeDb } from '../db.ts'

/** A small cinema. All people and numbers are made up. */
export const cinema = makeDb({
  movies: { cols: ['id', 'title', 'genre', 'minutes', 'ticket_price', 'opened_on'], types: ['INT PRIMARY KEY', 'VARCHAR(80) NOT NULL', 'VARCHAR(30) NOT NULL', 'INT NOT NULL', 'DECIMAL(8,2) NOT NULL', 'DATE NOT NULL'], rows: [
    [1, 'Harbor Lights', 'Drama', 118, 320, '2025-05-02'], [2, 'The Last Jeepney', 'Comedy', 97, 280, '2025-05-16'], [3, 'Monsoon Season', 'Drama', 131, 320, '2025-06-06'], [4, 'Orbit Nine', 'Sci-fi', 142, 380, '2025-06-20'],
    [5, 'Kusina Wars', 'Comedy', 104, 280, '2025-07-04'], [6, 'Night Ferry', 'Thriller', 109, 300, '2025-07-11'], [7, 'Paper Kites', 'Family', 88, 250, '2025-07-25'] ] },
  members: { cols: ['id', 'name', 'city', 'email', 'joined'], types: ['INT PRIMARY KEY', 'VARCHAR(60) NOT NULL', 'VARCHAR(40) NOT NULL', 'VARCHAR(80)', 'DATE NOT NULL'], rows: [
    [1, 'Bea Navarro', 'Cebu City', 'bea@example.com', '2024-11-08'], [2, 'Oliver Chua', 'Mandaue', 'oliver@example.com', '2025-01-19'], [3, 'Rosa Manalo', 'Cebu City', null, '2025-02-27'],
    [4, 'Dante Flores', 'Lapu-Lapu', 'dante@example.com', '2025-04-14'], [5, 'Ivy Santos', 'Mandaue', null, '2025-06-01'], [6, 'Mark Yap', 'Talisay', 'mark@example.com', '2025-06-23'] ] },
  tickets: { cols: ['id', 'movie_id', 'member_id', 'seats', 'bought_at'], types: ['INT PRIMARY KEY', 'INT NOT NULL REFERENCES movies (id)', 'INT NOT NULL REFERENCES members (id)', 'INT NOT NULL', 'DATETIME NOT NULL'], rows: [
    [1, 1, 1, 2, '2025-05-03 18:20:00'], [2, 2, 2, 4, '2025-05-17 14:05:00'], [3, 2, 1, 1, '2025-05-18 19:40:00'], [4, 3, 3, 2, '2025-06-07 16:15:00'], [5, 4, 2, 2, '2025-06-21 20:30:00'], [6, 4, 4, 3, '2025-06-22 13:10:00'],
    [7, 1, 5, 1, '2025-06-28 17:45:00'], [8, 5, 1, 2, '2025-07-05 15:00:00'], [9, 5, 4, 5, '2025-07-06 11:25:00'], [10, 6, 2, 1, '2025-07-12 21:50:00'], [11, 4, 1, 1, '2025-07-13 18:35:00'], [12, 5, 3, 2, '2025-07-19 14:55:00'] ] },
})
