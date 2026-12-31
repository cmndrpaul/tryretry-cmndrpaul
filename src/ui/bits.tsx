import { Fragment, type ReactNode } from 'react'
import { brand } from '../brand.ts'
import type { Table } from '../engine/run.ts'

/** Course text supports `code`, **bold** and blank lines. */
export function Rich({ text }: { text: string }) {
  return <>{text.split('\n\n').map((p, i) => <p key={i}><Inline text={p} /></p>)}</>
}
export function Inline({ text }: { text: string }) {
  return <>{text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((s, i): ReactNode =>
    s.length > 2 && s[0] === '`' ? <code key={i}>{s.slice(1, -1)}</code> : s.startsWith('**') ? <strong key={i}>{s.slice(2, -2)}</strong> : <Fragment key={i}>{s}</Fragment>)}</>
}

const paths = {
  close: 'M6 6l12 12M18 6L6 18', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', check: 'M5 12.5l4.5 4.5L19 7.5',
  dots: 'M5.5 12h.01M12 12h.01M18.500 12h.01', lock: 'M6.500 11h11v8.500h-11zM8.800 11V8a3.200 3.200 0 0 1 6.400 0v3', search: 'M10.500 4.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l4.500 4.500',
  reset: 'M4 5v5h5M4.6 10a8 8 0 1 1-.4 4.500', expand: 'M9 4H4v5M4 4l6.500 6.500M15 20h5v-5M20 20l-6.500-6.500', award: 'M12 3.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zM8.500 13.500L7 21l5-2.500 5 2.500-1.500-7.500', book: 'M12 6.500C10 5 7 4.500 4 5v13.500c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20', play: 'M8 5.500v13l10.500-6.500z',
  mail: 'M3.500 6h17v12.500h-17zM4 6.500l8 6.500 8-6.500',
  bulb: 'M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-1 1.200-1 2v.5h-5v-.5c0-.8-.4-1.500-1-2z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', moon: 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z',
}
export const Icon = ({ name, size = 22 }: { name: keyof typeof paths; size?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'check' || name === 'close' ? 2.6 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>

/** Shown where there is nothing yet: always in the middle, with a way forward. */
export const Empty = ({ icon, title, text, children, page }: { icon: keyof typeof paths; title: string; text: string; children?: ReactNode; page?: boolean }) => {
  const Title = page ? 'h1' : 'h2'
  return <><span className="empty-icon"><Icon name={icon} size={30} /></span><Title>{title}</Title><p>{text}</p>{children}</>
}

export const Logo = () => <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="8" fill="var(--navy)" /><path d={brand.mark} fill="none" stroke="var(--gold)" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" /></svg>

export function Bar({ done, total }: { done: number; total: number }) {
  return <span className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Progress"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></span>
}

/** What a Python program printed. */
export const Printed = ({ text, label, wide }: { text: string; label: string; wide?: boolean }) => <figure className={`result printed${wide ? ' wide' : ''}`}><figcaption>{label}</figcaption><pre tabIndex={0}>{text.replace(/\n$/, '')}</pre></figure>

export function Result({ table, label }: { table: Table; label: string }) {
  const shown = table.rows.slice(0, 50)
  const num = table.cols.map((_, c) => table.rows.length > 0 && table.rows.every((r) => r[c] === null || /^-?\d+(\.\d+)?$/.test(r[c]!)))
  return <figure className="result">
    <figcaption>{label} <span>{table.rows.length} {table.rows.length === 1 ? 'row' : 'rows'}{table.rows.length > 50 ? ', first 50 shown' : ''}</span></figcaption>
    <div className="scroll" tabIndex={0}><table className={`data ${table.cols[0] === 'QUERY PLAN' ? 'plan' : ''}`}>
      <thead><tr>{table.cols.map((c, i) => <th key={i} className={num[i] ? 'num' : ''}>{c}</th>)}</tr></thead>
      <tbody>{shown.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={num[j] ? 'num' : ''}>{v ?? <em>NULL</em>}</td>)}</tr>)}</tbody>
    </table></div>
  </figure>
}
