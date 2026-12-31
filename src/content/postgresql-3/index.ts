import type { Course } from '../types.ts'
import { big, fuzzy, main, market, orders, ranked, searchable, shop, smart, tagged } from './data.ts'
import { finished } from './store.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'postgresql-3', title: 'Advanced PostgreSQL', lang: 'postgres', dbs: { main, orders, tagged, big, market, shop, searchable, ranked, fuzzy, smart, finished },
  blurb: 'Free product attributes, indexes that really get used, and a search that forgives typing mistakes. Take this after Intermediate PostgreSQL: you should know joins, views, transactions and simple functions.',
  outcomes: [
    'Store and search flexible data with jsonb, without losing order',
    'Turn JSON into rows, and rows into the document an app needs',
    'Choose the right index, and read in the plan whether it is used',
    'Page through large tables without slow or repeated pages',
    'Build a ranked search with accents, synonyms and typing mistakes',
    'Finish a product search engine with filters and suggestions',
  ],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
