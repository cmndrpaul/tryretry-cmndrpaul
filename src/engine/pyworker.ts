import { loadPyodide, type PyodideAPI } from 'pyodide'
import createPyodideModule from 'pyodide/pyodide.asm.mjs'
import wasmUrl from '../../node_modules/pyodide/pyodide.asm.wasm?url'
import { install, prepare, runPython, warm } from './python.ts'
import type { Package } from './run.ts'

type Msg = { files: Blob } | { add: number; wheels: Blob[]; names: Package[] } | { id: number; seed: string; sql: string; inputs?: string[]; own?: Record<string, string> }
let py: Promise<PyodideAPI>
onmessage = async (e: MessageEvent<Msg>) => {
  const m = e.data
  if ('files' in m) {
    const { python, abi_version, version, platform } = __PY_LOCK__
    py = loadPyodide({
      createPyodideModule, indexURL: new URL('.', new URL(wasmUrl, self.location.href)).href, stdLibURL: URL.createObjectURL(m.files),
      lockFileContents: JSON.stringify({ info: { arch: 'wasm32', python, abi_version, version, platform }, packages: {} }), packageBaseUrl: './',
    } as Parameters<typeof loadPyodide>[0])
    py.then(() => postMessage({ ready: true }), (err) => postMessage({ fatal: String(err?.message ?? err) }))
    return
  }
  if ('add' in m) {
    try { const p = await py; for (const w of m.wheels) install(p, await w.arrayBuffer()); warm(p, m.names); postMessage({ added: m.add }) }
    catch (err) { postMessage({ added: m.add, failed: String((err as Error)?.message ?? err).trim().split('\n').at(-1) }) }
    return
  }
  try {
    const p = await py
    prepare(p, `${m.seed}\n${m.sql}`)
    postMessage({ started: m.id })
    postMessage({ id: m.id, result: runPython(p, m.seed, m.sql, m.inputs, m.own) })
  }
  catch (err) { postMessage({ id: m.id, result: { ok: false, error: { code: 'ENGINE', message: String((err as Error)?.message ?? err) } } }) }
}
