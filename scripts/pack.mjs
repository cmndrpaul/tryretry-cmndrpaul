// The engines ship start-up files that some hosts refuse to serve (.data, .zip). Packed as text they load anywhere.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
mkdirSync('public', { recursive: true })
for (const [from, to] of [['@electric-sql/pglite/dist/pglite.data', 'database.txt'], ['pyodide/python_stdlib.zip', 'python.txt']])
  writeFileSync(`public/${to}`, gzipSync(readFileSync(`node_modules/${from}`), { level: 9 }).toString('base64'))
// Extensions are packed already. They load only for lessons that use them.
for (const x of ['pg_trgm', 'unaccent']) writeFileSync(`public/${x}.txt`, readFileSync(`node_modules/@electric-sql/pglite/dist/${x}.tar.gz`).toString('base64'))
