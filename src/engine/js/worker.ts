import { lostPromise, runProgram, type JsDone, type JsJob } from './program.ts'

type In = { job: JsJob } | { answer: number; value?: unknown; error?: Record<string, unknown> }
export type Out = { done: JsDone } | { ask: number; what: 'query' | 'exec' | 'crypto'; args: unknown[] }
type Port = { postMessage(m: Out): void; on?(e: 'message', f: (m: In) => void): void; onmessage?: ((e: MessageEvent<In>) => void) | null }

/** The same worker runs in a browser and, for the tests, in Node.js, where `__port` stands in for the page. */
export function serve(packages: Record<string, Record<string, unknown>>, outside = false) {
  const g = globalThis as unknown as { __port?: Port; process?: { on(e: string, f: (x: unknown) => void): void } }, port = g.__port ?? (self as unknown as Port), post = port.postMessage.bind(port)
  const waiting = new Map<number, { yes: (v: unknown) => void; no: (e: Error) => void }>()
  let n = 0
  if (g.__port) g.process?.on('unhandledRejection', lostPromise)
  const ask = (what: 'query' | 'exec' | 'crypto', args: unknown[]) => new Promise((yes, no) => { waiting.set(++n, { yes, no }); post({ ask: n, what, args }) })
  const hear = async (m: In) => {
    if ('job' in m) { post({ done: await runProgram(m.job, packages, outside ? ask : undefined) }); return }
    const w = waiting.get(m.answer); waiting.delete(m.answer)
    if (m.error) w?.no(Object.assign(new Error(String(m.error.message)), m.error)); else w?.yes(m.value)
  }
  if (port.on) port.on('message', hear); else port.onmessage = (e) => hear(e.data)
}
