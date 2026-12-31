/** Rows of a CSV file. Quotes may hold commas, quotes and line breaks. */
export function rowsOf(text: string) {
  const rows: string[][] = [['']]
  let inside = false
  const t = text.replace(/\r\n/g, '\n').replace(/\n+$/, '')
  for (let i = 0; i < t.length; i++) {
    const c = t[i], row = rows.at(-1)!
    if (inside ? c !== '"' : c !== '"' && c !== ',' && c !== '\n') row[row.length - 1] += c
    else if (inside && t[i + 1] === '"') { row[row.length - 1] += '"'; i++ }
    else if (c === '"') inside = !inside
    else if (c === ',') row.push('')
    else rows.push([''])
  }
  return rows
}
