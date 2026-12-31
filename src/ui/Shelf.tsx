import { useLayoutEffect, useRef, useState } from 'react'
import { data } from '../content/sql-1/schema.ts'
import { photo, photoAlt } from './photos.ts'

type Item = { id: number; name: string; category: string; price: number }
const items: Item[] = data.products.rows.map((r) => ({ id: r[0] as number, name: r[1] as string, category: r[2] as string, price: r[3] as number }))
const asks: { label: string; sql: [string, string]; pick: (i: Item[]) => Item[] }[] = [
  { label: 'Under 100 pesos', sql: ['WHERE', 'price < 100'], pick: (i) => i.filter((x) => x.price < 100) },
  { label: 'Only coffee', sql: ['WHERE', "category = 'Coffee'"], pick: (i) => i.filter((x) => x.category === 'Coffee') },
  { label: 'Cheapest first', sql: ['ORDER BY', 'price'], pick: (i) => [...i].sort((a, b) => a.price - b.price) },
  { label: 'Anything iced', sql: ['WHERE', "name LIKE '%Iced%'"], pick: (i) => i.filter((x) => x.name.includes('Iced')) },
]

/** A café menu you can question. Matching items move to the front, just as rows come back from a query. */
export function Shelf() {
  const [at, setAt] = useState(0)
  const grid = useRef<HTMLOListElement>(null), was = useRef(new Map<string, DOMRect>())
  const hit = asks[at].pick(items), list = [...hit, ...items.filter((x) => !hit.includes(x))]
  useLayoutEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const el of grid.current!.children as unknown as HTMLElement[]) {
      const now = el.getBoundingClientRect(), old = was.current.get(el.dataset.id!)
      if (old && !calm && (old.left !== now.left || old.top !== now.top)) el.animate([{ transform: `translate(${old.left - now.left}px, ${old.top - now.top}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' })
    }
  }, [at])
  const ask = (i: number) => { for (const el of grid.current!.children as unknown as HTMLElement[]) was.current.set(el.dataset.id!, el.getBoundingClientRect()); setAt(i) }
  return <div className="shelf">
    <div className="asks" role="group" aria-label="Ask the menu a question">{asks.map((a, i) => <button key={a.label} aria-pressed={i === at} onClick={() => ask(i)}>{a.label}</button>)}</div>
    <pre><b>SELECT</b> name, price <b>FROM</b> products <span key={at} className="swap"><b>{asks[at].sql[0]}</b> {asks[at].sql[1]}</span>;</pre>
    <ol ref={grid}>{list.map((x) => <li key={x.id} data-id={x.id} className={hit.includes(x) ? '' : 'out'}><img src={photo(x.id)} alt={photoAlt[x.id]} width="160" height="160" /><span>{x.name}</span><b>{x.price}</b></li>)}</ol>
    <p role="status">{hit.length} of {items.length} rows returned</p>
  </div>
}
