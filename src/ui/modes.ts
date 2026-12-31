import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { tags as t } from '@lezer/highlight'

const colors = HighlightStyle.define([
  { tag: [t.tagName, t.angleBracket, t.definitionKeyword, t.modifier], color: 'var(--gold)' },
  { tag: [t.attributeName, t.propertyName, t.className, t.labelName], color: '#cfe0ff' },
  { tag: [t.attributeValue, t.unit, t.color, t.atom], color: '#a9cbf8' },
])
/** Colors and indents for one file. */
export const modeOf = (file: string): Extension => [/\.html$/.test(file) ? html({ autoCloseTags: false }) : /\.css$/.test(file) ? css() : javascript({ jsx: /\.jsx$/.test(file) }), indentUnit.of('  '), syntaxHighlighting(colors)]
