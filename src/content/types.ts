export type Option = { text: string; ok?: boolean; why: string }
/** A wrong answer we expect. `example` is run by the tests to prove the explanation really fires. */
export type Mistake = { when: RegExp; why: string; example: string }
export type Must = { has: RegExp; why: string }

export type Step =
  | { t: 'read'; title: string; body: string; code?: string; art?: string }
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
    }

export type Lesson = { id: string; title: string; summary: string; steps: Step[]; project?: boolean }
export type Unit = { title: string; lessons: Lesson[] }
export type Course = { id: string; title: string; blurb: string; schema: string; units: Unit[] }
export type CodeStep = Extract<Step, { t: 'write' | 'fix' }>
