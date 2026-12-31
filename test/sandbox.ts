import { readFileSync } from 'node:fs'
import { Worker } from 'node:worker_threads'
import type { PGlite } from '@electric-sql/pglite'
import { askDb, plainError } from '../src/engine/js/db.ts'
import type { JsDone, JsJob } from '../src/engine/js/program.ts'
import type { Out } from '../src/engine/js/worker.ts'

const texts: Record<string, string> = {}
const spare: Record<string, Worker[]> = {}
export const engineText = (name: string) => texts[name] ??= readFileSync(new URL(`../src/engine/gen/${name}.txt`, import.meta.url), 'utf8')
/** Runs a program in the very file the browser uses, in a fresh worker. */
export async function runJs(kind: 'js' | 'api', job: JsJob, db?: PGlite): Promise<JsDone> {
  const text = engineText(kind), make = () => new Worker(`globalThis.__port = require('node:worker_threads').parentPort;${text}`, { eval: true, stdout: true, stderr: true })
  const w = (spare[kind] ??= []).shift() ?? make()
  spare[kind].push(make()); spare[kind].at(-1)!.unref(); w.ref()
  try {
    return await new Promise<JsDone>((yes, no) => {
      const late = setTimeout(() => yes({ out: '', error: { code: 'TIMEOUT', message: 'Stopped after 8 seconds.' } }), 8000)
      w.on('error', no)
      w.on('message', async (m: Out) => {
        if ('done' in m) { clearTimeout(late); yes(m.done); return }
        try { w.postMessage({ answer: m.ask, value: await askDb(db!, m.what, m.args) }) } catch (e) { w.postMessage({ answer: m.ask, error: plainError(e) }) }
      })
      w.postMessage({ job })
    })
  } finally { w.terminate() }
}
