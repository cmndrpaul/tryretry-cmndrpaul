// Puts the Python packages that courses can use in public/py, so browsers get them from our own site and from nowhere else.
// Only needed after an update of Pyodide: node scripts/packages.mjs <folder with the wheels of the same Pyodide release>
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const from = process.argv[2], lock = JSON.parse(readFileSync('node_modules/pyodide/pyodide-lock.json', 'utf8')).packages, list = {}
if (!from) throw new Error('Name the folder with the wheels.')
const add = (n) => {
  if (list[n]) return
  const { file_name: file, sha256, version, depends } = lock[n], raw = readFileSync(join(from, file))
  if (createHash('sha256').update(raw).digest('hex') !== sha256) throw new Error(`${file} is not the file that Pyodide expects.`)
  list[n] = { file, version, size: raw.length, needs: depends }
  depends.forEach(add)
}
;['numpy', 'pandas', 'matplotlib', 'scipy', 'scikit-learn'].forEach(add)
mkdirSync('public/py', { recursive: true })
for (const f of readdirSync('public/py')) rmSync(join('public/py', f))
for (const p of Object.values(list)) copyFileSync(join(from, p.file), join('public/py', p.file))
writeFileSync('src/engine/packages.gen.json', JSON.stringify(list, null, 1) + '\n')
console.log(Object.keys(list).length, 'files,', (Object.values(list).reduce((n, p) => n + p.size, 0) / 1e6).toFixed(1), 'MB')
