import { useEffect, useRef, useState } from 'react'
import { minimalSetup, EditorView } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { indentWithTab } from '@codemirror/commands'
import { python } from '@codemirror/lang-python'
import { keymap, lineNumbers, placeholder } from '@codemirror/view'
import { langs } from '../content/langs.ts'
import type { Lang } from '../content/types.ts'
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { sql, SQLDialect } from '@codemirror/lang-sql'
import { tags as t } from '@lezer/highlight'
import { Icon } from './bits.tsx'

/** Only real SQL words are colored. The full PostgreSQL list also marks common column names such as "name". */
const dialect = SQLDialect.define({
  keywords: 'select from where and or not in between like is null as distinct order by asc desc limit offset group having join left right inner outer full cross on using union all except intersect with recursive case when then else end exists insert into values update set delete create table drop alter primary key references default unique true false over partition if replace view show tables describe start transaction begin commit rollback interval constraint add column rename to conflict do nothing excluded returning generated always identity auto_increment duplicate window rows range groups preceding following unbounded current row filter within grouping sets rollup cube lateral schema procedure language call index return materialized refresh concurrently option savepoint returns function trigger plpgsql declare elsif loop raise exception before after for each execute new old domain type stored nulls exclude deferrable initially deferred cascade restrict validate valid grant revoke role usage security definer immutable stable perform strict found extension gin gist brin explain analyze include array any configuration mapping ordinality vacuum',
  types: 'int integer bigint numeric decimal text varchar char date datetime timestamp timestamptz boolean jsonb json enum uuid daterange int4range tsrange record void tsvector tsquery regconfig',
  builtin: 'count sum avg min max round coalesce concat ifnull now curdate date_format datediff year month nullif row_number rank dense_rank lag lead first_value last_value ntile percentile_cont generate_series date_trunc to_char extract jsonb_build_object jsonb_agg jsonb_object_agg jsonb_array_elements jsonb_to_recordset jsonb_object_keys jsonb_array_length jsonb_typeof jsonb_set jsonb_pretty to_jsonb unnest array_agg cardinality to_tsvector to_tsquery websearch_to_tsquery setweight ts_rank ts_headline ts_rewrite ts_stat numnode similarity word_similarity unaccent starts_with quote_literal string_agg',
  doubleQuotedStrings: false,
})
const colors = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--gold)', fontWeight: '600' },
  { tag: [t.string, t.special(t.string)], color: '#a9cbf8' },
  { tag: t.standard(t.name), color: '#a9cbf8' },
  { tag: [t.number, t.bool, t.null], color: '#a9cbf8' },
  { tag: t.comment, color: '#a9b4cc', fontStyle: 'italic' },
])

type Props = { value: string; onChange?: (v: string) => void; onRun: () => void; onReset: () => void; busy?: boolean; lang: Lang; schema: Record<string, string[]>; label: string }
/** `value` is only the starting text. Remount with a new key to replace it. */
export function Editor({ value, onChange, onRun, onReset, busy, lang, schema, label }: Props) {
  const [big, setBig] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const live = useRef({ onChange, onRun })
  live.current = { onChange, onRun }
  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({ doc: value, extensions: [
        keymap.of([{ key: 'Mod-Enter', run: () => { live.current.onRun(); return true } }]),
        minimalSetup, lineNumbers(), lang === 'python' ? [python(), indentUnit.of('    '), keymap.of([indentWithTab])] : sql({ dialect, schema, upperCaseKeywords: true }), syntaxHighlighting(colors), EditorView.lineWrapping,
        placeholder('Click here and type your code'),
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
    <header><span>{langs[lang].name}</span><button aria-label={big ? 'Make the editor smaller' : 'Make the editor bigger'} aria-pressed={big} onClick={() => setBig(!big)}><Icon name={big ? 'close' : 'expand'} size={18} /></button></header>
    <div ref={host} />
    <footer><button onClick={onReset}><Icon name="reset" size={18} />Reset code</button><button className="run" onClick={go} disabled={busy}>{busy ? 'Running' : 'Run'}<Icon name="play" size={20} /></button></footer>
  </div>
}
