import type { Package } from '../engine/run.ts'
import type { Db } from './db.ts'

export type { Package }
/** Text files that a Python program finds in its folder, by name: `{ 'sales.csv': 'day,cups\nMon,12\n' }`. */
export type Files = Record<string, string>

export type Lang = 'postgres' | 'mysql' | 'python'
export type Option = { text: string; ok?: boolean; why: string }
/** A wrong answer we expect. `example` is run by the tests to prove the explanation really fires. */
export type Mistake = { when: RegExp; why: string; example: string }
export type Must = { has: RegExp; why: string }

/** A picture above the question. `keep` fades the other rows, `hi` colors columns, `row` colors one row. */
export type TableShow = { of: string; cols: string[]; rows: number[]; hi?: string[]; keep?: number[]; row?: number; col?: string; label?: boolean; note?: string }
export type Show = { k: 'tables'; tables: TableShow[]; link?: boolean } | { k: 'sessions'; /** Two people at the same time, line by line. */ who: [string, string]; steps: { by: 0 | 1; code: string; note?: string; bad?: boolean }[] } | { k: 'logic' | 'patterns' | 'sum' | 'nest' | 'flow' | 'mail' }

/** One requirement of a build. `probe` runs after the learner's SQL and must give what the model answer gives. With `rejects`, the database must refuse it with that error code. `example` is a wrong build that fails this check. */
export type Check = { label: string; why: string; probe: string; rejects?: string; example: string }

/** `db` picks one of the course's practice databases. Without it, a step uses `main`. */
export type Step = { show?: Show; db?: string; /** What the learner "types" when a Python program asks. */ inputs?: string[]; /** Python only: files for this step, next to the ones of the course. */ files?: Files } & (
  | { t: 'read'; title: string; body: string; code?: string; /** The example shows an error on purpose. */ fails?: boolean }
  | { t: 'choice'; q: string; code?: string; options: Option[] }
  /** The tests run `code` and check that the right option is the true output. */
  | { t: 'output'; q: string; code: string; options: Option[] }
  /** `code` holds one ___ per entry in `blanks`. */
  | { t: 'blank'; q: string; code: string; blanks: Option[][]; done: string }
  | { t: 'order'; q: string; lines: { code: string; why: string }[]; done: string }
  | {
      t: 'write' | 'fix'; q: string; start: string; solution: string; done: string; hint: string
      /** Row order matters. */ ordered?: boolean
      /** Column names matter. */ names?: boolean
      must?: Must[]; mistakes?: Mistake[]
      /** Python only: extra code that tries the learner's functions with other values. */ probe?: { code: string; why: string }
    }
  /** The learner creates or changes tables. `setup` is the database before this step, and `given` is the part of it that we typed for them. */
  | { t: 'build'; q: string; start: string; solution: string; done: string; hint: string; setup: string; given?: string; /** Python only: tries the learner's code and shows the output. */ demo?: string; checks: Check[] }
  | { t: 'match'; q: string; rows: { label: string; answer: string; why: string }[]; bank: string[]; done: string }
)

export type Lesson = { id: string; title: string; summary: string; steps: Step[]; project?: boolean; /** File name for the learner's finished script. */ file?: string; /** What the file is, such as "library database". */ built?: string; /** Last lines of the downloaded file. */ ending?: string; /** How the tests try the finished file: answers it gets, and text it must print. */ proof?: { inputs?: string[]; has?: string } }
export type Unit = { title: string; lessons: Lesson[] }
export type Course = { id: string; title: string; blurb: string; outcomes: string[]; lang: Lang; dbs: Record<string, Db>; units: Unit[]; /** Python only: what the programs import. Downloaded when a lesson opens. */ packages?: Package[]; /** Python only: files that every step can read. */ files?: Files }
export type CodeStep = Extract<Step, { t: 'write' | 'fix' }>
export type BuildStep = Extract<Step, { t: 'build' }>
