// Packs the parts that run inside the sandbox into plain text, one file each. The app loads a part when a lesson needs it.
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
export const engines = {
  js: ['js/entry-js.ts'], api: ['js/entry-api.ts'], frame: ['web/frame.ts'], box: ['js/box.ts'],
  react: ['web/react-runtime.ts', 'development'], 'react-small': ['web/react-runtime.ts', 'production'],
}
const root = new URL('../', import.meta.url).pathname
export async function pack(name) {
  const [entry, mode = 'production'] = engines[name]
  const out = await build({ root, configFile: false, logLevel: 'error', mode, define: { 'process.env.NODE_ENV': JSON.stringify(mode) }, build: { write: false, minify: true, target: 'es2022', lib: { entry: `${root}src/engine/${entry}`, formats: ['iife'], name: '__engine' } } })
  // The text is put inside a <script>, so nothing in it may look like the end of one.
  return [out].flat()[0].output[0].code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '\\x3c!--').trim()
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(`${root}src/engine/gen`, { recursive: true })
  for (const name of Object.keys(engines)) writeFileSync(`${root}src/engine/gen/${name}.txt`, await pack(name))
}
