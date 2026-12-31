import { useLayoutEffect, useRef, useState } from 'react'
import { data as cafe } from '../content/sql-1/schema.ts'
import type { Db } from '../content/db.ts'
import type { Show, TableShow } from '../content/types.ts'
import { Icon } from './bits.tsx'
import { photo, photoAlt } from './photos.ts'

/** The table a column such as `bike_id` points at. */
const target = (c: string, data: Db['data']) => (c.endsWith('_id') ? Object.keys(data).find((t) => t.startsWith(c.slice(0, -3))) : undefined)

function Grid({ t, link, data, tones = {} }: { t: TableShow; link?: boolean; data: Db['data']; /** One color per table that is pointed at. */ tones?: Record<string, string> }) {
  const d = data[t.of]
  const rows = t.rows.map((id) => d.rows.find((r) => r[0] === id)!)
  return <div className={`grid-table ${t.label ? 'labelled' : ''}`}>
    <span className="table-name">{t.of}{t.note && <code>{t.note}</code>}</span>
    <table className="data"><thead><tr>{t.cols.map((c) => <th key={c} data-key={link && target(c, data) ? `from-${target(c, data)}` : undefined} className={typeof rows[0][d.cols.indexOf(c)] === 'number' ? 'num' : ''}>{c}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]} className={`${t.keep && !t.keep.includes(r[0] as number) ? 'out' : ''} ${t.row === r[0] ? 'picked' : ''}`}>
        {t.cols.map((c, i) => { const v = r[d.cols.indexOf(c)]
          const key = link && tones[target(c, data) ?? (c === 'id' ? t.of : '')]
          return <td key={c} className={`${typeof v === 'number' ? 'num' : ''} ${t.hi?.includes(c) || t.col === c ? 'hi' : ''} ${key ? `key-${key}` : ''}`}>
            {t.of === 'products' && data === cafe && c === 'name' && !link && <img src={photo(r[0] as number)} alt={photoAlt[r[0] as number]} width="26" height="26" />}{v ?? <em>NULL</em>}
            {t.label && t.row === r[0] && i === t.cols.length - 1 && <span className="tag row-tag">one row</span>}</td> })}</tr>)}</tbody></table>
    {t.label && <span className="tag col-tag">one column</span>}
  </div>
}

/** Orders on the left, the tables it points at on the right, with drawn lines between matching keys. */
function Linked({ tables, data }: { tables: TableShow[]; data: Db['data'] }) {
  const tones = Object.fromEntries(tables.slice(1).map((t, i) => [t.of, ['customers', 'products'][i]]))
  const box = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState<{ to: string; d: string }[]>([])
  useLayoutEffect(() => {
    const draw = () => {
      const el = box.current!, o = el.getBoundingClientRect(), left = el.querySelector('.grid-table table')!.getBoundingClientRect()
      const next = tables.slice(1).flatMap((t, i) => {
        const a = el.querySelector(`[data-key="from-${t.of}"]`)?.getBoundingClientRect(), b = el.querySelectorAll('.grid-table table')[i + 1]?.getBoundingClientRect()
        if (!a || !b || b.left < left.right + 20) return []
        const x1 = a.left + a.width / 2 - o.left, x2 = b.left - o.left - 3, y2 = b.top - o.top + 15
        return [{ to: t.of, d: i > 0 && y2 + 24 < left.bottom - o.top ? `M${left.right - o.left} ${y2 + 24}H${x2}` : i === 0 ? `M${x1} ${left.top - o.top}V${y2}H${x2}` : `M${x1} ${left.bottom - o.top}V${y2 + 24}H${x2}` }]
      })
      setLines(next)
    }
    draw()
    const ro = new ResizeObserver(draw); ro.observe(box.current!)
    return () => ro.disconnect()
  }, [tables])
  return <div className="linked" ref={box}>
    <svg aria-hidden="true">{lines.map((l) => <g key={l.to} className={`line-${tones[l.to]}`}><path d={l.d} markerEnd={`url(#tip-${l.to})`} /><marker id={`tip-${l.to}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" /></marker></g>)}</svg>
    <Grid t={tables[0]} link data={data} tones={tones} /><div>{tables.slice(1).map((t) => <Grid key={t.of} t={t} link data={data} tones={tones} />)}</div>
  </div>
}

export function Picture({ show, data }: { show: Show; data: Db['data'] }) {
  if (show.k === 'tables') return <div className="picture">{show.link ? <Linked tables={show.tables} data={data} /> : show.tables.map((t) => <Grid key={t.of} t={t} data={data} />)}</div>
  if (show.k === 'sessions') return <ol className="picture sessions">{show.who.map((w, i) => <li key={w} className={`who by${i}`}><b>{w}</b></li>)}{show.steps.map((s, i) => <li key={i} className={`by${s.by}`} style={{ gridRow: i + 2 }}><span className="n">{i + 1}</span><small>{show.who[s.by]}</small><code>{s.code}</code>{s.note && <em className={s.bad ? 'bad' : ''}>{s.note}</em>}</li>)}</ol>
  if (show.k === 'logic') return <div className="picture"><table className="data truth"><thead><tr><th>coffee?</th><th>stock over 30?</th><th>with AND</th><th>with OR</th></tr></thead><tbody>
    {[[1, 1], [1, 0], [0, 0]].map(([a, b], i) => <tr key={i}>{[a, b, a & b, a | b].map((v, j) => <td key={j} className={j > 1 ? (v ? 'yes' : 'no') : ''}>{j > 1 ? (v ? 'kept' : 'left out') : v ? 'yes' : 'no'}</td>)}</tr>)}</tbody></table></div>
  if (show.k === 'patterns') return <div className="picture patterns">{([["'Flat%'", 'Flat', ' White', 'starts with'], ["'%Latte'", 'Latte', 'Spanish ', 'ends with'], ["'%Tea%'", 'Tea', 'Calamansi Iced ', 'has it anywhere']] as const).map(([p, hit, rest, say], i) =>
    <div key={p}><code>{p}</code><span>{i ? rest : ''}<mark>{hit}</mark>{i ? '' : rest}</span><small>{say}</small></div>)}</div>
  if (show.k === 'sum') return <div className="picture sum"><div>{[290, 95, 255, 160].map((n) => <span key={n}>{n}</span>)}<span>...</span></div><Icon name="right" size={34} /><b>SUM</b><Icon name="right" size={34} /><strong>one number</strong></div>
  if (show.k === 'nest') return <div className="picture nest"><div>ROUND( <span>AVG(total)</span> , 2 )</div><p><b className="in">first</b> work out the average <b className="out">then</b> round it to 2 decimals</p></div>
  if (show.k === 'flow') return <ol className="picture flow">{[['FROM', 'find the table'], ['WHERE', 'drop rows'], ['SELECT', 'build columns'], ['ORDER BY', 'sort'], ['LIMIT', 'cut']].map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol>
  return <div className="picture mail"><header><b>Café owner</b><span>Monday, 8:04</span></header><p><strong>Questions for today</strong></p><p>Hi! Before our 10 o'clock meeting, can you check the menu, what to restock, who has no email, our sales, our best orders, which category earns the most, and who our top customers are? Thank you!</p></div>
}
