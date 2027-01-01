import type { Package } from '../engine/run.ts'
import type { Db } from './db.ts'

export type { Package }
/** Text files that a Python program finds in its folder, by name: `{ 'sales.csv': 'day,cups\nMon,12\n' }`. */
export type Files = Record<string, string>

export type Lang = 'postgres' | 'mysql' | 'python' | 'js' | 'web' | 'react' | 'api'
export type Option = { text: string; ok?: boolean; why: string }
/** A wrong answer we expect. `example` is run by the tests to prove the explanation really fires. */
export type Mistake = { when: RegExp; why: string; example: string }
export type Must = { has: RegExp; why: string }

/** A picture above the question. `keep` fades the other rows, `hi` colors columns, `row` colors one row. */
export type TableShow = { of: string; cols: string[]; rows: number[]; hi?: string[]; keep?: number[]; row?: number; col?: string; label?: boolean; note?: string }
export type Show = { k: 'tables'; tables: TableShow[]; link?: boolean } | { k: 'sessions'; /** Two people at the same time, line by line. */ who: [string, string]; steps: { by: 0 | 1; code: string; note?: string; bad?: boolean }[] } | { k: 'logic' | 'patterns' | 'sum' | 'nest' | 'flow' | 'mail' }

/** One requirement of a build. `probe` runs after the learner's SQL and must give what the model answer gives. With `rejects`, the database must refuse it with that error code. `example` is a wrong build that fails this check. */
export type Check = { label: string; why: string; probe: string; rejects?: string; example: string; /** Web and React only: a second probe, after the page was loaded again with its saved data. */ reload?: string }

/** One request to a learner's server: `'GET /books'`, or `'POST /books {"title": "Dune"}'`. `keep` remembers one field of the answer, and later requests can use it as `{field}`. */
export type Ask = string | { send: string; body?: unknown; headers?: Record<string, string>; keep?: string }
/** What the server answered. */
export type Reply = { send: string; sent?: string; status: number; type: string; text: string; extra: [string, string][] }

/** `db` picks one of the course's practice databases. Without it, a step uses `main`. */
export type Step = { show?: Show; db?: string; /** What the learner "types" when a Python program asks. */ inputs?: string[]; /** Python only: files for this step, next to the ones of the course. */ files?: Files
  /** Another language than the rest of the course. */ lang?: Lang
  /** Files that are there already, written with `files`, `html`, `css`, `script` or `jsx`. The learner can read them. */ page?: string
  /** The file that code without a file name belongs to, such as `style.css`. */ file?: string
  /** A practice server for `fetch`: code with `export default (request) => new Response(...)`. */ server?: string
  /** API only: requests that are sent to the learner's program on every run. */ requests?: Ask[] } & (
  | { t: 'read'; title: string; body: string; code?: string; /** The example shows an error on purpose. */ fails?: boolean }
  | { t: 'choice'; q: string; code?: string; options: Option[] }
  /** The tests run `code` and check that the right option is the true output. */
  | { t: 'output'; q: string; code: string; options: Option[]; /** Web and React only: gives the true answer. Without it, the answer is the text on the page. */ probe?: string }
  /** `code` holds one ___ per entry in `blanks`. */
  | { t: 'blank'; q: string; code: string; blanks: Option[][]; done: string }
  | { t: 'order'; q: string; lines: { code: string; why: string }[]; done: string }
  | {
      t: 'write' | 'fix'; q: string; start: string; solution: string; done: string; hint: string
      /** Row order matters. */ ordered?: boolean
      /** Column names matter. */ names?: boolean
      must?: Must[]; mistakes?: Mistake[]
      /** Python and JavaScript only: extra code that tries the learner's functions with other values. */ probe?: { code: string; why: string }
      /** JavaScript, web, React and API: requirements with a reason for each. */ checks?: Check[]
    }
  /** The learner creates or changes tables. `setup` is the database before this step, and `given` is the part of it that we typed for them. */
  | { t: 'build'; q: string; start: string; solution: string; done: string; hint: string; setup: string; given?: string; /** Tries the learner's code and shows the output. For React, code that shows the new part on the page. */ demo?: string; checks: Check[] }
  | { t: 'match'; q: string; rows: { label: string; answer: string; why: string }[]; bank: string[]; done: string }
)

export type Lesson = { id: string; title: string; summary: string; steps: Step[]; project?: boolean; /** Another language than the rest of the course. */ lang?: Lang; /** File name for the learner's finished script. */ file?: string; /** What the file is, such as "library database". */ built?: string; /** Text languages: earlier lessons with a file. What was built there comes first in this one. */ uses?: string[]; /** Web and React: pictures whose names the code puts together, such as `images/${id}.webp`. They travel inside the downloaded file. */ pictures?: string[]; /** Last lines of the downloaded file. */ ending?: string; /** How the tests try the finished file: answers it gets, and text it must print. */ proof?: { inputs?: string[]; has?: string } }
export type Unit = { title: string; lessons: Lesson[] }
export type Course = { id: string; title: string; blurb: string; outcomes: string[]; lang: Lang; dbs: Record<string, Db>; units: Unit[]; /** Python only: what the programs import. Downloaded when a lesson opens. */ packages?: Package[]; /** Python only: files that every step can read. */ files?: Files }
export type CodeStep = Extract<Step, { t: 'write' | 'fix' }>
export type BuildStep = Extract<Step, { t: 'build' }>
