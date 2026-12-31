import type { PyodideAPI } from 'pyodide'
import type { RunResult } from './run.ts'

/** Each run gets its own empty namespace. `before` runs first, without showing what it prints. */
const RUNNER = `
def _maker():
    import sys, io, os, shutil, time, types, traceback, random, importlib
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
    def _run(before, code, inputs):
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
        # The learner's own modules are read again on every run.
        for n, m in list(sys.modules.items()):
            if (getattr(m, '__file__', None) or '').startswith(HOME):
                del sys.modules[n]
        importlib.invalidate_caches()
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
        old, old_err, old_main = sys.stdout, sys.stderr, sys.modules.get('__main__')
        out = Out()
        try:
            sys.modules['__main__'] = main
            sys.stderr = Out()
            sys.stdout = Out()
            if before:
                exec(compile(before, 'earlier.py', 'exec'), space)
            sys.stdout = out
            exec(compile(code, 'main.py', 'exec'), space)
            return [True, out.getvalue(), '', '', 0]
        except BaseException as e:
            if isinstance(e, SystemExit) and not e.code:
                return [True, out.getvalue(), '', '', 0]
            line = getattr(e, 'lineno', None) if isinstance(e, SyntaxError) else None
            if line is None:
                for f in traceback.extract_tb(e.__traceback__):
                    if f.filename == 'main.py':
                        line = f.lineno
            msg = e.msg if isinstance(e, SyntaxError) else str(e)
            return [False, out.getvalue(), type(e).__name__, msg, line or 0]
        finally:
            sys.stdout, sys.stderr = old, old_err
            if old_main is not None:
                sys.modules['__main__'] = old_main
    return _run
_maker()
`
const runners = new WeakMap<PyodideAPI, (b: string, c: string, i: unknown) => { toJs(): [boolean, string, string, string, number]; destroy(): void }>()
export function runPython(py: PyodideAPI, before: string, code: string, inputs: string[] = []): RunResult {
  if (!runners.has(py)) runners.set(py, py.runPython(RUNNER))
  const r = runners.get(py)!(before, code, py.toPy(inputs)), [ok, out, type, message, line] = r.toJs()
  r.destroy()
  return ok ? { ok: true, table: null, out } : { ok: false, out, error: { code: type, message, position: line || undefined } }
}
