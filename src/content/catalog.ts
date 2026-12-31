import type { Course, Lesson } from './types.ts'
import { sql1 } from './sql-1/index.ts'

export const courses: Record<string, Course> = { [sql1.id]: sql1 }

export const levels = ['Beginner', 'Intermediate', 'Advanced', 'Expert'] as const
export type Language = { id: string; name: string; titles: [string, string, string, string]; topics: [string, string, string, string]; /** What the learner builds at the end of each level. */ builds: [string, string, string, string] }

export const languages: Language[] = [
  { id: 'sql', name: 'SQL',
    titles: ['Introduction to SQL', 'Intermediate SQL', 'Advanced SQL', 'Expert SQL'],
    topics: ['Filter, sort, group, first joins', 'All join types, subqueries, CTEs', 'Window functions, data modeling', 'Query tuning, hard analytics'],
    builds: ['A library database', 'A shop dashboard joining three databases', 'A small data warehouse', 'A fraud report over a million rows'] },
  { id: 'postgresql', name: 'PostgreSQL',
    titles: ['Introduction to PostgreSQL', 'Intermediate PostgreSQL', 'Advanced PostgreSQL', 'Expert PostgreSQL'],
    topics: ['Tables, types, first queries', 'Constraints, upserts, views', 'JSONB, indexes, functions', 'Query plans, locks, partitions'],
    builds: ['A clinic booking database', 'A stock system that refuses bad data', 'A product search engine', 'Ticket sales that survive a rush'] },
  { id: 'mysql', name: 'MySQL',
    titles: ['Introduction to MySQL', 'Intermediate MySQL', 'Advanced MySQL', 'Expert MySQL'],
    topics: ['Tables, types, first queries', 'Joins, dates, keys', 'Indexes, transactions, triggers', 'Tuning, locks, replication'],
    builds: ['An online shop database', 'A school enrolment system', 'Bank transfers that never lose money', 'A slow shop made fast'] },
  { id: 'python', name: 'Python',
    titles: ['Introduction to Python', 'Intermediate Python', 'Advanced Python', 'Expert Python'],
    topics: ['Variables, loops, functions', 'Files, errors, classes', 'Decorators, generators, tests', 'Async, speed, design patterns'],
    builds: ['A cashier that applies discount rules', 'An expense tracker that saves files', 'A logic engine that approves loans', 'A scheduler that runs jobs at once'] },
]

export type Career = { id: string; name: string; does: string; path: { title: string; course?: string }[] }
export const careers: Career[] = [
  { id: 'data-engineer', name: 'Data Engineer', does: 'Builds the pipelines that move and clean data.', path: [
    { title: 'Introduction to SQL', course: 'sql-1' }, { title: 'Introduction to Python' }, { title: 'Intermediate SQL' }, { title: 'PostgreSQL' }, { title: 'Data modeling' }, { title: 'Pipelines' }, { title: 'Warehousing' }, { title: 'Build: a daily sales pipeline' } ] },
  { id: 'data-scientist', name: 'Data Scientist', does: 'Finds patterns and builds predictions.', path: [
    { title: 'Introduction to Python' }, { title: 'Introduction to SQL', course: 'sql-1' }, { title: 'pandas' }, { title: 'Statistics' }, { title: 'Charts' }, { title: 'Machine learning' }, { title: 'Build: a sales forecast' } ] },
  { id: 'software-engineer', name: 'Software Engineer', does: 'Builds the front and back of applications.', path: [
    { title: 'HTML and CSS' }, { title: 'JavaScript' }, { title: 'Introduction to Python' }, { title: 'Introduction to SQL', course: 'sql-1' }, { title: 'Backend APIs' }, { title: 'React' }, { title: 'Git and testing' }, { title: 'Build: a booking app' } ] },
]

export const lessonsOf = (c: Course) => c.units.flatMap((u) => u.lessons)
export function findLesson(id: string): { course: Course; lesson: Lesson; index: number } | undefined {
  for (const course of Object.values(courses)) {
    const index = lessonsOf(course).findIndex((l) => l.id === id)
    if (index >= 0) return { course, lesson: lessonsOf(course)[index], index }
  }
}
export const stepId = (l: Lesson, i: number) => `${l.id}:${i}`
