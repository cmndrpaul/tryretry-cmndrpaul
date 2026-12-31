import type { Check, Must, Option, Step } from './types.ts'

export { css, files, html, jsx, script } from './files.ts'

/** Short ways to write course steps. In every list of answers the right one comes first. */
type Pair = [text: string, why: string]
type Extra = Pick<Step, 'show' | 'db' | 'inputs' | 'files' | 'lang' | 'page' | 'file' | 'server' | 'requests'>
const options = (all: Pair[]): Option[] => all.map(([text, why], i) => (i ? { text, why } : { text, ok: true, why }))
export const read = (title: string, body: string, code?: string, x?: Extra & { fails?: boolean }): Step => ({ t: 'read', title, body, code, ...x })
export const ask = (q: string, answers: Pair[], x?: Extra & { code?: string }): Step => ({ t: 'choice', q, options: options(answers), ...x })
export const says = (q: string, code: string, answers: Pair[], x?: Extra & { probe?: string }): Step => ({ t: 'output', q, code, options: options(answers), ...x })
export const gap = (q: string, code: string, done: string, blanks: Pair[][], x?: Extra): Step => ({ t: 'blank', q, code, done, blanks: blanks.map(options), ...x })
export const order = (q: string, done: string, lines: Pair[], x?: Extra): Step => ({ t: 'order', q, done, lines: lines.map(([code, why]) => ({ code, why })), ...x })
type Task = Extra & { start?: string; solution: string; hint: string; done: string; ordered?: boolean; names?: boolean; must?: Must[]; mistakes?: [RegExp, string, string][]; probe?: { code: string; why: string }; checks?: Check[] }
const task = (t: 'write' | 'fix') => (q: string, { mistakes, start = '', ...x }: Task): Step => ({ t, q, start, ...x, mistakes: mistakes?.map(([when, why, example]) => ({ when, why, example })) })
export const write = task('write'), fix = task('fix')
export const check = (label: string, why: string, probe: string, example: string, rejects?: string): Check => ({ label, why, probe, example, rejects })
/** For web and React: `probe`, then the page is loaded again, then `reload`. */
export const checkSaved = (label: string, why: string, probe: string, reload: string, example: string): Check => ({ label, why, probe, reload, example })
