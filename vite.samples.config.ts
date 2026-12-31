import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, mergeConfig, type Plugin } from 'vite'
import base from './vite.config.ts'
import { short } from './scripts/outline.mjs'

/** The app with the sample courses of test/samples in place of the real ones. Only for looking at the engines:
 *  npx vite build -c vite.samples.config.ts && npx vite preview -c vite.samples.config.ts --port 4184 */
const here = new URL('test/samples/', import.meta.url), ids = readdirSync(here).filter((d) => d.endsWith('-sample'))
const samples: Plugin = {
  name: 'samples', enforce: 'pre',
  async load(id) {
    if (!id.split('?')[0].endsWith('/outline.gen.json')) return
    return JSON.stringify(await Promise.all(ids.map(async (d) => short((await import(new URL(`${d}/index.ts`, here).href)).default))))
  },
  transform(code, id) { if (id.endsWith('/content/load.ts')) return code.replace("import.meta.glob<Course>('./*/index.ts', { import: 'default' })", `{ ${ids.map((d) => `'./${d}/index.ts': () => import('/test/samples/${d}/index.ts').then((m) => m.default)`).join(', ')} }`) },
  generateBundle() { const from = new URL('src/photos/', import.meta.url); for (const f of readdirSync(from)) this.emitFile({ type: 'asset', fileName: `images/${f}`, source: readFileSync(new URL(f, from)) }) },
}
export default mergeConfig(base, defineConfig({ plugins: [samples], build: { outDir: 'dist-samples' }, preview: { port: 4184, strictPort: true } }))
