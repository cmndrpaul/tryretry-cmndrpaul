import type { PyodideAPI } from 'pyodide'
import { DATA } from './pydata.ts'
import type { Package, RunError, RunImage, RunResult } from './run.ts'

/** Each run gets its own empty namespace. `before` runs first, without showing what it prints. */
const RUNNER = `
def _maker():
    import sys, io, os, shutil, time, types, traceback, random, json, importlib, re, difflib
    sys.dont_write_bytecode = True  # No __pycache__ next to the learner's files.
    real = {n: getattr(time, n) for n in ('time', 'monotonic', 'perf_counter')}
    ahead = [0.0]  # Waiting only moves the clock, so a program with sleep(5) is done at once.
    for n, f in real.items():
        setattr(time, n, lambda f=f: f() + ahead[0])
    def sleep(s):
        if s < 0:
            raise ValueError('sleep length must be non-negative')
        ahead[0] += s
    time.sleep = sleep
    HOME = '/home/learner'
    late = {}
    def prepare_async():
        """asyncio.run with a clock of our own. The browser has no other way to wait inside a running program."""
        if 'run' in late:
            return
        import asyncio
        from asyncio import base_events, events
        class Nothing:
            def select(self, timeout=None):
                if timeout is None:
                    raise RuntimeError('every task is waiting for something that never comes')
                if timeout > 0:
                    ahead[0] += timeout
                return []
            def close(self):
                pass
        class Loop(base_events.BaseEventLoop):
            def __init__(self):
                super().__init__()
                self._selector = Nothing()
            def time(self):
                return ahead[0]
            def _process_events(self, found):
                pass
            def _write_to_self(self):
                pass
        def run(main, *, debug=None, loop_factory=None):
            if not asyncio.iscoroutine(main):
                raise ValueError('a coroutine was expected, got ' + repr(main))
            if late.get('busy'):
                main.close()
                raise RuntimeError('asyncio.run() cannot be called from a running event loop')
            outer = events._get_running_loop()
            events._set_running_loop(None)
            loop = Loop()
            late['busy'] = True
            try:
                return loop.run_until_complete(main)
            finally:
                try:
                    left = asyncio.all_tasks(loop)
                    for t in left:
                        t.cancel()
                    if left:
                        loop.run_until_complete(asyncio.gather(*left, return_exceptions=True))
                    loop.run_until_complete(loop.shutdown_asyncgens())
                finally:
                    late['busy'] = False
                    loop.close()
                    events._set_running_loop(outer)
        asyncio.run = late['run'] = run
    env = dict(os.environ)
    def forget():
        """Log settings and environment variables of one run must not reach the next one."""
        if dict(os.environ) != env:
            os.environ.clear()
            os.environ.update(env)
        log = sys.modules.get('logging')
        if log:
            log.disable(log.NOTSET)
            for x in [log.root, *log.root.manager.loggerDict.values()]:
                if isinstance(x, log.Logger):
                    x.handlers.clear()
                    x.filters.clear()
                    x.propagate, x.disabled = True, False
                    x.setLevel(log.WARNING if x is log.root else log.NOTSET)
    limit = 200000
    class Out(io.StringIO):
        def write(self, s):
            if self.tell() > limit:
                raise RuntimeError('too much output')
            return super().write(s)
    def clue(e):
        frames = [f for f, _ in traceback.walk_tb(e.__traceback__)]
        text = str(e.args[0]) if e.args else ''
        if isinstance(e, FileNotFoundError):
            wanted = str(e.filename)
        elif isinstance(e, KeyError):
            wanted = (re.findall(r"'([^']+)'", text) or [text.split(': ')[-1]])[0]
        else:
            wanted = str(getattr(e, 'name_from', None) or (re.findall(r"(?:no such (?:table|column): |column named |name '|attribute ')([^'\\s]+)", text) or [getattr(e, 'name', '')])[0])
        found = names(e, frames, wanted)
        if not found:
            return None
        low = {n.strip().lower(): n for n in reversed(found['names'])}
        near = difflib.get_close_matches(wanted.strip().lower(), low, 1, .6)
        return {'where': found['where'], 'wanted': wanted, 'names': found['names'][:12], 'more': len(found['names']) > 12, 'near': low[near[0]] if near and low[near[0]] != wanted else None}
    def names(e, frames, wanted):
        """Names that help to explain an error: the files in the folder, the tables of a database, the columns of a table."""
        if isinstance(e, FileNotFoundError):
            return {'where': 'file', 'names': sorted(os.path.relpath(os.path.join(d, f), HOME) for d, _, fs in os.walk(HOME) for f in fs)}
        sql = sys.modules.get('sqlite3')
        if sql and ('no such' in str(e) or 'has no column' in str(e)):
            for f in reversed(frames):
                for v in [*f.f_locals.values(), *f.f_globals.values()]:
                    if isinstance(v, sql.Connection):
                        try:
                            tables = [r[0] for r in v.execute("SELECT name FROM sqlite_master WHERE type IN ('table', 'view')")]
                            cols = [c[1] for t in tables for c in v.execute('PRAGMA table_info("' + t + '")')]
                            return {'where': 'table' if 'table' in str(e) and 'column' not in str(e) else 'column', 'names': list(dict.fromkeys(tables if 'table' in str(e) and 'column' not in str(e) else cols))}
                        except Exception:
                            pass
        return late['data'].clue(e, frames, wanted) if 'data' in late else None
    def _run(before, code, inputs, files):
        random.seed(7)
        forget()
        ahead[0] = 0.0
        if 'asyncio' in code or 'asyncio' in before:
            prepare_async()
        # Every run starts in an empty folder.
        os.chdir('/')
        shutil.rmtree(HOME, ignore_errors=True)
        os.makedirs(HOME)
        os.chdir(HOME)
        for n, m in list(sys.modules.items()):
            if str(getattr(m, '__file__', None) or '').startswith(HOME):
                del sys.modules[n]
        importlib.invalidate_caches()
        for n, text in files.items():
            os.makedirs(os.path.dirname(os.path.join(HOME, n)), exist_ok=True)
            with open(os.path.join(HOME, n), 'w', encoding='utf-8', newline='') as f:
                f.write(text)
        data = late.get('data')
        if data:
            data.start()
        left = list(inputs)
        def ask(prompt=''):
            if not left:
                raise EOFError('no more input')
            a = left.pop(0)
            print(f'{prompt}{a}')
            return a
        main = types.ModuleType('__main__')
        space = main.__dict__
        space['input'] = ask
        if data:
            space['chart_text'] = data.chart_text
        old, old_err, old_main = sys.stdout, sys.stderr, sys.modules.get('__main__')
        out = Out()
        try:
            sys.modules['__main__'] = main
            sys.stderr = Out()
            sys.stdout = Out()
            if before:
                exec(compile(before, 'earlier.py', 'exec'), space)
            sys.stdout = out
            if data:
                data.state.main = True
            exec(compile(code, 'main.py', 'exec'), space)
            return [True, out.getvalue(), '', '', 0, json.dumps({'images': data.finish()}) if data else '']
        except BaseException as e:
            if isinstance(e, SystemExit) and not e.code:
                return [True, out.getvalue(), '', '', 0, json.dumps({'images': data.finish()}) if data else '']
            line = getattr(e, 'lineno', None) if isinstance(e, SyntaxError) else None
            if line is None:
                for f in traceback.extract_tb(e.__traceback__):
                    if f.filename == 'main.py':
                        line = f.lineno
            msg = e.msg if isinstance(e, SyntaxError) else str(e)
            try:
                help = clue(e)
            except Exception:
                help = None
            return [False, out.getvalue(), type(e).__name__, msg, line or 0, json.dumps({'clue': help}) if help else '']
        finally:
            sys.stdout, sys.stderr = old, old_err
            if old_main is not None:
                sys.modules['__main__'] = old_main
    _run.late, _run.home = late, HOME
    return _run
_maker()
`
type Answer = [ok: boolean, out: string, type: string, message: string, line: number, extra: string]
type Runner = { (b: string, c: string, i: unknown, f: unknown): { toJs(): Answer; destroy(): void }; late: unknown; home: string }
type Data = { warm(name: string): void; prepare(code: string): void }
const runners = new WeakMap<PyodideAPI, Runner>(), extras = new WeakMap<PyodideAPI, Data>()
const runnerOf = (py: PyodideAPI) => { if (!runners.has(py)) runners.set(py, py.runPython(RUNNER)); return runners.get(py)! }

/** Puts one downloaded package in place. */
export const install = (py: PyodideAPI, wheel: ArrayBuffer) => py.unpackArchive(wheel, 'whl', { extractDir: py.runPython('import site; site.getsitepackages()[0]') })
/** Imports what a course needs, so that the first run is as quick as the others. */
export function warm(py: PyodideAPI, names: readonly Package[]) {
  const { late, home } = runnerOf(py)
  if (!extras.has(py)) { const make = py.runPython(DATA); extras.set(py, make(late, home)); py.runPython('import importlib; importlib.invalidate_caches()') }
  for (const n of names) extras.get(py)!.warm(n)
}
/** Imports what a program is about to use. The time limit starts after this. */
export const prepare = (py: PyodideAPI, code: string) => extras.get(py)?.prepare(code)

export function runPython(py: PyodideAPI, before: string, code: string, inputs: string[] = [], files: Record<string, string> = {}): RunResult {
  const r = runnerOf(py)(before, code, py.toPy(inputs), py.toPy(files)), [ok, out, type, message, line, extra] = r.toJs()
  r.destroy()
  const more: { images?: RunImage[]; clue?: RunError['clue'] } = extra ? JSON.parse(extra) : {}
  return ok ? { ok: true, table: null, out, ...(more.images?.length ? { images: more.images } : {}) } : { ok: false, out, error: { code: type, message, position: line || undefined, ...(more.clue ? { clue: more.clue } : {}) } }
}
