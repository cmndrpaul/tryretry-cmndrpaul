// PGlite ships its start-up files as .data, which some hosts refuse to serve. Packed as text they load anywhere and download at a third of the size.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
mkdirSync('public', { recursive: true })
writeFileSync('public/database.txt', gzipSync(readFileSync('node_modules/@electric-sql/pglite/dist/pglite.data'), { level: 9 }).toString('base64'))
