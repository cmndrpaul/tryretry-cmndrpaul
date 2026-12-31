import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

const lock = JSON.parse(readFileSync('node_modules/pyodide/pyodide-lock.json', 'utf8')).info
// Python looks for its engine by this exact file name.
const output = { assetFileNames: (f: { names: string[] }) => (f.names.includes('pyodide.asm.wasm') ? 'assets/[name][extname]' : 'assets/[name]-[hash][extname]') }
export default defineConfig({
  base: './',
  plugins: [react(), tailwind()],
  define: { __PY_LOCK__: JSON.stringify(lock) },
  worker: { format: 'es', rolldownOptions: { output } },
  build: { rolldownOptions: { output } },
  optimizeDeps: { exclude: ['@electric-sql/pglite', 'pyodide'] },
})
