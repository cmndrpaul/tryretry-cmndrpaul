/** Everything a run needs when a course uses NumPy, pandas, matplotlib and the like: clean settings before each run, pictures after it, and charts put into words. Runs once, after the packages are in place. */
export const DATA = String.raw`
def _data(late, HOME):
    import sys, io, os, ast, json, base64, math, functools, importlib, warnings, datetime
    from types import SimpleNamespace
    TOPS = ('numpy', 'pandas', 'scipy', 'sklearn', 'matplotlib', 'joblib')
    WARM = {'numpy': [], 'pandas': [], 'matplotlib': ['matplotlib.pyplot'], 'scipy': [], 'sklearn': ['sklearn.' + m for m in ('linear_model', 'model_selection', 'metrics', 'preprocessing', 'pipeline', 'compose', 'impute', 'tree', 'ensemble', 'cluster')]}
    COLORS = ['#2b62b3', '#b87413', '#7d5fbf', '#4d9a3f', '#9c3557', '#5f8fd6']
    INK, DIM = '#0b1e3f', '#525d75'
    STYLE = {
        'figure.figsize': (4.8, 3.3), 'figure.dpi': 100, 'figure.constrained_layout.use': True, 'figure.constrained_layout.h_pad': .09, 'figure.constrained_layout.w_pad': .09, 'date.converter': 'concise', 'figure.facecolor': '#ffffff', 'savefig.facecolor': '#ffffff', 'axes.facecolor': '#ffffff',
        'font.size': 12.5, 'axes.titlesize': 14, 'axes.titleweight': 'bold', 'axes.titlepad': 10, 'axes.labelsize': 12.5, 'xtick.labelsize': 11.5, 'ytick.labelsize': 11.5, 'legend.fontsize': 11.5, 'figure.titlesize': 15, 'figure.titleweight': 'bold',
        'text.color': INK, 'axes.labelcolor': INK, 'axes.titlecolor': INK, 'xtick.color': DIM, 'ytick.color': DIM, 'axes.edgecolor': '#8a93a6', 'grid.color': '#dfe3ea',
        'axes.spines.top': False, 'axes.spines.right': False, 'axes.axisbelow': True, 'legend.frameon': False,
        'lines.linewidth': 2.2, 'lines.markersize': 7, 'patch.edgecolor': '#ffffff', 'patch.force_edgecolor': True, 'hatch.linewidth': 1,
    }
    seen = {}  # Modules as they were before any learner's code, so that plt.title = "Sales" does not break the next run.
    clean, st = {}, SimpleNamespace(shown=[], images=[], main=False)
    mod = sys.modules.get

    def remember(name):
        m = mod(name)
        if m is not None and name not in seen:
            seen[name] = {k: v for k, v in vars(m).items() if k[:1] != '_'}
    def repair():
        for name, was in seen.items():
            now = vars(mod(name) or SimpleNamespace())
            for k, v in was.items():
                if now.get(k, seen) is not v:
                    now[k] = v

    def setup():
        """After each new package: remember its settings and put ours on top."""
        if mod('numpy') and 'np' not in clean:
            import numpy as np
            real = np.random.default_rng
            @functools.wraps(real)
            def default_rng(seed=None):
                if seed is None and 'rng' in late:
                    late['rng'] += 1
                    seed = [7, late['rng']]
                return real(seed)
            np.random.default_rng = default_rng
            clean['np'] = (np.get_printoptions(), np.geterr())
            remember('numpy'), remember('numpy.random')
        if mod('pandas') and 'pd' not in clean:
            import pandas as pd
            from pandas._config import config
            for k, v in {'display.max_columns': None, 'display.width': 1000, 'display.expand_frame_repr': False, 'display.max_rows': 40, 'display.min_rows': 10, 'display.max_colwidth': 40}.items():
                pd.set_option(k, v)
            clean['pd'] = {k: pd.get_option(k) for k in list(config._registered_options) if k not in config._deprecated_options}
            remember('pandas')
        if mod('matplotlib') and 'mpl' not in clean:
            import matplotlib
            matplotlib.use('agg')
            import matplotlib.pyplot as plt
            from matplotlib.figure import Figure
            from cycler import cycler
            matplotlib.rcParams.update(STYLE)
            matplotlib.rcParams['axes.prop_cycle'] = cycler(color=COLORS)
            plt.show = show
            Figure.show = lambda self, warn=True: None
            watch()
            fig, ax = plt.subplots()
            ax.set_title('ready')
            fig.savefig(io.BytesIO())
            plt.close('all')
            clean['mpl'] = dict(matplotlib.rcParams)
            remember('matplotlib'), remember('matplotlib.pyplot')

    def warm(name):
        top = {'scikit-learn': 'sklearn'}.get(name, name)
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            for m in [top, *WARM.get(top, [])]:
                importlib.import_module(m)
            setup()

    def prepare(code):
        """Imports what the program is about to import, before the clock of the time limit starts."""
        try:
            tree = ast.parse(code)
        except Exception:
            return
        found = []
        for n in ast.walk(tree):
            if isinstance(n, ast.Import):
                found += [a.name for a in n.names]
            elif isinstance(n, ast.ImportFrom) and n.module and not n.level:
                found += [n.module] + [n.module + '.' + a.name for a in n.names]
        for m in found:
            if m.split('.')[0] in TOPS and m not in sys.modules:
                try:
                    if importlib.util.find_spec(m):
                        importlib.import_module(m)
                except BaseException:
                    pass
        setup()

    def start():
        repair()
        late['rng'] = 0
        st.shown, st.images, st.main = [], [], False
        warnings.filters[:] = late['filters']
        getattr(warnings, '_filters_mutated', lambda: None)()
        if 'np' in clean:
            import numpy as np
            np.random.seed(7)
            np.set_printoptions(**clean['np'][0])
            np.seterr(**clean['np'][1])
        if 'pd' in clean:
            import pandas as pd
            for k, v in clean['pd'].items():
                if pd.get_option(k) != v:
                    pd.set_option(k, v)
        if 'mpl' in clean:
            import matplotlib
            matplotlib.pyplot.close('all')
            dict.update(matplotlib.rcParams, clean['mpl'])

    # Charts
    def managers():
        helpers = mod('matplotlib._pylab_helpers')
        return [m.canvas.figure for m in helpers.Gcf.get_all_fig_managers()] if helpers else []
    def on_slices(ax):
        """Percentages inside a dark slice become white, so that they can be read."""
        from matplotlib import colors, patches
        for w in ax.patches:
            if isinstance(w, patches.Wedge):
                r, g, b, _ = w.get_facecolor()
                for t in ax.texts:
                    x, y = t.get_position()
                    x, y = x - w.center[0], y - w.center[1]
                    if .2126 * r ** 2.2 + .7152 * g ** 2.2 + .0722 * b ** 2.2 < .18 and math.hypot(x, y) < w.r * .97 and (math.degrees(math.atan2(y, x)) - w.theta1) % 360 < (w.theta2 - w.theta1) and colors.to_hex(t.get_color()) == INK:
                        t.set_color('#ffffff')
    def quiet(f):
        @functools.wraps(f)
        def g(*a, **k):
            with warnings.catch_warnings():
                warnings.simplefilter('ignore')
                return f(*a, **k)
        return g
    @quiet
    def draw(fig):
        said = describe(fig)
        st.shown.append(said)
        if st.main and len(st.images) < 8:
            w, h = (float(x) for x in fig.get_size_inches())
            for ax in fig.axes:
                on_slices(ax)
            pic = io.BytesIO()
            fig.savefig(pic, format='png', dpi=max(40, min(200, 1100 / max(w, h * .8))))
            st.images.append({'src': 'data:image/png;base64,' + base64.b64encode(pic.getvalue()).decode(), 'alt': alt(said), 'w': round(w, 2), 'h': round(h, 2), 'chart': said})
    def show(*a, **k):
        """Like closing the window on a real computer: what comes after show starts with an empty chart."""
        for f in managers():
            draw(f)
        mod('matplotlib.pyplot').close('all')
    def finish():
        for f in managers():
            draw(f)
        return st.images

    def watch():
        """Remembers which ends of an axis the program chose, and what a box plot shows."""
        from matplotlib.axes import Axes
        from matplotlib.axes._base import _AxesBase
        def limits(name, keys):
            real = getattr(_AxesBase, name)
            @functools.wraps(real)
            def f(self, *a, **k):
                r = real(self, *a, **k)
                if k.get('auto', False) is False and not str(sys._getframe(1).f_globals.get('__name__')).startswith('pandas'):
                    ends = list(a[0]) if a and isinstance(a[0], (tuple, list)) else list(a)
                    ends = (ends + [None, None])[:2]
                    mine = self.__dict__.setdefault('_chosen', {}).setdefault(name[-4], [False, False])
                    for i in (0, 1):
                        if ends[i] is not None or any(k.get(x) is not None for x in keys[i]):
                            mine[i] = True
                return r
            setattr(_AxesBase, name, f)
        limits('set_xlim', (('left', 'xmin'), ('right', 'xmax')))
        limits('set_ylim', (('bottom', 'ymin'), ('top', 'ymax')))
        def labels(which):
            real = getattr(_AxesBase, f'set_{which}label')
            @functools.wraps(real)
            def f(self, *a, **k):
                by = sys._getframe(1)
                # pandas writes the name of a column there by itself. Nobody should have to copy that.
                own = not str(by.f_globals.get('__name__')).startswith('pandas') or getattr(by.f_locals.get('self'), which + 'label', None) is not None
                self.__dict__.setdefault('_own', {})[which] = own
                return real(self, *a, **k)
            setattr(_AxesBase, f'set_{which}label', f)
        labels('x'), labels('y')
        box = Axes.legend
        @functools.wraps(box)
        def legend(self, *a, **k):
            self.__dict__.setdefault('_own', {})['legend'] = not str(sys._getframe(1).f_globals.get('__name__')).startswith('pandas')
            return box(self, *a, **k)
        Axes.legend = legend
        real = Axes.bxp
        @functools.wraps(real)
        def bxp(self, stats, *a, **k):
            r = real(self, stats, *a, **k)
            self.__dict__.setdefault('_boxes', []).append((stats, r))
            return r
        Axes.bxp = bxp

    def num(v):
        try:
            v = float(v)
        except (TypeError, ValueError):
            return str(v)
        return float(f'{v:.6g}') if math.isfinite(v) else None
    def date(v):
        if hasattr(v, 'to_timestamp'):  # pandas turns a run of months into periods such as 2026-01.
            return str(v)
        v = mod('pandas').Timestamp(v) if mod('pandas') else v
        return str(v)[:10] if str(v)[10:] in ('', ' 00:00:00') else str(v)[:19]
    def is_date(v):
        return hasattr(v, 'to_timestamp') or isinstance(v, (datetime.date, datetime.datetime)) or type(v).__name__ == 'datetime64'
    def names_of(axis):
        """Position and name of each tick that has a name of its own."""
        from matplotlib import ticker, category
        units = getattr(axis.units, '_mapping', None)
        got = {float(v): k for k, v in units.items()} if units else {}
        loc, fmt = axis.get_major_locator(), axis.get_major_formatter()
        if isinstance(loc, ticker.FixedLocator) and not isinstance(fmt, (ticker.ScalarFormatter, ticker.NullFormatter, category.StrCategoryFormatter)):
            for i, p in enumerate(loc.locs):
                try:
                    t = str(fmt(p, i)).strip()
                except Exception:
                    t = ''
                if t:
                    got[float(p)] = t
        return got
    def dated(axis):
        conv = axis.get_converter() if hasattr(axis, 'get_converter') else getattr(axis, 'converter', None)
        return 'Date' in type(conv).__name__ and not getattr(axis.units, '_mapping', None)
    def namer(axis):
        names, days = names_of(axis), dated(axis)
        def f(v):
            if is_date(v):
                return date(v)
            if isinstance(v, str):
                return v
            v = num(v)
            if v is None or isinstance(v, str):
                return v
            if names:
                near = min(names, key=lambda p: abs(p - v))
                if abs(near - v) < .5:
                    return names[near]
            if days:
                try:
                    from matplotlib.dates import num2date
                    return date(num2date(v).replace(tzinfo=None))
                except Exception:
                    pass
            return v
        return f
    def side(ax, axis, which, bars):
        from matplotlib import ticker
        lo, hi = sorted(getattr(ax, f'get_{which}lim')())
        chosen = list(ax.__dict__.get('_chosen', {}).get(which, [False, False]))
        fmt, names = axis.get_major_formatter(), names_of(axis)
        sample = None
        if not names and not dated(axis) and axis.get_scale() == 'linear' and not isinstance(fmt, (ticker.ScalarFormatter, ticker.NullFormatter)):
            try:
                sample = str(fmt(1000, 0))
            except Exception:
                pass
        ticks = [num(p) for p in axis.get_major_locator().locs] if isinstance(axis.get_major_locator(), ticker.FixedLocator) and not names else None
        out = {'label': axis.get_label().get_text().strip(), 'own': ax.__dict__.get('_own', {}).get(which, True), 'lo': num(lo), 'hi': num(hi), 'set': chosen, 'scale': axis.get_scale(), 'sample': sample, 'ticks': ticks, 'names': [names[p] for p in sorted(names) if lo <= p <= hi], 'flipped': bool(axis.get_inverted())}
        out['zero'] = bool(bars and abs(lo) < 1e-9 * max(1, abs(hi)))
        if dated(axis):
            f = namer(axis)
            out['dates'] = [f(lo), f(hi)]
        return out

    def panel(ax):
        from matplotlib import patches, collections, image, container, colors
        fx, fy = namer(ax.xaxis), namer(ax.yaxis)
        wedges = [p for p in ax.patches if isinstance(p, patches.Wedge)]
        boxes, skip = [], set()
        for stats, made in ax.__dict__.get('_boxes', []):
            def called(i):
                m = made['medians'][i]
                x, y = m.get_xdata(), m.get_ydata()
                return str(word(fx(sum(x) / len(x)) if y[0] == y[-1] else fy(sum(y) / len(y))))
            boxes += [{'name': called(i), **{k: num(s[v]) for k, v in (('low', 'whislo'), ('q1', 'q1'), ('middle', 'med'), ('q3', 'q3'), ('high', 'whishi'))}, 'far': len(s.get('fliers', []))} for i, s in enumerate(stats)]
            skip |= {id(a) for l in made.values() for a in l}
        name = lambda a: '' if str(a.get_label()).startswith('_') else str(a.get_label())
        bars, kinds, paint = [], [], []
        for c in ax.containers:
            if not isinstance(c, container.BarContainer) or not len(c):
                continue
            up = getattr(c, 'orientation', None) != 'horizontal'
            spans = [(num(p.get_x()), num(p.get_x() + p.get_width()), num(p.get_y()), num(p.get_height())) if up else (num(p.get_y()), num(p.get_y() + p.get_height()), num(p.get_x()), num(p.get_width())) for p in c]
            ordered = sorted(spans, key=lambda s: s[0] or 0)
            touch = len(spans) > 1 and all(a[1] is not None and b[0] is not None and abs(a[1] - b[0]) < 1e-6 * max(1, abs(a[1])) for a, b in zip(ordered, ordered[1:]))
            if touch:
                bars.append({'of': name(c), 'way': 'up' if up else 'side', 'bins': [[a, b, v] for a, b, _, v in ordered]})
                kinds.append('histogram')
            else:
                f, axis = (fx, ax.xaxis) if up else (fy, ax.yaxis)
                items = [[f((a + b) / 2), v, base or 0] for a, b, base, v in (ordered if up == (not axis.get_inverted()) else ordered[::-1])]
                bars.append({'of': name(c), 'way': 'up' if up else 'side', 'items': items})
                kinds.append('bar chart' if up else 'horizontal bar chart')
            for p in c:
                paint.append(colors.to_hex(p.get_facecolor()))
        full = {id(c.lines[0]): name(c) for c in ax.containers if isinstance(c, container.ErrorbarContainer) and c.lines[0] is not None}
        parts = {id(x) for c in ax.containers if isinstance(c, container.ErrorbarContainer) for x in c.lines[1]}
        lines, points, across = [], [], []
        for l in ax.lines:
            if id(l) in skip or id(l) in parts or not l.get_visible():
                continue
            in_x, in_y = l.get_transform().contains_branch_seperately(ax.transData)
            if in_y and not in_x:
                across.append(['across', fy(l.get_ydata(orig=True)[0])])
                continue
            if in_x and not in_y:
                across.append(['up', fx(l.get_xdata(orig=True)[0])])
                continue
            xs, ys = list(l.get_xdata(orig=True)), list(l.get_ydata(orig=True))
            got = [[fx(x), fy(y) if isinstance(y, str) or is_date(y) else num(y)] for x, y in zip(xs, ys)]
            got = [p for p in got if p[1] is not None] if len(got) < 5000 else got[:5000]
            if not got:
                continue
            what = {'of': name(l) or full.get(id(l), ''), 'at': got}
            dots = l.get_linestyle() in ('None', '', ' ')
            (points if dots else lines).append(what)
            kinds.append('scatter chart' if dots else 'line chart')
            paint.append(colors.to_hex(l.get_color()))
        areas, grid = 0, None
        for c in ax.collections:
            if id(c) in skip or not c.get_visible():
                continue
            if isinstance(c, collections.PathCollection):
                got = [[fx(x), fy(y)] for x, y in c.get_offsets().tolist()]
                got = [p for p in got if None not in p]
                if got:
                    points.append({'of': name(c), 'at': got[:5000]})
                    kinds.append('scatter chart')
                    paint += [colors.to_hex(x) for x in c.get_facecolor()[:50]]
            elif isinstance(c, collections.QuadMesh):
                grid = c.get_array()
            elif isinstance(c, collections.PolyCollection):
                areas += 1
                kinds.append('area chart')
        for i in ax.images:
            grid = i.get_array()
        if grid is not None:
            grid = grid.tolist()
            kinds.append('heatmap')
            grid = [[num(v) if not isinstance(v, list) else str(v) for v in r] if isinstance(r, list) else num(r) for r in grid][:60]
        if boxes:
            kinds.append('box plot')
        if wedges:
            kinds.append('pie chart')
            paint += [colors.to_hex(w.get_facecolor()) for w in wedges]
        slices = [[name(w), num(round((w.theta2 - w.theta1) / 3.6, 1))] for w in wedges]
        leg = ax.get_legend()
        legend = [t.get_text().strip() for t in leg.get_texts()] if leg else []
        # legend(["2024", "2025"]) gives names to what has none.
        series = [*lines, *points, *bars]
        if leg and len(legend) == len(series) and not any(s['of'] for s in series):
            for s, t in zip(series, legend):
                s['of'] = t
        if len(series) < 2 and (not leg or not ax.__dict__.get('_own', {}).get('legend', True)) or not leg:
            for s in series:
                s['of'] = ''
        x_side, y_side = side(ax, ax.xaxis, 'x', any(b['way'] == 'side' for b in bars)), side(ax, ax.yaxis, 'y', any(b['way'] == 'up' for b in bars))
        if wedges:
            x_side['set'] = y_side['set'] = [False, False]
        used = {s[0] for s in slices}
        return {
            'kinds': list(dict.fromkeys(kinds)), 'title': (ax.get_title() or ax.get_title('left') or ax.get_title('right')).strip(),
            'x': x_side, 'y': y_side,
            'bars': bars, 'lines': lines, 'points': points, 'across': across, 'slices': slices, 'boxes': boxes, 'grid': grid, 'areas': areas,
            'legend': legend, 'legendOwn': len(legend) > 1 or ax.__dict__.get('_own', {}).get('legend', True), 'legendTitle': leg.get_title().get_text().strip() if leg else '', 'text': [t.get_text().strip() for t in ax.texts if t.get_text().strip() and t.get_text() not in used and t.get_visible()],
            'colors': list(dict.fromkeys(paint)),
        }
    def describe(fig):
        parts = [panel(a) for a in fig.axes if a.get_visible() and not hasattr(a, '_colorbar') and (a.axison or a.has_data())]
        top = (fig.get_suptitle() or '').strip()
        if len(parts) == 1 and top and not parts[0]['title']:
            parts[0]['title'], top = top, ''
        if len(parts) == 1 and fig.legends and not parts[0]['legend']:
            parts[0]['legend'] = [t.get_text().strip() for t in fig.legends[0].get_texts()]
        return {'title': top, 'parts': parts}

    # The same description as words
    def word(v):
        return 'missing' if v is None else v if isinstance(v, str) else f'{v:.6g}' if abs(v) < 1e6 else f'{v:,.0f}'.replace(',', '')
    def axis_words(a):
        ends = []
        lo, hi = a.get('dates') or (a['lo'], a['hi'])
        if a['set'][0] or a['zero']:
            ends.append('starts at ' + word(0 if a['zero'] else lo))
        if a['set'][1]:
            ends.append('ends at ' + word(hi))
        if a['scale'] != 'linear':
            ends.append(a['scale'] + ' scale')
        if a['sample']:
            ends.append('1000 is written ' + a['sample'])
        return ', '.join(ends) or 'automatic'
    def rows(p):
        out = [('kind', ' and '.join(p['kinds']) or 'empty'), ('title', p['title']), ('x label', p['x']['label']), ('y label', p['y']['label']), ('x axis', axis_words(p['x'])), ('y axis', axis_words(p['y'])), ('x names', ', '.join(p['x']['names'])), ('y names', ', '.join(p['y']['names']))]
        of = lambda s: f" ({s['of']})" if s['of'] else ''
        for b in p['bars']:
            if 'bins' in b:
                out.append(('bins' + of(b), ', '.join(f'{word(x)} to {word(y)}: {word(v)}' for x, y, v in b['bins'])))
            else:
                out.append(('bars' + of(b), ', '.join(f'{word(n)} {word(v)}' + (f' from {word(base)}' if base else '') for n, v, base in b['items'])))
        for key in ('lines', 'points'):
            for l in p[key]:
                at = l['at'] if key == 'lines' else sorted(l['at'], key=lambda q: [str(type(v)) + word(v) if isinstance(v, str) or v is None else f'{v:030.6f}' for v in q])
                out.append((key + of(l), ', '.join(f'({word(x)}, {word(y)})' for x, y in at)))
        out += [('across', 'line ' + d + ' at ' + word(v)) for d, v in p['across']]
        out.append(('slices', ', '.join(f'{n} {word(v)}%' for n, v in p['slices'])))
        out += [('boxes', f"{b['name']}: middle {word(b['middle'])}, box {word(b['q1'])} to {word(b['q3'])}, reach {word(b['low'])} to {word(b['high'])}, {b['far']} far away") for b in p['boxes']]
        if p['grid'] is not None:
            out.append(('grid', ' / '.join(' '.join(word(v) for v in r) if isinstance(r, list) else word(r) for r in p['grid'])))
        out += [('areas', str(p['areas']) if p['areas'] else ''), ('legend', ', '.join(p['legend'])), ('text', ', '.join(p['text']))]
        return out
    KEYS = ('kind', 'title', 'x label', 'y label', 'x axis', 'y axis', 'x names', 'y names', 'bars', 'bins', 'lines', 'points', 'across', 'slices', 'boxes', 'grid', 'areas', 'legend', 'text', 'colors', 'count')
    def chart_text(*keys):
        """For checks: every chart the program made, in words. Keys pick some of the lines."""
        for k in keys:
            if k not in KEYS:
                raise ValueError(f'chart_text does not know {k!r}. It knows: ' + ', '.join(KEYS))
        charts = st.shown + [describe(f) for f in managers()]
        out = [f'charts: {len(charts)}'] if not keys or 'count' in keys else []
        for n, c in enumerate(charts):
            if len(charts) > 1:
                out.append(f'chart {n + 1}')
            if c['title'] and (not keys or 'title' in keys):
                out.append('title above all: ' + c['title'])
            for i, p in enumerate(c['parts']):
                if len(c['parts']) > 1:
                    out.append(f'part {i + 1}')
                got = rows(p) + ([('colors', ', '.join(p['colors']))] if 'colors' in keys else [])
                for k in keys or ['']:
                    if k == 'count':
                        continue
                    mine = [(a, b) for a, b in got if not keys or a == k or a.startswith(k + ' (')]
                    auto = [a for a, own in (('x label', p['x']['own']), ('y label', p['y']['own']), ('legend', p['legendOwn'])) if not own and not keys]
                    out += [f'{a}: {b or "none"}' for a, b in mine if (b or keys) and a not in auto] or ([f'{k}: none'] if k else [])
        return '\n'.join(out) if charts or 'count' in keys else 'no chart'
    def alt(c):
        out = [c['title'] + '.'] if c['title'] else []
        for p in c['parts']:
            kind = ' and '.join(p['kinds']) or 'empty chart'
            out.append(kind[0].upper() + kind[1:] + (': ' + p['title'] if p['title'] else '') + '.')
            for a, way in ((p['x'], 'Horizontal'), (p['y'], 'Vertical')):
                if a['label']:
                    out.append(f"{way} axis: {a['label']}.")
            for s in [*p['bars'], *p['lines'], *p['points']][:4]:
                at = s.get('items') or s.get('bins') or s['at']
                some = ', '.join(f'{word(q[0])} to {word(q[1])}: {word(q[2])}' if 'bins' in s else f'{word(q[0])}: {word(q[1])}' for q in at[:8])
                out.append(('For ' + s['of'] + ', ' if s['of'] else '') + (some if len(at) <= 8 else some + f', and {len(at) - 8} more') + '.')
            out += [f"{b['name'] or 'Box'}: middle {word(b['middle'])}, from {word(b['low'])} to {word(b['high'])}." for b in p['boxes'][:8]]
            if p['grid'] and isinstance(p['grid'][0], list):
                out.append(f"{len(p['grid'])} rows and {len(p['grid'][0])} columns of colored squares.")
            if p['slices']:
                out.append(', '.join(f'{n} {word(v)}%' for n, v in p['slices']) + '.')
        return ' '.join(out)

    # Names that help to explain an error
    def clue(e, frames, wanted):
        pd, kind = mod('pandas'), type(e).__name__
        mine = next((f for f in reversed(frames) if f.f_code.co_filename in ('main.py', 'earlier.py')), None)
        inner = frames[frames.index(mine) + 1:] if mine else frames
        if pd and isinstance(e, KeyError):
            keys = [f.f_locals.get('self') for f in inner]
            tables = [x for x in [getattr(k, '__dict__', {}).get('obj', k) for k in keys] + [f.f_locals.get('obj') for f in inner] if isinstance(x, (pd.DataFrame, pd.Series))]
            # With a merge there are two tables. The one without the name is the one to talk about.
            table = next((t for t in reversed(tables) if isinstance(t, pd.DataFrame) and wanted not in map(str, t.columns)), tables[-1] if tables else None)
            index = next((k for k in reversed(keys) if isinstance(k, pd.Index)), None)
            if isinstance(table, pd.DataFrame):
                rows = index is not None and table.columns is not index and not table.columns.equals(index)
                return {'where': 'row' if rows else 'column', 'names': [str(x) for x in ((index if index is not None else table.index) if rows else table.columns)]}
            if table is not None or index is not None:
                return {'where': 'row', 'names': [str(x) for x in (index if index is not None else table.index)]}
        if isinstance(e, AttributeError) and getattr(e, 'obj', None) is not None:
            table = pd and isinstance(e.obj, pd.DataFrame)
            return {'where': 'name', 'names': [*(map(str, e.obj.columns) if table else []), *(n for n in dir(e.obj) if n[:1] != '_')]}
        if isinstance(e, ImportError) and not isinstance(e, ModuleNotFoundError) and mod(e.name or ''):
            return {'where': 'name', 'names': [n for n in dir(mod(e.name)) if n[:1] != '_']}
        if kind == 'UndefinedVariableError':
            table = next((f.f_locals.get('self') for f in inner if isinstance(f.f_locals.get('self'), pd.DataFrame)), None)
            if table is not None:
                return {'where': 'column', 'names': [str(x) for x in table.columns]}
        return None
    late['filters'] = list(warnings.filters)
    late['data'] = data = SimpleNamespace(warm=warm, prepare=prepare, start=start, finish=finish, clue=clue, chart_text=chart_text, state=st)
    return data
_data
`
