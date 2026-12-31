import { useEffect, useRef } from 'react'
import { minimalSetup, EditorView } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { keymap, lineNumbers, placeholder } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { sql, SQLDialect } from '@codemirror/lang-sql'
import { tags as t } from '@lezer/highlight'

/** Only real SQL words are colored. The full PostgreSQL list also marks common column names such as "name". */
const dialect = SQLDialect.define({
  keywords: 'select from where and or not in between like ilike is null as distinct order by asc desc limit offset group having join left right inner outer full cross on using union all except intersect with recursive case when then else end exists insert into values update set delete create table drop alter primary key references default unique true false over partition',
  types: 'int integer bigint numeric decimal text varchar char date timestamp boolean',
  builtin: 'count sum avg min max round',
  doubleQuotedStrings: false,
})
const colors = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--accent)', fontWeight: '600' },
  { tag: [t.string, t.special(t.string)], color: 'var(--accent-2)' },
  { tag: t.standard(t.name), color: 'var(--accent-2)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--accent-2)' },
  { tag: t.comment, color: 'var(--dim)', fontStyle: 'italic' },
])

type Props = { value: string; onChange?: (v: string) => void; onRun?: () => void; schema: Record<string, string[]>; label: string }
/** `value` is only the starting text. Remount with a new key to replace it. */
export function Editor({ value, onChange, onRun, schema, label }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const live = useRef({ onChange, onRun })
  live.current = { onChange, onRun }
  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({ doc: value, extensions: [
        keymap.of([{ key: 'Mod-Enter', run: () => { live.current.onRun?.(); return true } }]),
        minimalSetup, lineNumbers(), sql({ dialect, schema, upperCaseKeywords: true }), syntaxHighlighting(colors), EditorView.lineWrapping,
        placeholder('Type your query here'),
        EditorView.contentAttributes.of({ 'aria-label': label, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
        EditorView.updateListener.of((u) => { if (u.docChanged) live.current.onChange?.(u.state.doc.toString()) }),
      ] }),
    })
    return () => view.destroy()
  }, [])
  return <div className="editor" ref={host} />
}
