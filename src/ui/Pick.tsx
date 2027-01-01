import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from './bits.tsx'

type Option = { id: string; name: string; count: number }
/** Our own dropdown. With no value it reads "All results". */
export function Pick({ label, value, options, onPick }: { label: string; value?: string; options: Option[]; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), list = useId()
  const rows = () => [...box.current!.querySelectorAll<HTMLElement>('[role=option]')]
  const name = options.find((o) => o.id === value)?.name ?? 'All results'
  const shut = () => { setOpen(false); button.current!.focus() }
  useEffect(() => {
    if (!open) return
    // On a very short screen the page moves so the whole list shows.
    box.current!.querySelector('[role=listbox]')!.scrollIntoView({ block: 'nearest' })
    ;(rows().find((r) => r.ariaSelected === 'true') ?? rows()[0]).focus()
    const out = (e: Event) => { if (!box.current!.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', out)
    return () => removeEventListener('pointerdown', out)
  }, [open])
  const keys = (e: KeyboardEvent) => {
    if (!open) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true) } return }
    if (e.key === 'Escape') { e.preventDefault(); return shut() }
    // Focus goes back first, so Tab moves on from the button.
    if (e.key === 'Tab') return shut()
    const all = rows(), at = all.indexOf(document.activeElement as HTMLElement), n = all.length
    const letter = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey ? e.key.toLowerCase() : ''
    const to = e.key === 'ArrowDown' ? all[(at + 1) % n] : e.key === 'ArrowUp' ? all[(at - 1 + n) % n] : e.key === 'Home' ? all[0] : e.key === 'End' ? all[n - 1]
      : letter ? [...all.slice(at + 1), ...all.slice(0, at + 1)].find((r) => r.textContent!.toLowerCase().startsWith(letter)) : undefined
    if (to) { e.preventDefault(); to.focus() }
  }
  return <div className="pick" ref={box} onKeyDown={keys}>
    <button ref={button} type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={list} aria-label={`${label}: ${name}`} onClick={() => setOpen(!open)}><span>{name}</span><Icon name="down" size={16} /></button>
    <div id={list} role="listbox" aria-label={label} hidden={!open}>{options.map((o) => <button key={o.id} type="button" role="option" tabIndex={-1} aria-selected={o.id === value} onClick={() => { onPick(o.id); shut() }}>
      <Icon name="check" size={16} /><span>{o.name}</span><i>{o.count}</i></button>)}</div>
  </div>
}
