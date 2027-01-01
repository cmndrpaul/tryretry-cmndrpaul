import { makeDb } from '../db.ts'

/** Lantern, a small bank that lives in an app. All people, shops and numbers are made up. Every balance is the sum of the payments of its account. */
const accounts = { cols: ['id', 'owner', 'kind', 'balance'], types: ['INT PRIMARY KEY', 'VARCHAR(60) NOT NULL', "ENUM('private', 'shop') NOT NULL", 'DECIMAL(12,2) NOT NULL CHECK (balance >= 0)'], rows: [
  [1, 'Mara Lindqvist', 'private', 420], [2, 'Idris Bello', 'private', 85.5], [3, 'Kite Repair Shop', 'shop', 1310.25], [4, 'Noor Rahimi', 'private', 12], [5, 'Tomas Vrba', 'private', 260], [6, 'Yara Costa', 'private', 0], [7, 'Blue Door Candles', 'shop', 742.8] ] }
const cols = ['id', 'account_id', 'booked_at', 'amount', 'kind', 'reference'], types = ['INT AUTO_INCREMENT PRIMARY KEY', 'INT NOT NULL REFERENCES accounts (id)', 'DATETIME NOT NULL', 'DECIMAL(12,2) NOT NULL', 'VARCHAR(12) NOT NULL', 'VARCHAR(20) NOT NULL']
const rows: (string | number)[][] = [
  [1, 1, '2025-10-01 09:12:00', 500, 'deposit', 'R-2001'], [2, 3, '2025-10-01 10:40:00', 1200, 'deposit', 'R-2002'], [3, 5, '2025-10-02 08:05:00', 300, 'deposit', 'R-2003'], [4, 2, '2025-10-02 17:30:00', 20, 'deposit', 'R-2004'],
  [5, 7, '2025-10-03 11:15:00', 700, 'deposit', 'R-2005'], [6, 1, '2025-10-03 18:22:00', -35.5, 'card', 'R-2006'], [7, 4, '2025-10-04 12:00:00', 50, 'deposit', 'R-2007'], [8, 1, '2025-10-06 07:45:00', -80, 'transfer', 'R-2008'],
  [9, 2, '2025-10-06 07:45:00', 80, 'transfer', 'R-2009'], [10, 5, '2025-10-07 20:10:00', -40, 'card', 'R-2010'], [11, 3, '2025-10-08 13:33:00', 110.25, 'card', 'R-2011'], [12, 1, '2025-10-09 09:00:00', 35.5, 'refund', 'R-2012'],
  [13, 2, '2025-10-10 19:48:00', -14.5, 'card', 'R-2013'], [14, 4, '2025-10-11 08:20:00', -38, 'card', 'R-2014'], [15, 7, '2025-10-12 16:05:00', 42.8, 'card', 'R-2015'] ]
export const bank = makeDb({ accounts, payments: { cols, types, rows } })

/** The same bank after a bad night: one payment was booked twice, one balance lost an update, and one payment never reached the balance. */
export const night = makeDb({
  accounts: { ...accounts, rows: accounts.rows.map((r) => (r[0] === 5 ? [5, 'Tomas Vrba', 'private', 300] : r[0] === 3 ? [3, 'Kite Repair Shop', 'shop', 1420.5] : r)) },
  payments: { cols, types, rows: [...rows, [16, 3, '2025-10-12 23:58:00', 110.25, 'card', 'R-2011'], [17, 6, '2025-10-13 00:04:00', 25, 'deposit', 'R-2016']] },
})

/** Double-entry books: every transfer has two entries that add up to zero. Transfer 6 has two different amounts, and transfer 8 has lost one side. Account 1 is the cash desk of the bank itself. */
export const ledger = makeDb({
  accounts: { cols: ['id', 'owner', 'kind'], types: ['INT PRIMARY KEY', 'VARCHAR(60) NOT NULL', "ENUM('bank', 'customer') NOT NULL"], rows: [[1, 'Lantern cash desk', 'bank'], [2, 'Mara Lindqvist', 'customer'], [3, 'Idris Bello', 'customer'], [4, 'Kite Repair Shop', 'customer'], [5, 'Yara Costa', 'customer']] },
  transfers: { cols: ['id', 'booked_at', 'note'], types: ['INT AUTO_INCREMENT PRIMARY KEY', 'DATETIME NOT NULL', 'VARCHAR(60) NOT NULL'], rows: [
    [1, '2025-10-01 09:12:00', 'Cash deposit'], [2, '2025-10-02 08:05:00', 'Cash deposit'], [3, '2025-10-03 18:22:00', 'New brakes'], [4, '2025-10-06 07:45:00', 'Concert tickets'], [5, '2025-10-08 13:33:00', 'Kite string'], [6, '2025-10-09 20:10:00', 'Dinner'], [7, '2025-10-10 10:00:00', 'Cash deposit'], [8, '2025-10-11 23:59:00', 'Umbrella']] },
  entries: { cols: ['id', 'transfer_id', 'account_id', 'amount'], types: ['INT AUTO_INCREMENT PRIMARY KEY', 'INT NOT NULL REFERENCES transfers (id)', 'INT NOT NULL REFERENCES accounts (id)', 'DECIMAL(12,2) NOT NULL'], rows: [
    [1, 1, 1, -500], [2, 1, 2, 500], [3, 2, 1, -300], [4, 2, 3, 300], [5, 3, 2, -120.5], [6, 3, 4, 120.5], [7, 4, 3, -64], [8, 4, 2, 64], [9, 5, 3, -18.9], [10, 5, 4, 18.9], [11, 6, 2, -45], [12, 6, 3, 54], [13, 7, 1, -80], [14, 7, 4, 80], [15, 8, 4, -22]] },
})

/** Changes one part of an answer to make a believable mistake, and stops the tests if that part is not there. */
export const but = (text: string, from: string, to: string) => { if (!text.includes(from)) throw new Error(`not found: ${from}`); return text.replace(from, () => to) }
/** What EXPLAIN says on a real MySQL 8.0, with a table of 200,000 payments. Only the lines that matter here. */
export const plan = (sql: string, type: string, key: string, rows: string, extra: string) => `EXPLAIN ${sql}\\G\n\n  type: ${type}\n   key: ${key}\n  rows: ${rows}\n Extra: ${extra}`
