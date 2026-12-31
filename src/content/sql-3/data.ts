import { makeDb } from '../db.ts'

/** Isla Norte Ferries, a made-up company with small ferries between islands. Revenue is always passengers times the fare of the route. */
const routes = { cols: ['code', 'from_port', 'to_port', 'region', 'fare'], types: ['text PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL'], rows: [
  ['CEB-ORM', 'Cebu', 'Ormoc', 'North', 700], ['CEB-TAG', 'Cebu', 'Tagbilaran', 'South', 500], ['DGT-SIQ', 'Dumaguete', 'Siquijor', 'South', 200], ['TAG-SIQ', 'Tagbilaran', 'Siquijor', 'South', 300] ] }

/** One week of sailings. CEB-ORM and DGT-SIQ have days without a trip, CEB-TAG sails twice on 6 March, and TAG-SIQ has not started. */
export const ferry = makeDb({
  trips: { cols: ['id', 'route', 'vessel', 'sailed_on', 'passengers', 'revenue', 'delay'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text', 'date NOT NULL', 'int NOT NULL', 'int NOT NULL', 'int NOT NULL'], rows: [
    [1, 'CEB-ORM', 'Amelia', '2026-03-02', 80, 56000, 0], [2, 'CEB-TAG', 'Bituin', '2026-03-02', 120, 60000, 5], [3, 'DGT-SIQ', 'Coral', '2026-03-02', 60, 12000, 0],
    [4, 'CEB-ORM', 'Amelia', '2026-03-03', 110, 77000, 10], [5, 'CEB-TAG', 'Bituin', '2026-03-03', 95, 47500, 0], [6, 'DGT-SIQ', 'Coral', '2026-03-03', 75, 15000, 5],
    [7, 'CEB-TAG', 'Bituin', '2026-03-04', 140, 70000, 20], [8, 'DGT-SIQ', 'Coral', '2026-03-04', 75, 15000, 10],
    [9, 'CEB-ORM', 'Amelia', '2026-03-05', 110, 77000, 180], [10, 'CEB-TAG', 'Bituin', '2026-03-05', 140, 70000, 15],
    [11, 'CEB-ORM', 'Amelia', '2026-03-06', 150, 105000, 25], [12, 'CEB-TAG', 'Bituin', '2026-03-06', 180, 90000, 10], [13, 'CEB-TAG', null, '2026-03-06', 90, 45000, 40],
    [14, 'CEB-ORM', 'Amelia', '2026-03-07', 130, 91000, 5], [15, 'CEB-TAG', 'Bituin', '2026-03-07', 160, 80000, 0], [16, 'DGT-SIQ', 'Coral', '2026-03-07', 100, 20000, 0],
    [17, 'DGT-SIQ', 'Coral', '2026-03-08', 90, 18000, 5] ] },
  routes,
  months: { cols: ['month', 'trips', 'passengers'], types: ['date PRIMARY KEY', 'int NOT NULL', 'int NOT NULL'], rows: [
    ['2025-01-01', 62, 4960], ['2025-02-01', 56, 4200], ['2025-03-01', 62, 5270], ['2025-04-01', 80, 9600], ['2025-05-01', 78, 8580], ['2025-06-01', 60, 4500], ['2025-07-01', 40, 2600], ['2025-08-01', 44, 2860],
    ['2025-09-01', 42, 2520], ['2025-10-01', 56, 3920], ['2025-11-01', 58, 4350], ['2025-12-01', 84, 10080], ['2026-01-01', 64, 5440], ['2026-02-01', 58, 4060], ['2026-03-01', 66, 5940] ] },
})

/** The booking app: who booked when, and what people tapped. Passenger 10 opened the app but never booked. */
export const app = makeDb({
  passengers: { cols: ['id', 'name', 'home_port'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL'], rows: [
    [1, 'Mara Lim', 'Cebu'], [2, 'Jun Abad', 'Ormoc'], [3, 'Lea Ponce', 'Siquijor'], [4, 'Omar Diaz', 'Cebu'], [5, 'Rosa Tan', 'Cebu'],
    [6, 'Vic Salonga', 'Dumaguete'], [7, 'Nina Yap', 'Tagbilaran'], [8, 'Karl Bautista', 'Cebu'], [9, 'Fe Marquez', 'Ormoc'], [10, 'Ivy Cortes', 'Cebu'] ] },
  bookings: { cols: ['id', 'passenger_id', 'booked_on', 'route', 'amount', 'channel'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES passengers', 'date NOT NULL', 'text NOT NULL', 'int NOT NULL', 'text NOT NULL'], rows: [
    [1, 1, '2026-01-05', 'CEB-TAG', 500, 'app'], [2, 2, '2026-01-09', 'CEB-ORM', 700, 'counter'], [3, 3, '2026-01-14', 'DGT-SIQ', 200, 'app'], [4, 4, '2026-01-20', 'CEB-TAG', 500, 'app'],
    [5, 1, '2026-02-03', 'CEB-TAG', 1000, 'app'], [6, 5, '2026-02-06', 'CEB-ORM', 1400, 'app'], [7, 2, '2026-02-11', 'CEB-ORM', 700, 'counter'], [8, 6, '2026-02-15', 'DGT-SIQ', 400, 'counter'], [9, 7, '2026-02-21', 'CEB-TAG', 500, 'app'], [10, 1, '2026-02-25', 'CEB-ORM', 700, 'app'],
    [11, 1, '2026-03-04', 'CEB-TAG', 500, 'app'], [12, 3, '2026-03-08', 'DGT-SIQ', 400, 'counter'], [13, 5, '2026-03-10', 'CEB-TAG', 1000, 'app'], [14, 8, '2026-03-15', 'CEB-TAG', 1500, 'app'], [15, 9, '2026-03-22', 'CEB-ORM', 700, 'counter'], [16, 6, '2026-03-29', 'DGT-SIQ', 200, 'app'],
    [17, 1, '2026-04-02', 'CEB-TAG', 500, 'app'], [18, 5, '2026-04-07', 'CEB-ORM', 700, 'app'], [19, 8, '2026-04-12', 'CEB-TAG', 500, 'app'], [20, 5, '2026-04-19', 'CEB-ORM', 700, 'app'] ] },
  events: { cols: ['id', 'passenger_id', 'happened_at', 'event'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES passengers', 'timestamp NOT NULL', 'text NOT NULL'], rows: [
    [1, 1, '2026-03-02 08:00:00', 'open'], [2, 1, '2026-03-02 08:02:00', 'search'], [3, 1, '2026-03-02 08:05:00', 'seat'], [4, 1, '2026-03-02 08:07:00', 'pay'],
    [5, 2, '2026-03-02 09:00:00', 'open'], [6, 2, '2026-03-02 09:10:00', 'search'], [7, 2, '2026-03-02 09:50:00', 'open'], [8, 2, '2026-03-02 09:52:00', 'search'], [9, 2, '2026-03-02 09:55:00', 'seat'],
    [10, 3, '2026-03-02 10:00:00', 'open'], [11, 3, '2026-03-02 10:01:00', 'search'], [12, 1, '2026-03-02 12:30:00', 'open'], [13, 1, '2026-03-02 12:31:00', 'search'],
    [14, 5, '2026-03-02 19:00:00', 'open'], [15, 5, '2026-03-02 19:03:00', 'search'], [16, 5, '2026-03-02 19:04:00', 'seat'], [17, 5, '2026-03-02 19:30:00', 'pay'], [18, 10, '2026-03-02 20:00:00', 'open'],
    [19, 8, '2026-03-02 23:50:00', 'open'], [20, 8, '2026-03-03 00:05:00', 'search'], [21, 8, '2026-03-03 00:08:00', 'seat'], [22, 8, '2026-03-03 00:10:00', 'pay'],
    [23, 6, '2026-03-03 07:00:00', 'open'], [24, 6, '2026-03-03 07:01:00', 'search'], [25, 6, '2026-03-03 07:20:00', 'search'], [26, 4, '2026-03-03 09:00:00', 'open'], [27, 4, '2026-03-03 09:01:00', 'pay'] ] },
})

/** Lists with rows that are there twice. */
export const desk = makeDb({
  scans: { cols: ['id', 'ticket_no', 'scanned_at', 'gate'], types: ['int PRIMARY KEY', 'text NOT NULL', 'timestamp NOT NULL', 'text NOT NULL'], rows: [
    [1, 'T-501', '2026-03-07 06:10:00', 'A'], [2, 'T-502', '2026-03-07 06:12:00', 'A'], [3, 'T-502', '2026-03-07 06:12:00', 'A'], [4, 'T-503', '2026-03-07 06:15:00', 'B'],
    [5, 'T-501', '2026-03-07 06:20:00', 'B'], [6, 'T-504', '2026-03-07 06:21:00', 'A'], [7, 'T-502', '2026-03-07 06:30:00', 'B'] ] },
  contacts: { cols: ['id', 'email', 'name', 'phone', 'updated_on'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'text', 'date NOT NULL'], rows: [
    [1, 'mara.lim@example.com', 'Mara Lim', '0900 555 0110', '2025-11-02'], [2, 'Mara.Lim@example.com', 'Mara Lim', '0900 555 0188', '2026-02-14'], [3, 'jun.abad@example.com', 'Jun Abad', '0900 555 0121', '2025-12-20'],
    [4, 'lea.ponce@example.com', 'Lea Ponce', '0900 555 0130', '2026-01-08'], [5, 'lea.ponce@example.com', 'Lea Ponce-Go', '0900 555 0131', '2026-01-08'], [6, 'jun.abad@example.com', 'Jun Abad', null, '2025-10-01'],
    [7, 'rosa.tan@example.com', 'Rosa Tan', '0900 555 0142', '2026-03-01'] ] },
})

/** The crew, who report to each other, and the connections between ports, which run in both directions. */
export const network = makeDb({
  crew: { cols: ['id', 'name', 'role', 'manager_id'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int REFERENCES crew'], rows: [
    [1, 'Corazon Villar', 'Director', null], [2, 'Nestor Abella', 'Port chief', 1], [3, 'Liza Magno', 'Port chief', 1], [4, 'Ramon Sy', 'Captain', 2], [5, 'Grace Uy', 'Captain', 2],
    [6, 'Paolo Reyes', 'Captain', 3], [7, 'Dina Flores', 'First mate', 4], [8, 'Marco Teves', 'First mate', 5], [9, 'Joy Ocampo', 'Engineer', 4], [10, 'Allan Cruz', 'Deckhand', 7] ] },
  legs: { cols: ['id', 'from_port', 'to_port', 'minutes'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL'], rows: [
    [1, 'Cebu', 'Tagbilaran', 120], [2, 'Tagbilaran', 'Cebu', 120], [3, 'Cebu', 'Ormoc', 180], [4, 'Ormoc', 'Cebu', 180], [5, 'Tagbilaran', 'Siquijor', 90], [6, 'Siquijor', 'Tagbilaran', 90],
    [7, 'Siquijor', 'Dumaguete', 60], [8, 'Dumaguete', 'Siquijor', 60], [9, 'Dumaguete', 'Cebu', 240], [10, 'Cebu', 'Dumaguete', 240], [11, 'Batangas', 'Calapan', 75] ] },
})
