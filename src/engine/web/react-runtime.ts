import * as React from 'react'
import * as dom from 'react-dom'
import * as client from 'react-dom/client'
import * as jsx from 'react/jsx-runtime'

/** React as the preview and the finished file use it. */
const plain = (m: object) => { const x = m as Record<string, unknown>; return (x.default ?? x) as unknown }
;(globalThis as unknown as Record<string, unknown>).__react = { react: plain(React), 'react-dom': plain(dom), 'react-dom/client': plain(client), 'react/jsx-runtime': plain(jsx) }
