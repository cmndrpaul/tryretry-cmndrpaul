import { loadPyodide, type PyodideAPI } from 'pyodide'
import createPyodideModule from 'pyodide/pyodide.asm.mjs'
import wasmUrl from '../../node_modules/pyodide/pyodide.asm.wasm?url'
import { runPython } from './python.ts'

type Msg = { files: Blob } | { id: number; seed: string; sql: string; inputs?: string[] }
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
  try { postMessage({ id: m.id, result: runPython(await py, m.seed, m.sql, m.inputs) }) }
  catch (err) { postMessage({ id: m.id, result: { ok: false, error: { code: 'ENGINE', message: String((err as Error)?.message ?? err) } } }) }
}
