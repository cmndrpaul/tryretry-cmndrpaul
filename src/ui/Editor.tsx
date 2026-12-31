import { useEffect, useRef, useState } from 'react'
import { minimalSetup, EditorView } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { keymap, lineNumbers, placeholder } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { sql, SQLDialect } from '@codemirror/lang-sql'
import { tags as t } from '@lezer/highlight'
import { Icon } from './bits.tsx'

/** Only real SQL words are colored. The full PostgreSQL list also marks common column names such as "name". */
const dialect = SQLDialect.define({
  keywords: 'select from where and or not in between like ilike is null as distinct order by asc desc limit offset group having join left right inner outer full cross on using union all except intersect with recursive case when then else end exists insert into values update set delete create table drop alter primary key references default unique true false over partition',
  types: 'int integer bigint numeric decimal text varchar char date timestamp boolean',
  builtin: 'count sum avg min max round coalesce',
  doubleQuotedStrings: false,
})
const colors = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--gold)', fontWeight: '600' },
  { tag: [t.string, t.special(t.string)], color: '#a9cbf8' },
  { tag: t.standard(t.name), color: '#a9cbf8' },
  { tag: [t.number, t.bool, t.null], color: '#a9cbf8' },
  { tag: t.comment, color: '#a9b4cc', fontStyle: 'italic' },
])

type Props = { value: string; onChange?: (v: string) => void; onRun: () => void; onReset: () => void; busy?: boolean; schema: Record<string, string[]>; label: string }
/** `value` is only the starting text. Remount with a new key to replace it. */
export function Editor({ value, onChange, onRun, onReset, busy, schema, label }: Props) {
  const [big, setBig] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const live = useRef({ onChange, onRun })
  live.current = { onChange, onRun }
  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({ doc: value, extensions: [
        keymap.of([{ key: 'Mod-Enter', run: () => { live.current.onRun(); return true } }]),
        minimalSetup, lineNumbers(), sql({ dialect, schema, upperCaseKeywords: true }), syntaxHighlighting(colors), EditorView.lineWrapping,
        placeholder('Click here and type your query'),
        EditorView.contentAttributes.of({ 'aria-label': label, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
        EditorView.updateListener.of((u) => { if (u.docChanged) live.current.onChange?.(u.state.doc.toString()) }),
      ] }),
    })
    return () => view.destroy()
  }, [])
  const go = () => { setBig(false); onRun() }
  live.current.onRun = go
  useEffect(() => {
    if (!big) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setBig(false) }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [big])
  return <div className={`editor ${big ? 'big' : ''}`}>
    <header><span>SQL</span><button aria-label={big ? 'Make the editor smaller' : 'Make the editor bigger'} aria-pressed={big} onClick={() => setBig(!big)}><Icon name={big ? 'close' : 'expand'} size={18} /></button></header>
    <div ref={host} />
    <footer><button onClick={onReset}><Icon name="reset" size={18} />Reset code</button><button className="run" onClick={go} disabled={busy}>{busy ? 'Running' : 'Run'}<Icon name="play" size={20} /></button></footer>
  </div>
}
