import { css, html } from '../make.ts'

/** The look of the shelter website. Every page of the course uses it. */
export const look = css(`body { margin: 0; padding: 18px; font: 16px/1.45 system-ui, sans-serif; color: #22302b; background: #f7f4ee; }
h1 { margin: 0 0 10px; font-size: 24px; line-height: 1.2; }
h2 { margin: 14px 0 6px; font-size: 18px; }
p { margin: 6px 0; }
ul { margin: 10px 0; padding: 0; list-style: none; border-top: 1px solid #ddd5c5; }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 8px 2px; border-bottom: 1px solid #ddd5c5; }
li > :first-child { margin-right: auto; }
button, input, select { box-sizing: border-box; min-height: 40px; padding: 6px 12px; border: 1px solid #8d9a94; border-radius: 6px; background: white; color: inherit; font: inherit; }
button { border-color: #176b5b; background: #176b5b; color: white; font-weight: 600; cursor: pointer; }
button:disabled { border-color: #c9cfca; background: #e4e7e3; color: #5d6963; cursor: default; }
button[aria-pressed="false"], button.quiet { background: white; color: #176b5b; }
button:focus-visible, input:focus-visible { outline: 3px solid #e7a93b; outline-offset: 2px; }
form { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; margin: 10px 0; }
label { display: grid; gap: 3px; font-weight: 600; }
.tag { padding: 1px 8px; border-radius: 4px; background: #e6dfd0; font-size: 14px; }
.senior { background: #fbecc9; }
.done { color: #5d6963; text-decoration: line-through; }
.error { color: #a3271c; font-weight: 600; }
.box { padding: 10px 14px; border-left: 4px solid #e7a93b; background: white; }
[hidden] { display: none !important; }`)

/** One page: the given HTML with the look of the shelter. */
export const site = (body: string) => `${html(body)}\n${look}`

/** The same code with one part changed. It fails loudly when the part is not there. */
export const swap = (code: string, ...pairs: [from: string, to: string][]) => pairs.reduce((text, [from, to]) => {
  if (!text.includes(from)) throw new Error(`Not in the code: ${from}`)
  return text.replace(from, () => to)
}, code)
