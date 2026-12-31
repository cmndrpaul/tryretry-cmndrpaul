import { Fragment, type ReactNode } from 'react'
import type { Table } from '../engine/run.ts'

/** Course text supports `code`, **bold** and blank lines. */
export function Rich({ text }: { text: string }) {
  return <>{text.split('\n\n').map((p, i) => <p key={i}><Inline text={p} /></p>)}</>
}
export function Inline({ text }: { text: string }) {
  return <>{text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((s, i): ReactNode =>
    s.length > 2 && s[0] === '`' ? <code key={i}>{s.slice(1, -1)}</code> : s.startsWith('**') ? <strong key={i}>{s.slice(2, -2)}</strong> : <Fragment key={i}>{s}</Fragment>)}</>
}

export function Bar({ done, total, cells = 20 }: { done: number; total: number; cells?: number }) {
  const n = total ? Math.round((done / total) * cells) : 0
  return <span className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Progress">
    [<b>{'#'.repeat(n)}</b><i>{'.'.repeat(cells - n)}</i>]</span>
}

export const Art = ({ children, className = '' }: { children: string; className?: string }) => <pre className={`art ${className}`} aria-hidden="true">{children}</pre>

export function Result({ table, label }: { table: Table; label: string }) {
  const shown = table.rows.slice(0, 50)
  const num = table.cols.map((_, c) => table.rows.length > 0 && table.rows.every((r) => r[c] === null || /^-?\d+(\.\d+)?$/.test(r[c]!)))
  return <figure className="result">
    <figcaption>{label} <span>{table.rows.length} {table.rows.length === 1 ? 'row' : 'rows'}{table.rows.length > 50 ? ', first 50 shown' : ''}</span></figcaption>
    <div className="scroll" tabIndex={0}><table>
      <thead><tr>{table.cols.map((c, i) => <th key={i} className={num[i] ? 'num' : ''}>{c}</th>)}</tr></thead>
      <tbody>{shown.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={num[j] ? 'num' : ''}>{v ?? <em>NULL</em>}</td>)}</tr>)}</tbody>
    </table></div>
  </figure>
}
