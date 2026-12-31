// The engines ship start-up files that some hosts refuse to serve (.data, .zip). Packed as text they load anywhere.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
mkdirSync('public', { recursive: true })
for (const [from, to] of [['@electric-sql/pglite/dist/pglite.data', 'database.txt'], ['pyodide/python_stdlib.zip', 'python.txt']])
  writeFileSync(`public/${to}`, gzipSync(readFileSync(`node_modules/${from}`), { level: 9 }).toString('base64'))
