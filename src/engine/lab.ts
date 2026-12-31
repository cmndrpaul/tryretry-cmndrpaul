import type { Lang } from '../content/types.ts'
import { askData } from './client.ts'
import type { ToBox } from './js/box.ts'
import type { JsDone, JsJob } from './js/program.ts'
import type { Out } from './js/worker.ts'
import type { Tools } from './mark.ts'
import { frameText, reactText, runPage } from './web/page.ts'

/** Runs JavaScript programs for the app, in a worker inside a sandboxed frame. The frame has another origin than the app, so nothing in it can see the learner's account. */
type Box = { el: HTMLIFrameElement; ready: Promise<MessagePort>; kind: 'js' | 'api' }
let box: Box | undefined
const get = { js: () => import('./gen/js.txt?raw'), api: () => import('./gen/api.txt?raw') }

function open(kind: 'js' | 'api'): Box {
  if (box?.kind === kind && box.el.isConnected) return box
  shut()
  const el = document.createElement('iframe')
  el.setAttribute('sandbox', 'allow-scripts'); el.hidden = true; el.title = 'Practice space'; el.className = 'practice-frame'
  const ready = Promise.all([import('./gen/box.txt?raw'), get[kind]()]).then(([a, b]) => new Promise<MessagePort>((resolve, reject) => {
    const late = setTimeout(() => reject(new Error('It did not start.')), 8000)
    const hello = (e: MessageEvent) => { if (e.source !== el.contentWindow || e.data !== 'hello' || !e.ports[0]) return; clearTimeout(late); removeEventListener('message', hello); e.ports[0].postMessage({ text: b.default } satisfies ToBox); resolve(e.ports[0]) }
    addEventListener('message', hello)
    el.srcdoc = `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:"><script>${a.default}</script>`
    document.body.append(el)
  }))
  const made = box = { el, ready, kind }
  ready.catch(() => { if (box === made) shut() })
  return made
}
function shut() { box?.el.remove(); box = undefined }

let queue: Promise<unknown> = Promise.resolve()
/** One program at a time, because they share the practice database. */
const runJs: Tools['js'] = (kind, job, seed) => { const r = queue.then(() => run(kind, job, seed)); queue = r; return r }
async function run(kind: 'js' | 'api', job: JsJob, seed: string): Promise<JsDone> {
  const bad = (code: string, message: string): JsDone => ({ out: '', error: { code, message } })
  let port: MessagePort
  try {
    port = await open(kind).ready
    if (kind === 'api') { const r = await askData('reset', [seed]); if (r.error) return bad(String(r.error.code ?? 'ENGINE'), String(r.error.message)) }
  } catch (e) { return bad('ENGINE', String((e as Error)?.message ?? e)) }
  return new Promise((resolve) => {
    const end = (d: JsDone, close?: boolean) => { clearTimeout(late); port.onmessage = null; if (close) shut(); resolve(d) }
    const late = setTimeout(() => end(bad('TIMEOUT', 'Stopped after 8 seconds.'), true), 8000)
    port.onmessage = async ({ data }: MessageEvent<Out | { failed: string }>) => {
      if ('done' in data) end(data.done)
      else if ('failed' in data) end(bad('ENGINE', data.failed), true)
      else if (data.what === 'query' || data.what === 'exec') { const r = await askData(data.what, data.args); port.postMessage({ answer: data.ask, ...r }) }
    }
    port.postMessage({ job })
  })
}
export const tools: Tools = { js: runJs, page: (job) => runPage(job) }
/** Fetches what a lesson needs before the first Run. */
export function warm(lang: Lang) { if (lang === 'js' || lang === 'api') open(lang); else { shut(); frameText(); if (lang === 'react') reactText() } }
