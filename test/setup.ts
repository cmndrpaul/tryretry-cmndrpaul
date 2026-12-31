import { spawnSync } from 'node:child_process'
/** Packs the engines once, before the tests start. */
export default () => { const r = spawnSync(process.execPath, ['scripts/engines.mjs'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' }); if (r.status) throw new Error(r.stderr) }
