import type { PyodideAPI } from 'pyodide'
import type { RunResult } from './run.ts'

/** Each run gets its own empty namespace. `before` runs first, without showing what it prints. */
const RUNNER = `
def _run(before, code, inputs):
    import sys, io, traceback, builtins, random
    random.seed(7)
    left = list(inputs)
    def ask(prompt=''):
        if not left:
            raise EOFError('no more input')
        a = left.pop(0)
        print(f'{prompt}{a}')
        return a
    space = {'__name__': '__main__', 'input': ask}
    old, limit = sys.stdout, 200000
    class Out(io.StringIO):
        def write(self, s):
            if self.tell() > limit:
                raise RuntimeError('too much output')
            return super().write(s)
    out = Out()
    try:
        sys.stdout = Out()
        if before:
            exec(compile(before, 'earlier.py', 'exec'), space)
        sys.stdout = out
        exec(compile(code, 'main.py', 'exec'), space)
        return [True, out.getvalue(), '', '', 0]
    except BaseException as e:
        line = getattr(e, 'lineno', None) if isinstance(e, SyntaxError) else None
        if line is None:
            for f in traceback.extract_tb(e.__traceback__):
                if f.filename == 'main.py':
                    line = f.lineno
        name = getattr(e, 'name', None) or ''
        msg = e.msg if isinstance(e, SyntaxError) else str(e)
        return [False, out.getvalue(), type(e).__name__, msg, line or 0]
    finally:
        sys.stdout = old
_run
`
const runners = new WeakMap<PyodideAPI, (b: string, c: string, i: unknown) => { toJs(): [boolean, string, string, string, number]; destroy(): void }>()
export function runPython(py: PyodideAPI, before: string, code: string, inputs: string[] = []): RunResult {
  if (!runners.has(py)) runners.set(py, py.runPython(RUNNER))
  const r = runners.get(py)!(before, code, py.toPy(inputs)), [ok, out, type, message, line] = r.toJs()
  r.destroy()
  return ok ? { ok: true, table: null, out } : { ok: false, out, error: { code: type, message, position: line || undefined } }
}
