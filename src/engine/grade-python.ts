import type { CodeStep } from '../content/types.ts'
import { explainData } from './explain-data.ts'
import { chartDiff } from './grade-chart.ts'
import type { Verdict } from './grade.ts'
import type { RunError, RunResult } from './run.ts'

const BUILTINS = ['print', 'input', 'len', 'range', 'int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'sum', 'min', 'max', 'round', 'sorted', 'enumerate', 'True', 'False', 'None', 'return', 'while', 'for', 'if', 'elif', 'else', 'def', 'append']
/** Code without comments and text, so a check never matches a word inside quotes. */
export const bare = (code: string) => code.replace(/("""|''')[\s\S]*?\1|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|#.*$/gm, (m) => (m[0] === '#' ? '' : '""'))

export function explainPython(e: RunError, code: string): Verdict {
  const line = e.position ? `Line ${e.position}: ` : '', src = e.position ? (code.split('\n')[e.position - 1] ?? '').trim() : ''
  const v = (title: string, why: string): Verdict => ({ ok: false, title, why: line + why })
  const m = e.message, name = m.match(/'([^']+)'/)?.[1] ?? ''
  if (e.code === 'TIMEOUT') return { ok: false, title: 'Your program never stopped', why: 'It was stopped after 8 seconds. A `while` loop usually does this when nothing inside it changes the condition. Check that each round moves toward the end.' }
  if (e.code === 'ENGINE') return { ok: false, title: 'Python did not start', why: `${m} Reload the page to try again. Your progress is saved.` }
  if (/[\u2018\u2019\u201C\u201D]/.test(code) && e.code === 'SyntaxError') return v('Curly quotes in your code', 'Python only understands straight quotes: `"` or `\'`. Curly ones usually come from pasting out of a document or a phone keyboard.')
  const told = explainData(e, src, code)
  if (told) return v(...told)
  switch (e.code) {
    case 'IndentationError': case 'TabError':
      if (/expected an indented block/.test(m)) return v('The next line must be indented', 'After a line that ends with `:`, Python needs at least one line that starts with 4 spaces. That is how it knows what belongs inside.')
      if (/unexpected indent/.test(m)) return v('Too many spaces at the start', `\`${src}\` is pushed to the right, but the line above does not open a block. Remove the spaces.`)
      return v('The spaces do not line up', 'Lines that belong together must start with exactly the same number of spaces. Use 4 for each level.')
    case 'SyntaxError':
      if (/expected ':'/.test(m)) return v('A colon is missing', `Lines that start with \`if\`, \`else\`, \`for\`, \`while\` or \`def\` end with \`:\`. Check \`${src}\`.`)
      if (/unterminated/.test(m)) return v('A quote is not closed', 'Text needs the same quote mark at both ends, on the same line.')
      if (/was never closed/.test(m)) return v('A bracket is not closed', `There is an opening \`${name}\` without its partner. Count the brackets on this line.`)
      if (/unmatched/.test(m)) return v('One bracket too many', `There is a closing \`${name}\` that nothing opened. Remove it, or add the opening one.`)
      if (/instead of '=='|meant '=='|cannot assign/.test(m)) return v('One = or two?', 'A single `=` puts a value into a variable. To compare two values, use `==`. The name also goes on the left side of `=`, never the value.')
      if (/forgot a comma/.test(m)) return v('Something is missing between two values', 'Two values stand next to each other. Put a comma between them, or join them with `+`.')
      if (/Missing parentheses/.test(m)) return v('print needs brackets', 'Write `print("Hello")`, with round brackets around what you want to show.')
      if (/f-string/.test(m)) return v('The f-string is not finished', 'Inside f"...", every `{` needs a `}` after the name.')
      return v('Python cannot read this line', `The mistake is in \`${src}\` or just before it. Look for a missing bracket, quote, comma or colon.`)
    case 'NameError': case 'UnboundLocalError': {
      if (e.code === 'UnboundLocalError') return v(`${name} has no value yet inside the function`, 'A function has its own variables. Give this one a starting value inside the function, or pass it in as a parameter.')
      const known = [...new Set([...BUILTINS, ...(bare(code).match(/[A-Za-z_]\w*/g) ?? [])])].filter((w) => w !== name)
      const near = known.find((w) => w.toLowerCase() === name.toLowerCase()) ?? known.find((w) => w.length > 3 && near1(w, name))
      return v(`Python does not know ${name}`, near ? `Did you mean \`${near}\`? Names must match exactly, capital letters included.` : `Nothing called \`${name}\` was created before this line. If it is meant to be text, put it in quotes. If it is a variable, give it a value first.`)
    }
    case 'TypeError':
      if (/concatenate str|must be str|unsupported operand.*'(str|int|float)'/.test(m)) return v('Text and numbers do not mix', 'Python will not add text to a number. Turn text into a number with `int(...)` or `float(...)`, or put the number into an f-string: `f"Total: {total}"`.')
      if (/NoneType/.test(m)) return v('There is no value here', 'You are using the result of something that gave back nothing. Often a function prints its answer when it should `return` it, or a list was replaced by the result of `append` or `sort`.')
      if (/not supported between/.test(m)) return v('Those two cannot be compared', 'One side is text and the other is a number. `input()` always gives text, so turn it into a number with `int(...)` first.')
      if (/positional argument/.test(m)) return v('Wrong number of values in the brackets', `The function was called with more or fewer values than it takes. Python says: ${m}.`)
      if (/not callable/.test(m)) return v('That is not a function', 'Round brackets after a name call it. A list or dictionary needs square brackets, as in `items[0]`. This also happens when a variable has the same name as a function.')
      if (/not subscriptable|indices must be/.test(m)) return v('Square brackets do not work like that here', 'Lists take a whole number, as in `items[0]`. Dictionaries take a key, as in `prices["tea"]`. Check what kind of value you have.')
      return v('A value has the wrong type', `Python says: ${m}.`)
    case 'ValueError': return /invalid literal|could not convert/.test(m) ? v('That text is not a number', `Python tried to turn ${m.split(': ').at(-1)} into a number and could not. Check what you pass to \`int()\` or \`float()\`.`) : v('That value does not work here', `Python says: ${m}.`)
    case 'IndexError': return v('That position does not exist', 'The list is shorter than you think. Positions start at 0, so a list of 3 items has 0, 1 and 2.')
    case 'KeyError': return v(`No key called ${m}`, 'The dictionary does not have this key. Check the spelling, or use `.get(key, 0)` to get a value even when the key is missing.')
    case 'ZeroDivisionError': return v('Division by zero', 'Nothing can be divided by 0. Check for zero with an `if` before you divide.')
    case 'AttributeError': return v(`It has no ${m.match(/attribute '([^']+)'/)?.[1] ?? 'such part'}`, `${m.replace(/'/g, '`')}. Check the spelling after the dot, and that the value is what you think it is.`)
    case 'EOFError': return v('It asked for more input than there is', 'This task gives your program a set number of answers. Count how often `input()` runs.')
    case 'RecursionError': return v('The function calls itself forever', 'It needs a case where it returns without calling itself again.')
    case 'RuntimeError': return /too much output/.test(m) ? v('It prints without end', 'The program was stopped because it printed too much. Check when your loop should stop.') : v('The program stopped', m)
  }
  return v(e.code, m || 'The program stopped here.')
}
function near1(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

export const lines = (s = '') => s.replace(/[ \t]+$/gm, '').replace(/\n+$/, '')
/** `want` is what the model answer gives: its printed text, or its whole result when charts count too. `extra` is the result of the step's probe, for the learner and for the model answer. */
export function gradePython(step: CodeStep, code: string, got: RunResult, want: string | RunResult, extra?: { mine: RunResult; want: RunResult }): Verdict {
  const no = (title: string, why: string): Verdict => ({ ok: false, title, why })
  if (!bare(code).trim()) return no('Nothing to run yet', 'Write your code first, then press Run.')
  const known = step.mistakes?.find((m) => m.when.test(code)), stopped = !got.ok && (got.error.code === 'TIMEOUT' || got.error.code === 'ENGINE')
  if (!got.ok) return known && !stopped ? no('Not quite', known.why) : explainPython(got.error, code)
  const aim = typeof want === 'string' ? { out: want, images: [] } : { out: want.out ?? '', images: (want.ok && want.images) || [] }
  // When the task is only about a chart, whatever else was printed does not matter.
  const free = aim.images.length > 0 && !lines(aim.out)
  const a = lines(free ? '' : got.out).split('\n'), b = lines(aim.out).split('\n')
  if (a.join('\n') === b.join('\n')) {
    const off = chartDiff((got.images ?? []).map((i) => i.chart), aim.images.map((i) => i.chart))
    if (off) return known ? no('Not quite', known.why) : no(off.title, off.why)
    const miss = step.must?.find((m) => !m.has.test(bare(code)))
    if (miss) return no('Right output, wrong route', miss.why)
    if (extra && !(extra.mine.ok && extra.want.ok && lines(extra.mine.out) === lines(extra.want.out))) return no('It works here, but not with other values', step.probe!.why)
    return { ok: true, title: 'Correct', why: step.done }
  }
  if (known) return no('Not quite', known.why)
  if (!lines(got.out)) return no('Nothing was printed', 'Your program ran, but it did not show anything. Use `print(...)` to show a result.')
  const i = b.findIndex((x, k) => x !== a[k]), x = a[i], y = b[i]
  if (i < 0) return no(`${a.length - b.length === 1 ? 'One line' : `${a.length - b.length} lines`} too many`, 'The start is right, but your program keeps printing after it should stop. Check the loop, and look for an extra print.')
  if (x === undefined) return no('Some lines are missing', `Your program printed ${a.length} of ${b.length} lines, and those are right. Check when it stops.`)
  if (x.toLowerCase() === y.toLowerCase()) return no(`Line ${i + 1}: capital letters`, `You printed \`${x}\`, but the task asks for \`${y}\`.`)
  if (x.replace(/\s/g, '') === y.replace(/\s/g, '')) return no(`Line ${i + 1}: check the spaces`, 'The words are right, but the spaces are not. Compare your output with the expected one.')
  const clip = (t: string) => (t.length > 80 ? `${t.slice(0, 80)}...` : t)
  return no(`Line ${i + 1} is different`, `You printed \`${clip(x) || '(an empty line)'}\`, but it should be \`${y}\`. Follow your code step by step up to that line.`)
}
