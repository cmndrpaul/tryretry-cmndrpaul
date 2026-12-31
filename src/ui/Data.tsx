import { useMemo, useState } from 'react'
import { rowsOf } from '../content/csv.ts'
import type { Files } from '../content/types.ts'
import { useLoading } from '../engine/packages.ts'
import type { Package, RunImage } from '../engine/run.ts'

/** The packages of a course on their way, shown inside the editor. Nothing once they are in place. */
export function Strip({ names, onRetry }: { names: readonly Package[]; onRetry: () => void }) {
  const l = useLoading()
  if (!l) return null
  const what = (l.failed ? names : l.names).join(', ').replace(/, ([^,]+)$/, ' and $1'), mb = (n: number) => Math.round(n / 1e6)
  if (l.failed) return <div className="strip bad" role="alert"><p>{what} did not load. Check your internet connection. Your progress is saved.</p><button onClick={onRetry}>Try again</button></div>
  const on = l.done < l.total
  return <div className="strip"><p role="status">{on ? `Getting ${what} ready` : `Starting ${what}`}{on && <span aria-hidden="true">, {mb(l.done)} of {Math.max(1, mb(l.total))} MB</span>}</p>{on && <small>Only the first time</small>}
    <span className={on ? '' : 'still'} role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={on ? Math.round((l.done / l.total) * 100) : undefined}><i style={{ width: on ? `${(l.done / l.total) * 100}%` : '100%' }} /></span></div>
}

/** What a program drew. Wide charts scroll, so that their words stay large enough to read. */
export const Charts = ({ images, label }: { images?: RunImage[]; label: string }) => <>{images?.map((c, i) => <figure className="result chart" key={i}><figcaption>{label}{images.length > 1 && ` ${i + 1}`}</figcaption>
  <div tabIndex={0}><img src={c.src} alt={c.alt} width={Math.round(c.w * 100)} height={Math.round(c.h * 100)} style={{ minWidth: Math.round(c.w * 50) }} /></div></figure>)}</>

const MOST = 50
/** The files that a program can read, one tab each. */
export function Folder({ files }: { files: Files }) {
  const names = Object.keys(files), [tab, setTab] = useState(names[0]), at = names.includes(tab) ? tab : names[0]
  const rows = useMemo(() => (/\.csv$/i.test(at) ? rowsOf(files[at]) : undefined), [files, at])
  const num = rows?.[0].map((_, c) => rows.length > 1 && rows.slice(1).every((r) => !r[c] || /^-?\d+(\.\d+)?$/.test(r[c])))
  return <div className="peek files"><div role="tablist" aria-label="Files you can use">{names.map((n) => <button key={n} role="tab" aria-selected={n === at} onClick={() => setTab(n)}>{n}</button>)}</div>
    <div className="scroll" tabIndex={0}>{rows ? <table className="data"><thead><tr>{rows[0].map((c, i) => <th key={i} className={num![i] ? 'num' : ''}>{c}</th>)}</tr></thead>
      <tbody>{rows.slice(1, MOST + 1).map((r, i) => <tr key={i}>{rows[0].map((_, c) => <td key={c} className={num![c] ? 'num' : ''}>{r[c]}</td>)}</tr>)}</tbody></table> : <pre>{files[at].trimEnd()}</pre>}</div>
    {rows && rows.length > MOST + 1 && <small>The first {MOST} of {rows.length - 1} rows</small>}</div>
}
