import type { Course, Lesson, Step, Unit } from './types.ts'
import list from './outline.gen.json' with { type: 'json' }

/** What the app knows about a course before its lessons are loaded. */
export type LessonInfo = Omit<Lesson, 'steps' | 'ending' | 'proof' | 'pictures'> & { steps: { t: Step['t'] }[] }
export type CourseInfo = Pick<Course, 'id' | 'title' | 'blurb' | 'outcomes' | 'lang'> & { units: (Omit<Unit, 'lessons'> & { lessons: LessonInfo[] })[] }

export const levels = ['Beginner', 'Intermediate', 'Advanced', 'Expert'] as const
export type Level = (typeof levels)[number]
export type Language = { id: string; name: string; mark: string; about: string; titles: [string, string, string, string]; topics: [string, string, string, string]; /** What the learner builds at the end of each level. */ builds: [string, string, string, string] }

export const languages: Language[] = [
  { id: 'sql', name: 'SQL', mark: 'SQL', about: 'Ask any database a question. The basics that work everywhere.',
    titles: ['Introduction to SQL', 'Intermediate SQL', 'Advanced SQL', 'Expert SQL'],
    topics: ['Filter, sort, group, first joins', 'All join types, subqueries, CTEs', 'Window functions, data modeling', 'Query tuning, hard analytics'],
    builds: ['A library database', 'A shop dashboard joining three databases', 'A small data warehouse', 'A fraud report over a million rows'] },
  { id: 'postgresql', name: 'PostgreSQL', mark: 'PG', about: 'The free database behind many modern apps.',
    titles: ['Introduction to PostgreSQL', 'Intermediate PostgreSQL', 'Advanced PostgreSQL', 'Expert PostgreSQL'],
    topics: ['Types, rules, keys, upserts', 'Views, transactions, functions', 'JSONB, indexes, text search', 'Query plans, locks, partitions'],
    builds: ['A clinic booking database', 'A stock system that refuses bad data', 'A product search engine', 'Ticket sales that survive a rush'] },
  { id: 'mysql', name: 'MySQL', mark: 'My', about: 'The database behind many websites and online shops.',
    titles: ['Introduction to MySQL', 'Intermediate MySQL', 'Advanced MySQL', 'Expert MySQL'],
    topics: ['Tables, dates, text, first joins', 'Harder joins, views, keys', 'Indexes, transactions, triggers', 'Tuning, locks, replication'],
    builds: ['An online shop database', 'A school enrolment system', 'Bank transfers that never lose money', 'A slow shop made fast'] },
  { id: 'python', name: 'Python', mark: 'Py', about: 'One language for scripts, data, websites and AI.',
    titles: ['Introduction to Python', 'Intermediate Python', 'Advanced Python', 'Expert Python'],
    topics: ['Variables, decisions, loops, functions', 'Files, errors, classes', 'Decorators, generators, tests', 'Async, speed, design patterns'],
    builds: ['A cashier that applies discount rules', 'An expense tracker that saves files', 'A logic engine that approves loans', 'A scheduler that runs jobs at once'] },
]

/** One card in a list of courses. Without an entry in `courses`, it is still being written. */
export type Card = { id: string; mark: string; title: string; level: Level; about: string }
export const cardsOf = (l: Language): Card[] => levels.map((level, i) => ({ id: `${l.id}-${i + 1}`, mark: l.mark, title: l.titles[i], level, about: `${l.topics[i]}. You build ${l.builds[i][0].toLowerCase()}${l.builds[i].slice(1)}.` }))
export const cards: Record<string, Card> = Object.fromEntries(languages.flatMap(cardsOf).map((c) => [c.id, c]))

const skill = (id: string, mark: string, title: string, level: Level, about: string): Card => ({ id, mark, title, level, about })
export type Career = { id: string; name: string; mark: string; does: string; path: Card[] }
/** Every path begins with a course that is open, so it can be started today. */
export const careers: Career[] = [
  { id: 'data-engineer', name: 'Data Engineer', mark: 'DE', does: 'Builds the pipelines that move and clean data.', path: [
    cards['sql-1'], cards['python-1'], cards['postgresql-1'], cards['sql-2'], cards['python-2'],
    skill('data-modeling', 'DM', 'Data modeling', 'Intermediate', 'Design tables that stay correct and quick as a company grows. You build the model of a delivery business.'),
    skill('pipelines', 'ETL', 'Pipelines', 'Advanced', 'Fetch, clean and load data on a schedule, and recover when a step fails.'),
    skill('warehousing', 'DW', 'Warehousing', 'Advanced', 'Keep years of data ready for reports, with facts, dimensions and history.'),
    skill('de-project', 'DE', 'Build a daily sales pipeline', 'Expert', 'Everything together: a pipeline that turns messy sales files into a report every morning.') ] },
  { id: 'data-scientist', name: 'Data Scientist', mark: 'DS', does: 'Finds patterns in data and builds predictions.', path: [
    cards['python-1'], cards['sql-1'], cards['python-2'],
    skill('pandas', 'pd', 'pandas', 'Intermediate', 'Load, clean, group and join whole tables in Python. You build a cleaned survey dataset.'),
    skill('statistics', 'σ', 'Statistics', 'Intermediate', 'Averages, spread, samples and tests, so you know when a difference is real.'),
    skill('charts', 'Ch', 'Charts', 'Intermediate', 'Pick the right chart and make it honest. You build a one-page visual report.'),
    skill('machine-learning', 'ML', 'Machine learning', 'Advanced', 'Train a model, test it fairly and explain what it learned.'),
    skill('ds-project', 'DS', 'Build a sales forecast', 'Expert', 'Everything together: predict next month\'s sales and show how sure you are.') ] },
  { id: 'software-engineer', name: 'Software Engineer', mark: 'SE', does: 'Builds the front and back of applications.', path: [
    cards['python-1'], cards['mysql-1'], cards['python-2'],
    skill('html-css', '<>', 'HTML and CSS', 'Beginner', 'Structure and style a web page that works on phones. You build a landing page.'),
    skill('javascript', 'JS', 'JavaScript', 'Beginner', 'Make pages react to people. You build a to-do app.'),
    skill('backend-apis', 'API', 'Backend APIs', 'Intermediate', 'Let apps talk to your database safely, with logins and clear errors.'),
    skill('react', 'Rx', 'React', 'Intermediate', 'Build large interfaces from small parts. You build a product catalog.'),
    skill('git-testing', 'git', 'Git and testing', 'Intermediate', 'Work with a team, keep history, and catch bugs before users do.'),
    skill('se-project', 'SE', 'Build a booking app', 'Expert', 'Everything together: a booking app with a database, an API and a website.') ] },
]

for (const k of careers) for (const c of k.path) cards[c.id] ??= c
const info = list.map((c) => ({ ...c, units: c.units.map((u) => ({ ...u, lessons: u.lessons.map((l) => ({ ...l, steps: l.steps.split(' ').map((t) => ({ t })) })) })) })) as CourseInfo[]
const place = Object.keys(cards)
/** Courses that are open, in the order of the lists above. */
export const courses: Record<string, CourseInfo> = Object.fromEntries(info.sort((a, b) => place.indexOf(a.id) - place.indexOf(b.id)).map((c) => [c.id, c]))

/** What must be finished before a course opens. Every level needs the level before it. Beginner courses are always open. */
const before = (path: string) => careers.find((k) => k.id === path)!.path.slice(0, -1).map((c) => c.id)
const skills: Record<string, string[]> = {
  'data-modeling': ['sql-2'], pipelines: ['python-2', 'sql-2'], warehousing: ['data-modeling'], 'de-project': before('data-engineer'),
  pandas: ['python-2'], statistics: ['pandas'], charts: ['pandas'], 'machine-learning': ['statistics'], 'ds-project': before('data-scientist'),
  'backend-apis': ['javascript'], react: ['html-css', 'javascript'], 'git-testing': ['python-1'], 'se-project': before('software-engineer'),
}
export const needs = (id: string): string[] => { const m = /^(.+)-([234])$/.exec(id); return m && languages.some((l) => l.id === m[1]) ? [`${m[1]}-${+m[2] - 1}`] : skills[id] ?? [] }

export const lessonsOf = <L,>(c: { units: { lessons: L[] }[] }): L[] => c.units.flatMap((u) => u.lessons)
const index = new Map<string, { course: CourseInfo; lesson: LessonInfo; index: number }>()
for (const course of Object.values(courses)) lessonsOf(course).forEach((lesson, i) => index.set(lesson.id, { course, lesson, index: i }))
export const findLesson = (id: string) => index.get(id)
export const stepId = (l: { id: string }, i: number) => `${l.id}:${i}`
