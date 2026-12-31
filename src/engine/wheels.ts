import list from './packages.gen.json' with { type: 'json' }

/** The Python packages in public/py, listed by scripts/packages.mjs. */
export const packages = list as Record<string, { file: string; version: string; size: number; needs: string[] }>
/** The packages and everything they need, in the order to install them. */
export function closure(names: readonly string[]) {
  const all = new Set<string>(), add = (n: string) => { if (!all.has(n)) { packages[n].needs.forEach(add); all.add(n) } }
  names.forEach(add)
  return [...all]
}
