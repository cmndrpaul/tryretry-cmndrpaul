import type { Reply } from '../content/types.ts'
import type { Verdict } from './grade.ts'
import { bareJs } from './js/compile.ts'
import type { RunError } from './run.ts'

const KNOWN = ['console', 'log', 'const', 'let', 'function', 'return', 'while', 'for', 'if', 'else', 'true', 'false', 'null', 'undefined', 'length', 'push', 'map', 'filter', 'find', 'forEach', 'document', 'querySelector', 'addEventListener', 'getElementById', 'textContent', 'Math', 'Number', 'String', 'Object', 'Array', 'JSON', 'parseInt', 'async', 'await', 'fetch', 'useState', 'useEffect']
/** One letter more, less, different or swapped. */
export function near1(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}
const pick = (m: string, ...all: RegExp[]) => { for (const r of all) { const x = r.exec(m); if (x) return x } }

/** Says what an error means. Chrome, Firefox and Safari word the same error differently, so each rule knows all three. */
export function explainJs(e: RunError, code: string, where: 'program' | 'page' | 'server' = 'program'): Verdict {
  const file = e.file ? `${e.file}, line` : 'Line', line = e.position ? `${file} ${e.position}: ` : '', src = e.position ? (code.split('\n')[e.position - 1] ?? '').trim() : ''
  const v = (title: string, why: string): Verdict => ({ ok: false, title, why: line + why }), [m, near = ''] = e.message.split('\n'), at = src ? ` in \`${src.length > 60 ? `${src.slice(0, 60)}...` : src}\`` : ''
  if (e.code === 'TIMEOUT') return v('Your code never stopped', 'It repeated without an end and was stopped. Check the loop: something inside it must change the condition, so that each round moves toward the end.')
  if (e.code === 'ENGINE') return { ok: false, title: 'The practice space did not start', why: `${m} Reload the page to try again. Your progress is saved.` }
  if (/[\u2018\u2019\u201C\u201D]/.test(code) && e.code === 'SyntaxError') return v('Curly quotes in your code', 'JavaScript only understands straight quotes: `"`, `\'` or a backtick. Curly ones usually come from pasting out of a document or a phone keyboard.')
  switch (e.code) {
    case 'OUTPUT': return v('It prints without end', 'The program was stopped because it printed too much. Check when your loop should stop.')
    case 'NOEND': return v('The timer never stops', '`setInterval` repeats until `clearInterval` is called. Keep what `setInterval` gives back, and pass it to `clearInterval` when the work is done.')
    case 'LEFT': return v('The page was left', 'Your code opened another page or loaded this one again, so everything on it was lost. Look for `location`, `submit()` or `reload()`.')
    case 'STUCK': return v('It waits for something that never comes', 'An `await` is waiting for a promise that is never finished. Check that every `new Promise` calls its `resolve`, and that nothing waits for itself.')
    case 'EOF': return v('It asked for more input than there is', 'This task gives your program a set number of answers. Count how often `prompt()` runs.')
    case 'MODULE': return m.startsWith('.') ? v(`There is no file called ${m}`, 'Check the name after `from`. It must match the file exactly, with `./` in front and the ending, such as `./prices.js`.') : v(`${m} is not here`, 'This practice space does not have that package. Check the spelling after `from`, and use the packages shown in the lesson.')
    case 'NOAPP': return v('Nothing answers the requests', 'The server has to know your app. End the file with `export default app`.')
    case 'NOANSWER': return v('The server gave no response', `A server must always return a \`Response\`. Yours returned \`${m}\`. Check that every path ends with a \`return\`.`)
    case 'Thrown': return v('The program stopped with an error of its own', `It threw \`${m}\`. Throw \`new Error("...")\` instead of plain text, so the line of the mistake is kept.`)
  }
  if (!near && /(is not valid JSON|JSON\.parse|JSON Parse error|end of JSON|in JSON at)/.test(m)) return v('That text is not JSON', `\`JSON.parse\` or \`.json()\` could not read it. In JSON, names and text need double quotes, and nothing comes after the last item. JavaScript says: ${m}.`)
  if (e.code === 'SyntaxError') {
    const name = pick(m, /Identifier '([^']+)'/)?.[1]
    if (name) return v(`${name} exists already`, `\`let\` and \`const\` can create a name once. To change a value, write \`${name} = ...\` without \`let\`. If it is something else, choose another name.`)
    if (/Unterminated string/.test(m)) return v('A quote is not closed', 'Text needs the same quote mark at both ends, on the same line. For text over several lines, use backticks.')
    if (/Unterminated template/.test(m)) return v('A backtick is not closed', 'Text that starts with a backtick needs one at the end too. Inside it, every `${` needs a `}`.')
    if (/Unterminated comment/.test(m)) return v('A comment is not closed', 'A comment that starts with `/*` ends with `*/`.')
    if (/Unterminated regular/.test(m)) return v('Something is wrong around a /', 'A `/` starts a pattern here, and the second one is missing. If you wanted to divide, check what stands in front of it.')
    if (/closing JSX tag for <([^>]*)>|closing tag for <?([^>]*)>?|Expected corresponding JSX/.test(m)) { const t = pick(m, /for <([^>]*)>/)?.[1]; return v(t ? `<${t}> is not closed` : 'A tag is not closed', `Every tag needs its partner, in the right order: \`<li>...</li>\`. A tag with nothing inside, such as \`<img />\`, ends with \`/>\`.`) }
    if (/&rbrace;|&gt;/.test(m)) return v('A tag is not closed', 'This sign turned up in the middle of an element. Check that every tag above it has its partner, in the right order: `<li>...</li>`. A tag with nothing inside, such as `<img />`, ends with `/>`.')
    if (/Adjacent JSX/.test(m)) return v('Two elements side by side', 'A component returns one element. Put them inside a shared one, such as `<div>...</div>` or the empty `<>...</>`.')
    if (/keyword '(\w+)'/.test(m)) return v(`${pick(m, /keyword '(\w+)'/)![1]} cannot be a name`, 'JavaScript uses this word itself, or something in front of it is not finished. Check for a missing bracket or value just before it.')
    if (/Assigning to rvalue/.test(m)) return v('One = or three?', 'A single `=` puts a value into a variable, and the name stands on the left. To compare two values, use `===`.')
    if (/Unexpected end|Unexpected token$/.test(m) && !near.trim()) return v('Your code ends too early', 'A bracket that was opened is never closed. Count each `{`, `(` and `[`, and give each one its partner.')
    if (/'return' outside/.test(m)) return v('return belongs in a function', 'This `return` stands outside every function. Check if a `}` closes the function too early.')
    if (/await/.test(m + near) && /reserved|await/.test(m)) return v('await needs an async function', 'Write `async` in front of the function that uses `await`.')
    if (/Unsyntactic (break|continue)/.test(m)) return v('break belongs in a loop', '`break` and `continue` only work inside a loop. Check if a `}` closes the loop too early.')
    if (/'import' and 'export'|may only appear at the top/.test(m)) return v('import and export stand on their own', 'Put them outside of every function and block, at the top level of the file.')
    if (/^[)\]}]/.test(near)) return v(`Unexpected ${near[0]}`, `This \`${near[0]}\` has no partner, or something is missing just before it, such as a value or another bracket.`)
    if (/Missing initializer in const/.test(m)) return v('const needs a value', 'A `const` gets its value right away: `const total = 0`. Use `let` when the value comes later.')
    if (/^=(?!=)/.test(near)) return v('One = or three?', 'A single `=` puts a value into a variable. To compare two values, use `===`.')
    return v('JavaScript cannot read this line', `The mistake is at \`${near.split('\n')[0].trim() || src}\` or just before it. Look for a missing bracket, quote or comma.`)
  }
  let x = pick(m, /^(\S+) is not defined/, /Can't find variable: (\S+)/)
  if (x) {
    const n = x[1]
    if ((n === 'document' || n === 'window' || n === 'localStorage' || n === 'alert') && where !== 'page') return v(`There is no ${n} here`, 'That belongs to a web page. This program runs without one, like a program on a server. Use `console.log(...)` to show a result.')
    if (n === 'require') return v('Use import instead', '`require` is the older way. Write `import { ... } from "..."` at the top of the file.')
    if (n === 'process' || n === 'Buffer') return v(`There is no ${n} here`, 'That exists only in Node.js. The practice space has what browsers and servers share.')
    const words = [...new Set([...KNOWN, ...(bareJs(code).match(/[A-Za-z_$][\w$]*/g) ?? [])])].filter((w) => w !== n), close = words.find((w) => w.toLowerCase() === n.toLowerCase()) ?? words.find((w) => w.length > 3 && near1(w, n))
    return v(`JavaScript does not know ${n}`, close ? `Did you mean \`${close}\`? Names must match exactly, capital letters included.` : `Nothing called \`${n}\` was created before this line. If it is meant to be text, put it in quotes. If it is a variable, create it with \`const\` or \`let\` first.`)
  }
  if (x = pick(m, /Cannot access '([^']+)' before init/, /can't access lexical declaration '([^']+)'/, /Cannot access uninitialized variable/)) return v(`${x[1] ?? 'A name'} is used too early`, `The line that creates ${x[1] ? `\`${x[1]}\`` : 'it'} comes later. Move that line up, above the place where you use it.`)
  if (/Assignment to constant|invalid assignment to const|assign to readonly|Attempted to assign to readonly/.test(m)) return v('A const does not change', 'A variable made with `const` keeps its value. Use `let` for a value that will change.')
  if (x = pick(m, /Cannot (?:read|set) properties of (undefined|null) \((?:reading|setting) '([^']*)'\)/, /can't access property "([^"]*)", .* is (undefined|null)/, /(undefined|null) is not an object \(evaluating '(.*)'\)/, /(undefined|null) has no properties/)) {
    const none = /^(undefined|null)$/.test(x[1]) ? x[1] : x[2], prop = none === x[1] ? x[2]?.replace(/^.*\./, '') : x[1]
    if (none === 'null' && where === 'page') return v('That element was not found', `You use \`${prop ?? 'a part'}\` of something that is \`null\`${at}. \`querySelector\` gives \`null\` when nothing on the page matches. Check the selector, and that the script has \`defer\`, so the page is there first.`)
    return v('There is nothing there yet', `You ask for \`${prop ?? 'a part'}\` of a value that is \`${none}\`${at}. ${none === 'undefined' ? 'Often a name is misspelled, a list is shorter than expected, or a function has no `return`.' : 'Check where this value comes from.'}`)
  }
  if (x = pick(m, /^(.*?) is not a function/, /^(.*?) is not iterable/, /^(.*?) is not a constructor/)) {
    const what = x[1].replace(/\s*\(.*$/s, ''), kind = m.includes('iterable') ? 1 : m.includes('constructor') ? 2 : 0
    if (kind === 1) return v('That is not a list', `\`${what}\` cannot be gone through item by item. \`for...of\` and \`...\` need a list. For an object, use \`Object.entries(...)\`.`)
    if (kind === 2) return v(`${what} is not a class`, '`new` only works with a class. Check the name after `new`.')
    const last = what.split('.').at(-1)!
    return v(`${last} is not a function`, `\`${what}\` was called with round brackets, but it is not a function. Check the spelling after the dot, and what kind of value stands before it.${/^(map|filter|forEach|push|find|reduce|join)$/.test(last) ? ' Only lists have this function.' : ''}`)
  }
  if (/Maximum call stack|too much recursion/.test(m)) return v('The function calls itself forever', 'It needs a case where it returns without calling itself again.')
  if (/no internet in the practice space/i.test(m)) return v('There is no internet here', `The practice space answers only the addresses named in the task. You asked for \`${m.split(': ').slice(1).join(': ')}\`.`)
  if (/Failed to parse URL|Invalid URL/.test(m)) return v('That is not a full address', 'An address needs its beginning too, such as `https://`.')
  if (/BigInt/.test(m) && /mix/i.test(m)) return v('Two kinds of numbers', 'A number with `n` at the end does not mix with normal numbers. Turn one into the other with `Number(...)`.')
  if (/Invalid array length|Invalid count value/.test(m)) return v('That amount does not work', `JavaScript says: ${m}. An amount must be a whole number that is not below 0.`)
  if (/before initialization of|super\(\)|Must call super/.test(m)) return v('super comes first', 'In a class that `extends` another one, the constructor calls `super(...)` before it uses `this`.')
  if (/Context is not finalized/.test(m)) return v('The route returns nothing', 'Every route has to return an answer, such as `return c.json(...)`. In a middleware, write `await next()`.')
  // React
  if (x = pick(m, /Objects are not valid as a React child \(found: (.*?)\)/)) return v('React cannot show an object', `You put a whole object between \`{\` and \`}\`: ${x[1]}. Choose one part of it, such as \`{product.name}\`. For a list, use \`.map(...)\`.`)
  if (/Too many re-renders/.test(m)) return v('It draws itself without end', 'A state is changed while the component is drawn. This often comes from `onClick={save()}`. Write `onClick={() => save()}`, so it runs only on a click.')
  if (/Rendered (more|fewer) hooks|Invalid hook call|change in the order of Hooks/.test(m)) return v('Hooks must always run in the same order', 'Call `useState` and the other hooks at the top of the component. Never put them inside an `if`, a loop or another function.')
  if (/Element type is invalid/.test(m)) return v('React does not know a component', 'A component you use is `undefined`. Check its name, its import, and that the function returns something.')
  if (e.code === 'NOROOT') return v('There is no App yet', 'The page shows the component called `App`. Write `export default function App() { ... }`.')
  if (e.code === 'Error') return v('The program stopped with an error', `It says: ${m || 'no message'}.`)
  return v(e.code || 'The program stopped', m ? `JavaScript says: ${m}.` : 'The program stopped here.')
}

const clip = (t: string) => (t.length > 80 ? `${t.slice(0, 80)}...` : t)
export const lines = (s = '') => s.replace(/[ \t]+$/gm, '').replace(/\n+$/, '')
/** Compares what was printed. Nothing when it is the same. */
export function compareOut(mine: string, want: string): Verdict | undefined {
  const no = (title: string, why: string): Verdict => ({ ok: false, title, why }), a = lines(mine).split('\n'), b = lines(want).split('\n')
  if (a.join('\n') === b.join('\n')) return
  if (!lines(mine)) return no('Nothing was printed', 'Your program ran, but it did not show anything. Use `console.log(...)` to show a result.')
  const i = b.findIndex((x, k) => x !== a[k]), x = a[i], y = b[i]
  if (i < 0) return no(`${a.length - b.length === 1 ? 'One line' : `${a.length - b.length} lines`} too many`, 'The start is right, but your program keeps printing after it should stop. Check the loop, and look for an extra console.log.')
  if (x === undefined) return no('Some lines are missing', `Your program printed ${a.length} of ${b.length} lines, and those are right. Check when it stops.`)
  if (x.toLowerCase() === y.toLowerCase()) return no(`Line ${i + 1}: capital letters`, `You printed \`${x}\`, but the task asks for \`${y}\`.`)
  if (x.replace(/\s/g, '') === y.replace(/\s/g, '')) return no(`Line ${i + 1}: check the spaces`, 'The words are right, but the spaces are not. Compare your output with the expected one.')
  if (/undefined|NaN/.test(x) && !/undefined|NaN/.test(y)) return no(`Line ${i + 1} shows ${/NaN/.test(x) ? 'NaN' : 'undefined'}`, `You printed \`${clip(x)}\`, but it should be \`${clip(y)}\`. ${/NaN/.test(x) ? '`NaN` means that something in the sum is not a number.' : '`undefined` means that a value is missing: a misspelled name, or a function without `return`.'}`)
  return no(`Line ${i + 1} is different`, `You printed \`${clip(x) || '(an empty line)'}\`, but it should be \`${clip(y)}\`. Follow your code step by step up to that line.`)
}

const value = (t: string): unknown => { try { return JSON.parse(t) } catch { return t } }
/** The same content, however the parts of an object are ordered. */
export const equal = (a: unknown, b: unknown): boolean => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => k in b && equal((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])))
export const sameReply = (a: Reply, b?: Reply) => !!b && a.status === b.status && equal(value(a.text), value(b.text))

const MEANS: Record<number, string> = { 200: 'all went well', 201: 'something was created', 204: 'done, with nothing to send back', 301: 'the address moved', 302: 'look at another address', 400: 'the request is wrong', 401: 'please log in first', 403: 'you may not do this', 404: 'not found', 409: 'it clashes with something that exists', 413: 'the request is too big', 415: 'the wrong kind of content', 422: 'the values are not acceptable', 429: 'too many requests', 500: 'the server failed' }
export const statusText = (n: number) => MEANS[n] ?? ''
/** The first answer that differs from the model answer, explained. */
export function compareReplies(mine: Reply[], want: Reply[], crash: Verdict | undefined): Verdict | undefined {
  const i = want.findIndex((w, k) => !mine[k] || !sameReply(mine[k], w)), a = mine[i], b = want[i]
  if (i < 0) return
  const no = (title: string, why: string): Verdict => ({ ok: false, title, why })
  if (!a) return no(`No answer to ${b.send}`, 'The server stopped before it answered this request.')
  if (a.status === 500 && b.status !== 500) return crash ? { ...crash, why: `\`${b.send}\` failed. ${crash.why}` } : no(`${b.send} failed on the server`, 'The answer has status 500, which means that your code ran into an error.')
  if (a.status !== b.status) return no(`${b.send}: status ${a.status} instead of ${b.status}`, a.status === 404 && /404 Not Found/.test(a.text) ? `No route gave an answer. Check the method and the address, \`${b.send}\`, and that the route has a \`return\`.` : `${b.status} means: ${statusText(b.status) || 'see the task'}. Yours says ${a.status}${statusText(a.status) ? `: ${statusText(a.status)}` : ''}. The status is the second value: \`c.json(data, ${b.status})\`.`)
  const x = value(a.text), y = value(b.text)
  if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !Array.isArray(y)) {
    const lost = Object.keys(y).find((k) => !(k in x)), more = Object.keys(x).find((k) => !(k in y))
    if (lost) return no(`${b.send}: ${lost} is missing`, `The answer needs \`${lost}\`. It has ${Object.keys(x).map((k) => `\`${k}\``).join(', ') || 'nothing'}.`)
    if (more) return no(`${b.send}: ${more} should not be there`, `The answer has \`${more}\`, which the task does not ask for. Send only what is needed, so nothing private gets out.`)
  }
  if (Array.isArray(x) && Array.isArray(y) && x.length !== y.length) return no(`${b.send}: ${x.length} items instead of ${y.length}`, 'The list has the wrong size. Check the condition in your query or filter.')
  return no(`${b.send}: the answer is different`, 'The status is right, but the content is not. Compare the two answers below.')
}
