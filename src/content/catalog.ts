import type { Course, Lesson } from './types.ts'
import { sql1 } from './sql-1/index.ts'

export const courses: Record<string, Course> = { [sql1.id]: sql1 }

export const levels = ['Beginner', 'Intermediate', 'Advanced', 'Expert'] as const
export type Language = { id: string; name: string; art: string; titles: [string, string, string, string]; topics: [string, string, string, string] }

export const languages: Language[] = [
  { id: 'sql', name: 'SQL', art: ' .---. \n(=====)\n|=====|\n `---\' ',
    titles: ['Introduction to SQL', 'Intermediate SQL', 'Advanced SQL', 'Expert SQL'],
    topics: ['Select, filter, sort, total', 'Joins, GROUP BY, subqueries', 'Window functions, CTEs, design', 'Query tuning, hard analytics'] },
  { id: 'postgresql', name: 'PostgreSQL', art: ' [ {} ]\n  | |  \n [ {} ]\n  jsonb',
    titles: ['Introduction to PostgreSQL', 'Intermediate PostgreSQL', 'Advanced PostgreSQL', 'Expert PostgreSQL'],
    topics: ['Tables, types, first queries', 'Constraints, upserts, views', 'JSONB, indexes, functions', 'Query plans, locks, partitions'] },
  { id: 'mysql', name: 'MySQL', art: ' +--+--+\n |id|..|\n +--+--+\n mysql>',
    titles: ['Introduction to MySQL', 'Intermediate MySQL', 'Advanced MySQL', 'Expert MySQL'],
    topics: ['Tables, types, first queries', 'Joins, dates, keys', 'Indexes, transactions, triggers', 'Tuning, locks, replication'] },
  { id: 'python', name: 'Python', art: ' def f():\n   ...\n >>> f()\n >>> _ ',
    titles: ['Introduction to Python', 'Intermediate Python', 'Advanced Python', 'Expert Python'],
    topics: ['Variables, loops, functions', 'Files, errors, classes', 'Decorators, generators, tests', 'Async, speed, design patterns'] },
]

export type Career = { id: string; name: string; does: string; path: { title: string; course?: string }[] }
export const careers: Career[] = [
  { id: 'data-engineer', name: 'Data Engineer', does: 'Builds the pipelines that move and clean data.', path: [
    { title: 'Introduction to SQL', course: 'sql-1' }, { title: 'Introduction to Python' }, { title: 'Intermediate SQL' }, { title: 'PostgreSQL' }, { title: 'Data modeling' }, { title: 'Pipelines' }, { title: 'Warehousing' }, { title: 'Final project' } ] },
  { id: 'data-scientist', name: 'Data Scientist', does: 'Finds patterns and builds predictions.', path: [
    { title: 'Introduction to Python' }, { title: 'Introduction to SQL', course: 'sql-1' }, { title: 'pandas' }, { title: 'Statistics' }, { title: 'Charts' }, { title: 'Machine learning' }, { title: 'Final project' } ] },
  { id: 'software-engineer', name: 'Software Engineer', does: 'Builds the front and back of applications.', path: [
    { title: 'HTML and CSS' }, { title: 'JavaScript' }, { title: 'Introduction to Python' }, { title: 'Introduction to SQL', course: 'sql-1' }, { title: 'Backend APIs' }, { title: 'React' }, { title: 'Git and testing' }, { title: 'Final project' } ] },
]

export const lessonsOf = (c: Course) => c.units.flatMap((u) => u.lessons)
export function findLesson(id: string): { course: Course; lesson: Lesson; index: number } | undefined {
  for (const course of Object.values(courses)) {
    const index = lessonsOf(course).findIndex((l) => l.id === id)
    if (index >= 0) return { course, lesson: lessonsOf(course)[index], index }
  }
}
export const stepId = (l: Lesson, i: number) => `${l.id}:${i}`
