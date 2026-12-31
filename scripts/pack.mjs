// The engines ship start-up files that some hosts refuse to serve (.data, .zip). Packed as text they load anywhere.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
mkdirSync('public', { recursive: true })
for (const [from, to] of [['@electric-sql/pglite/dist/pglite.data', 'database.txt'], ['pyodide/python_stdlib.zip', 'python.txt']])
  writeFileSync(`public/${to}`, gzipSync(readFileSync(`node_modules/${from}`), { level: 9 }).toString('base64'))
// The Python packages in public/py must belong to the Pyodide version we ship.
const lock = JSON.parse(readFileSync('node_modules/pyodide/pyodide-lock.json', 'utf8')).packages
for (const [n, p] of Object.entries(JSON.parse(readFileSync('src/engine/packages.gen.json', 'utf8'))))
  if (lock[n].file_name !== p.file || createHash('sha256').update(readFileSync(`public/py/${p.file}`)).digest('hex') !== lock[n].sha256) throw new Error(`public/py/${p.file} does not match this version of Pyodide. Run scripts/packages.mjs.`)
// Extensions are packed already. They load only for lessons that use them.
for (const x of ['pg_trgm', 'unaccent']) writeFileSync(`public/${x}.txt`, readFileSync(`node_modules/@electric-sql/pglite/dist/${x}.tar.gz`).toString('base64'))
