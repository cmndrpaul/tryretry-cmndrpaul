import { hasFiles, mainFile } from './files.ts'
import type { BuildStep, Step } from './types.ts'

type Draft = Omit<BuildStep, 'setup' | 't'> & { t: 'build' }
/** Gives each build step everything the steps before it made. */
export function chain(from: string, steps: (Exclude<Step, { t: 'build' }> | Draft)[]): Step[] {
  let now = from
  return steps.map((s) => {
    if (s.t !== 'build') return s
    // Code without a file name still lands in its own file when the project has several.
    const file = mainFile(s, ''), named = (t: string) => (file && t.trim() && !hasFiles(t) ? `=== ${file} ===\n${t}` : t)
    const setup = `${now}\n${named(s.given ?? '')}`
    now = `${setup}\n${named(s.solution)}`
    return { ...s, setup } as BuildStep
  })
}
