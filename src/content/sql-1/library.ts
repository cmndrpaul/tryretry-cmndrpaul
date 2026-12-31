import { insert, makeDb, type Data } from '../db.ts'

export const books = [[1, 'Noli Me Tangere', 'José Rizal', 3], [2, 'El Filibusterismo', 'José Rizal', 2], [3, 'Dekada 70', 'Lualhati Bautista', 2], [4, 'Florante at Laura', 'Francisco Balagtas', 4], [5, 'The Old Man and the Sea', 'Ernest Hemingway', 1]]
export const members = [[1, 'Josefina Lim', '0900 555 0101'], [2, 'Arturo Salazar', '0900 555 0102'], [3, 'Hannah Cruz', '0900 555 0103'], [4, 'Benjie Aquino', null]]
export const notebook = [[1, 1, 1, '2025-09-01', '2025-09-10'], [2, 3, 2, '2025-09-02', null], [3, 1, 3, '2025-09-05', '2025-09-12'], [4, 5, 1, '2025-09-11', null], [5, 2, 3, '2025-09-12', '2025-09-20'], [6, 1, 2, '2025-09-15', null]]
/** The notebook as the learner receives it: members and the first six loans. */
export const given = `${insert('members', members)}\n${insert('loans', notebook)}`

/** The library after the learner has built it. A test checks that the build steps really end up here. */
export const libraryData: Data = {
  books: { cols: ['id', 'title', 'author', 'copies'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL CHECK (copies >= 0)'], rows: books },
  members: { cols: ['id', 'name', 'phone'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text UNIQUE'], rows: members },
  loans: { cols: ['id', 'book_id', 'member_id', 'borrowed_on', 'returned_on'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES books', 'int NOT NULL REFERENCES members', 'date NOT NULL', 'date'],
    rows: [...notebook.map((l) => (l[0] === 2 ? [...l.slice(0, 4), '2025-09-21'] : l)), [7, 4, 4, '2025-09-21', null]] },
}
export const library = makeDb(libraryData)
