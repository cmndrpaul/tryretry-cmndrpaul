import { readdirSync, readFileSync } from 'node:fs'
import { mergeConfig, type Plugin } from 'vite'
import base from '../../vite.config.ts'
import { outline } from '../../src/content/all.ts'
import { readSample, samples } from './samples.ts'

/** Builds the app with the sample courses added, for test/play.mjs only. The real build does not know them.
 *  npx vite build -c test/samples/vite.config.ts --outDir dist-samples && npx vite preview -c test/samples/vite.config.ts --outDir dist-samples --port 4185 */
const glob = "import.meta.glob<Course>('./*/index.ts', { import: 'default' })"
const add: Plugin = {
  name: 'samples', enforce: 'pre',
  async transform(code, id) {
    if (id.endsWith('content/outline.gen.json')) return JSON.stringify([...JSON.parse(code), ...await Promise.all(samples.map(async (s) => outline(await readSample(s))))])
    if (!id.endsWith('content/load.ts')) return
    if (!code.includes(glob)) throw new Error('load.ts has changed. Update test/samples/vite.config.ts.')
    return code.replace(glob, `{ ...${glob}, ${samples.map((s) => `'./${s}/index.ts': () => import('/test/samples/${s}/index.ts').then((m) => m.default as Course)`).join(', ')} }`)
  },
  // The web samples borrow photos from the app.
  generateBundle() { const from = new URL('../../src/photos/', import.meta.url); for (const f of readdirSync(from)) this.emitFile({ type: 'asset', fileName: `images/${f}`, source: readFileSync(new URL(f, from)) }) },
}
export default mergeConfig(base, { plugins: [add] })
