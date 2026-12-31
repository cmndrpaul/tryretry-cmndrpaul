import { makeDb } from '../db.ts'

/** An evening school for adults. All people and numbers are made up. Everything was paid in full except enrolments 12, 24, 26 and 27. */
export const school = makeDb({
  teachers: { cols: ['id', 'name', 'hired_on', 'mentor_id'], types: ['INT PRIMARY KEY', 'VARCHAR(60) NOT NULL', 'DATE NOT NULL', 'INT REFERENCES teachers (id)'], rows: [
    [1, 'Helena Brandt', '2016-08-15', null], [2, 'Tomas Arevalo', '2018-01-08', 1], [3, 'Priya Nair', '2019-09-02', 1], [4, 'Samuel Okoro', '2021-02-01', 2], [5, 'Yuki Tanabe', '2022-08-22', 2], [6, 'Nadia Haddad', '2025-06-16', 3] ] },
  courses: { cols: ['id', 'code', 'title', 'fee'], types: ['INT PRIMARY KEY', 'VARCHAR(10) NOT NULL UNIQUE', 'VARCHAR(80) NOT NULL', 'DECIMAL(8,2) NOT NULL'], rows: [
    [1, 'PHO-1', 'Photography Basics', 180], [2, 'SPA-1', 'Spanish for Beginners', 150], [3, 'SPA-2', 'Spanish Conversation', 165], [4, 'COD-1', 'First Steps in Coding', 240], [5, 'POT-1', 'Pottery Workshop', 210], [6, 'CHO-1', 'Community Choir', 90], [7, 'BOK-1', 'Bookkeeping for Small Shops', 195] ] },
  classes: { cols: ['id', 'course_id', 'teacher_id', 'room', 'starts_on', 'ends_on', 'places'], types: ['INT PRIMARY KEY', 'INT NOT NULL REFERENCES courses (id)', 'INT REFERENCES teachers (id)', 'VARCHAR(30) NOT NULL', 'DATE NOT NULL', 'DATE NOT NULL', 'INT NOT NULL'], rows: [
    [1, 1, 2, 'Studio', '2025-09-08', '2025-11-24', 5], [2, 2, 3, 'Room 2', '2025-09-09', '2025-11-25', 4], [3, 2, 3, 'Room 2', '2025-09-11', '2025-11-27', 5], [4, 4, 5, 'Lab', '2025-09-10', '2025-12-10', 3], [5, 5, 4, 'Workshop', '2025-10-04', '2025-12-13', 3],
    [6, 6, null, 'Hall', '2025-10-06', '2025-12-15', 20], [7, 3, 3, 'Room 2', '2026-01-13', '2026-03-31', 6], [8, 4, 5, 'Lab', '2026-01-14', '2026-04-15', 3], [9, 1, 2, 'Studio', '2026-01-12', '2026-03-30', 5] ] },
  students: { cols: ['id', 'name', 'email', 'city', 'born_on'], types: ['INT PRIMARY KEY', 'VARCHAR(60) NOT NULL', 'VARCHAR(80)', 'VARCHAR(40) NOT NULL', 'DATE NOT NULL'], rows: [
    [1, 'Amina Yusuf', 'amina@example.com', 'Northgate', '1998-03-14'], [2, 'Daniel Weiss', 'daniel@example.com', 'Old Town', '1985-11-02'], [3, 'Carmen Ruiz', null, 'Rivermouth', '1972-07-29'], [4, 'Leo Fontaine', 'leo@example.com', 'Northgate', '2001-12-19'], [5, 'Grace Mbeki', 'grace@example.com', 'Eastfield', '1994-05-08'],
    [6, 'Ines Marques', 'ines@example.com', 'old town', '1989-09-30'], [7, 'Omar Farouk', null, 'Rivermouth', '2007-01-23'], [8, 'Hannah Vogel', 'hannah@example.com', 'Old Town', '1966-04-11'], [9, 'Kenji Mori', 'kenji@example.com', 'Eastfield', '2003-08-05'], [10, 'Rosa Delgado', 'rosa@example.com', 'Rivermouth', '1979-02-17'],
    [11, 'Piotr Zielinski', 'piotr@example.com', 'Northgate', '1991-06-26'], [12, 'Fatima Said', null, 'Northgate', '2008-10-03'], [13, 'Marcus Hale', 'marcus@example.com', 'Old Town', '1997-12-01'], [14, 'Sofia Lindgren', 'sofia@example.com', 'Rivermouth', '1983-08-21'] ] },
  enrolments: { cols: ['id', 'student_id', 'class_id', 'status', 'enrolled_on', 'score'], types: ['INT PRIMARY KEY', 'INT NOT NULL REFERENCES students (id)', 'INT NOT NULL REFERENCES classes (id)', "ENUM('enrolled', 'waiting', 'cancelled') NOT NULL", 'DATE NOT NULL', 'INT'], rows: [
    [1, 1, 1, 'enrolled', '2025-08-18', 88], [2, 2, 1, 'enrolled', '2025-08-19', 74], [3, 2, 2, 'enrolled', '2025-08-19', 67], [4, 6, 2, 'enrolled', '2025-08-21', 82], [5, 3, 1, 'enrolled', '2025-08-22', 91], [6, 11, 4, 'enrolled', '2025-08-25', 71], [7, 5, 1, 'cancelled', '2025-08-25', null],
    [8, 7, 2, 'enrolled', '2025-08-26', 59], [9, 1, 4, 'enrolled', '2025-08-28', 95], [10, 8, 2, 'enrolled', '2025-08-29', 93], [11, 9, 2, 'waiting', '2025-08-31', null], [12, 4, 1, 'enrolled', '2025-09-01', null], [13, 12, 4, 'enrolled', '2025-09-01', 48], [14, 9, 3, 'enrolled', '2025-09-02', 78],
    [15, 13, 4, 'waiting', '2025-09-03', null], [16, 10, 3, 'enrolled', '2025-09-04', 85], [17, 4, 5, 'enrolled', '2025-09-12', 80], [18, 6, 6, 'enrolled', '2025-09-15', null], [19, 3, 5, 'cancelled', '2025-09-16', null], [20, 10, 6, 'enrolled', '2025-09-20', null], [21, 7, 5, 'enrolled', '2025-09-22', 88],
    [22, 13, 6, 'enrolled', '2025-09-30', null], [23, 2, 7, 'enrolled', '2025-12-01', null], [24, 13, 8, 'enrolled', '2025-12-02', null], [25, 8, 7, 'enrolled', '2025-12-04', null], [26, 5, 8, 'enrolled', '2025-12-08', null], [27, 6, 7, 'enrolled', '2025-12-09', null] ] },
  payments: { cols: ['id', 'enrolment_id', 'amount', 'method', 'paid_at'], types: ['INT PRIMARY KEY', 'INT NOT NULL REFERENCES enrolments (id)', 'DECIMAL(8,2) NOT NULL', "ENUM('card', 'cash', 'transfer') NOT NULL", 'DATETIME NOT NULL'], rows: [
    [1, 1, 180, 'card', '2025-08-18 10:12:00'], [2, 2, 90, 'card', '2025-08-19 16:30:00'], [3, 3, 150, 'transfer', '2025-08-20 09:05:00'], [4, 4, 150, 'cash', '2025-08-21 17:45:00'], [5, 5, 180, 'card', '2025-08-22 12:20:00'], [6, 6, 120, 'card', '2025-08-25 11:00:00'], [7, 8, 75, 'cash', '2025-08-26 18:10:00'],
    [8, 9, 240, 'transfer', '2025-08-29 08:55:00'], [9, 10, 150, 'card', '2025-08-29 13:40:00'], [10, 12, 90, 'cash', '2025-09-01 17:20:00'], [11, 13, 240, 'card', '2025-09-02 10:35:00'], [12, 14, 150, 'card', '2025-09-02 15:10:00'], [13, 16, 150, 'transfer', '2025-09-05 09:30:00'], [14, 17, 210, 'card', '2025-09-12 11:15:00'],
    [15, 2, 90, 'card', '2025-09-15 16:05:00'], [16, 18, 90, 'cash', '2025-09-15 18:25:00'], [17, 8, 75, 'cash', '2025-09-19 18:00:00'], [18, 20, 90, 'card', '2025-09-20 12:45:00'], [19, 21, 105, 'cash', '2025-09-22 17:50:00'], [20, 6, 120, 'card', '2025-09-25 10:40:00'], [21, 22, 90, 'transfer', '2025-09-30 18:40:00'],
    [22, 21, 105, 'cash', '2025-10-20 17:30:00'], [23, 23, 165, 'card', '2025-12-01 14:00:00'], [24, 24, 120, 'card', '2025-12-02 16:15:00'], [25, 25, 165, 'transfer', '2025-12-04 09:20:00'] ] },
})

/** The model answer with one thing changed, for a wrong version of it. */
export const but = (sql: string, from: string, to: string) => { if (!sql.includes(from)) throw new Error(`Not in the model answer: ${from}`); return sql.replace(from, to) }

export const ratings = makeDb({ ...school.data,
  ratings: { cols: ['student_id', 'course_id', 'stars'], types: ['INT NOT NULL REFERENCES students (id)', 'INT NOT NULL REFERENCES courses (id)', 'INT NOT NULL CHECK (stars BETWEEN 1 AND 5), PRIMARY KEY (student_id, course_id)'], rows: [[1, 1, 3], [2, 2, 5], [3, 5, 4]] },
})
export const invoices = makeDb({ ...school.data,
  invoices: { cols: ['id', 'company', 'sent_on'], types: ['INT AUTO_INCREMENT PRIMARY KEY', 'VARCHAR(80) NOT NULL', 'DATE NOT NULL'], rows: [[1, 'Harbour Logistics', '2025-11-03'], [2, 'Miller Bakery', '2025-11-17']] },
  invoice_lines: { cols: ['id', 'invoice_id', 'course_id', 'people'], types: ['INT AUTO_INCREMENT PRIMARY KEY', 'INT NOT NULL REFERENCES invoices (id)', 'INT NOT NULL REFERENCES courses (id)', 'INT NOT NULL CHECK (people > 0)'], rows: [[1, 1, 2, 4], [2, 2, 7, 2]] },
})
