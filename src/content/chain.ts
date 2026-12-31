import type { BuildStep, Step } from './types.ts'

type Draft = Omit<BuildStep, 'setup' | 't'> & { t: 'build' }
/** Gives each build step everything the steps before it made. */
export function chain(from: string, steps: (Exclude<Step, { t: 'build' }> | Draft)[]): Step[] {
  let now = from
  return steps.map((s) => {
    if (s.t !== 'build') return s
    const setup = `${now}\n${s.given ?? ''}`
    now = `${setup}\n${s.solution}`
    return { ...s, setup } as BuildStep
  })
}
