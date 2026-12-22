import { moves, muscles, equipmentTypes } from './data.js';
import { h, $, segmented, transition, toast } from './ui.js';
import { uid, cleanItem, startSession, weeklyVolume, history, suggestion, parseImport, sanitize } from './store.js';
import { createTimer } from './timer.js';

const exerciseOptions = selected => Object.entries(equipmentTypes).map(([key, label]) => h('optgroup', { label },
  Object.values(moves).filter(m => m.equipment === key).map(m => h('option', { value: m.id, selected: m.id === selected }, m.name))));
const when = iso => new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(iso));
const amount = (ex, n) => `${n}${ex === 'plank' ? ' s' : ''}`;

export function createTrain(app) {
  const { store } = app;
  const body = h('div', { class: 'train-body' }), timer = createTimer();
  let tab = 'today', progressEx;
  const tabs = segmented('Training section', [['today', 'Today'], ['routines', 'Routines'], ['history', 'History'], ['progress', 'Progress']], tab, id => { tab = id; transition(render); }, 'scroll');
  $('#train').append(h('div', { class: 'page-head' }, h('p', { class: 'kicker' }, 'Training log'), h('h1', {}, 'Your training'), h('p', {}, 'Saved only in this browser. Export a copy any time.')), tabs.el, body);
  document.body.append(timer.el);

  const set = (fn, redraw = true) => { store.update(fn); if (redraw) render(); if (!store.saved) toast('This browser is blocking storage, so changes will not survive a reload.'); };
  const number = (label, value, onChange, { min = 0, max = 999, step = 1 } = {}) => h('label', { class: 'num' }, h('span', {}, label),
    h('input', { type: 'number', inputmode: step < 1 ? 'decimal' : 'numeric', min, max, step, value, onchange: e => { const v = e.target.valueAsNumber; onChange(Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min); } }));
  const empty = (title, text, ...actions) => h('div', { class: 'empty' }, h('b', {}, title), h('p', {}, text), ...actions);
  /** Delete at once, offer to put it back. */
  function remove(key, index, label) {
    let gone;
    set(s => { [gone] = s[key].splice(index, 1); });
    toast(`${label} deleted`, { label: 'Undo', run: () => set(s => s[key].splice(index, 0, gone)) });
  }
  const go = id => { tab = id; tabs.set(id); transition(render); };

  function today() {
    const s = store.state, a = s.active;
    if (!a) {
      const days = s.routines.flatMap(r => r.days.filter(d => d.items.length).map(d => ({ r, d })));
      if (!days.length) return empty('No routine yet', 'Build your own, or save a Kineframe example to start logging.',
        h('button', { class: 'primary', onclick: () => go('routines') }, 'Build a routine'), h('a', { class: 'pill', href: '#programs' }, 'Browse examples'));
      return h('div', { class: 'routines' }, days.map(({ r, d }) => h('article', { class: 'routine' }, h('p', { class: 'kicker' }, r.name), h('h3', {}, d.name),
        h('p', {}, d.items.map(i => moves[i.ex].name).join(', ')),
        h('button', { class: 'primary', onclick: () => set(st => { st.active = startSession(r, d); }) }, 'Start workout'))));
    }
    const groups = [];
    a.sets.forEach((x, i) => { if (groups.at(-1)?.ex !== x.ex) groups.push({ ex: x.ex, sets: [] }); groups.at(-1).sets.push([x, i]); });
    const done = a.sets.filter(x => x.done).length;
    return h('div', { class: 'session' },
      h('div', { class: 'section-head' }, h('div', {}, h('h2', {}, a.name), h('p', { id: 'doneCount' }, `${done} of ${a.sets.length} sets done`))),
      groups.map(g => {
        const first = g.sets[0][0];
        const hint = suggestion(s.sessions, { ex: g.ex, sets: g.sets.length, lo: first.lo, hi: first.hi }, s.unit);
        return h('section', { class: 'log' },
          h('header', {}, h('h3', {}, h('a', { href: `#studio/${g.ex}` }, moves[g.ex].name)), h('small', {}, `Target ${first.lo}–${amount(g.ex, first.hi)}`)),
          hint ? h('p', { class: 'hint' }, h('span', {}, `Try ${hint.weight ? `${hint.weight} ${s.unit} × ` : ''}${amount(g.ex, hint.reps)}. ${hint.note}`),
            h('button', { class: 'quiet', onclick: () => set(st => { for (const [, i] of g.sets) if (!st.active.sets[i].done) Object.assign(st.active.sets[i], { weight: hint.weight, reps: hint.reps }); }) }, 'Use')) : null,
          g.sets.map(([x, i], n) => h('div', { class: `set ${x.done ? 'done' : ''}` }, h('span', {}, `Set ${n + 1}`),
            number(s.unit, x.weight, v => set(st => { st.active.sets[i].weight = v; }, false), { max: 2000, step: 0.5 }),
            number(g.ex === 'plank' ? 'seconds' : 'reps', x.reps, v => set(st => { st.active.sets[i].reps = Math.round(v); }, false), { max: 600 }),
            h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: x.done, onchange: e => {
              set(st => { st.active.sets[i].done = e.target.checked; }, false);
              e.target.closest('.set').classList.toggle('done', e.target.checked);
              $('#doneCount').textContent = `${store.state.active.sets.filter(v => v.done).length} of ${store.state.active.sets.length} sets done`;
              if (e.target.checked && x.rest) timer.start(x.rest);
            } }), h('span', {}, 'Done')))),
          h('button', { class: 'quiet', onclick: () => set(st => { const [last, i] = g.sets.at(-1); st.active.sets.splice(i + 1, 0, { ...last, done: false }); }) }, '+ Add set'));
      }),
      h('div', { class: 'actions' },
        h('button', { class: 'primary', onclick: () => {
          if (!store.state.active.sets.some(x => x.done)) return toast('Mark at least one set as done first.');
          timer.stop(); set(st => { st.sessions.push({ ...st.active, date: new Date().toISOString() }); st.active = null; }); toast('Workout saved'); go('history');
        } }, 'Finish workout'),
        h('button', { class: 'pill', onclick: () => { const gone = store.state.active; timer.stop(); set(st => { st.active = null; }); toast('Workout discarded', { label: 'Undo', run: () => set(st => { st.active = gone; }) }); } }, 'Discard')));
  }

  function routines() {
    const s = store.state;
    const add = () => set(st => st.routines.push({ id: uid(), name: `Routine ${st.routines.length + 1}`, days: [{ name: 'Day 1', items: [] }] }));
    if (!s.routines.length) return empty('Nothing saved yet', 'A routine holds one or more training days, so it can be a whole split.',
      h('button', { class: 'primary', onclick: add }, 'New routine'), h('a', { class: 'pill', href: '#programs' }, 'Browse examples'));
    return h('div', { class: 'builder' }, s.routines.map((r, ri) => h('article', { class: 'routine' },
      h('label', { class: 'name' }, h('span', { class: 'sr-only' }, 'Routine name'), h('input', { value: r.name, maxlength: 80, onchange: e => set(st => { st.routines[ri].name = e.target.value || 'My routine'; }, false) })),
      r.days.map((d, di) => h('section', {},
        h('div', { class: 'day-head' }, h('label', {}, h('span', { class: 'sr-only' }, 'Day name'), h('input', { value: d.name, maxlength: 80, onchange: e => set(st => { st.routines[ri].days[di].name = e.target.value || `Day ${di + 1}`; }, false) })),
          r.days.length > 1 ? h('button', { class: 'quiet', onclick: () => { const gone = store.state.routines[ri].days[di]; set(st => st.routines[ri].days.splice(di, 1)); toast(`${gone.name} removed`, { label: 'Undo', run: () => set(st => st.routines[ri].days.splice(di, 0, gone)) }); } }, 'Remove day') : null),
        d.items.map((it, ii) => h('div', { class: 'item' }, h('a', { href: `#studio/${it.ex}` }, moves[it.ex].name),
          number('sets', it.sets, v => edit(ri, di, ii, { sets: v }), { min: 1, max: 20 }),
          number('min', it.lo, v => edit(ri, di, ii, { lo: v }), { min: 1, max: 600 }),
          number('max', it.hi, v => edit(ri, di, ii, { hi: v }), { min: 1, max: 600 }),
          number(s.unit, it.weight, v => edit(ri, di, ii, { weight: v }), { max: 2000, step: 0.5 }),
          number('rest s', it.rest, v => edit(ri, di, ii, { rest: v }), { max: 900, step: 15 }),
          h('div', { class: 'item-actions' },
            h('button', { 'aria-label': `Move ${moves[it.ex].name} up`, disabled: !ii, onclick: () => set(st => { const l = st.routines[ri].days[di].items; [l[ii - 1], l[ii]] = [l[ii], l[ii - 1]]; }) }, '↑'),
            h('button', { 'aria-label': `Remove ${moves[it.ex].name}`, onclick: () => { const gone = store.state.routines[ri].days[di].items[ii]; set(st => st.routines[ri].days[di].items.splice(ii, 1)); toast(`${moves[gone.ex].name} removed`, { label: 'Undo', run: () => set(st => st.routines[ri].days[di].items.splice(ii, 0, gone)) }); } }, '×')))),
        h('label', { class: 'adder' }, h('span', { class: 'sr-only' }, 'Add exercise'), h('select', { onchange: e => { if (e.target.value) set(st => st.routines[ri].days[di].items.push(cleanItem({ ex: e.target.value }))); } }, h('option', { value: '' }, '+ Add exercise'), exerciseOptions())))),
      h('div', { class: 'actions' }, h('button', { class: 'pill', onclick: () => set(st => st.routines[ri].days.push({ name: `Day ${st.routines[ri].days.length + 1}`, items: [] })) }, '+ Add day'),
        h('button', { class: 'quiet danger', onclick: () => remove('routines', ri, r.name) }, 'Delete routine')))),
      h('button', { class: 'primary', onclick: add }, 'New routine'));
  }
  function edit(ri, di, ii, change) {
    set(st => { const l = st.routines[ri].days[di].items; l[ii] = cleanItem({ ...l[ii], ...change }); });
  }

  function past() {
    const list = store.state.sessions;
    if (!list.length) return empty('No workouts logged', 'Finished workouts appear here.', h('button', { class: 'primary', onclick: () => go('today') }, 'Start one'));
    return h('div', { class: 'history' }, list.map((x, i) => [x, i]).reverse().map(([x, i]) => {
      const done = x.sets.filter(s => s.done);
      const by = {}; for (const s of done) (by[s.ex] ||= []).push(s);
      return h('details', {}, h('summary', {}, h('b', {}, x.name), h('span', {}, `${when(x.date)} · ${done.length} ${done.length === 1 ? 'set' : 'sets'}`)),
        h('ul', {}, Object.entries(by).map(([ex, sets]) => h('li', {}, h('a', { href: `#studio/${ex}` }, moves[ex].name), h('span', {}, sets.map(s => s.weight ? `${s.weight}×${s.reps}` : amount(ex, s.reps)).join(', '))))),
        h('button', { class: 'quiet danger', onclick: () => remove('sessions', i, x.name) }, 'Delete workout'));
    }));
  }

  function progress() {
    const s = store.state, volume = weeklyVolume(s.sessions), max = Math.max(10, ...Object.values(volume));
    const logged = [...new Set(s.sessions.flatMap(x => x.sets.filter(v => v.done && v.reps).map(v => v.ex)))];
    if (!logged.length) return empty('Progress starts with one workout', 'Log a set to see weekly muscle volume and exercise trends.', h('button', { class: 'primary', onclick: () => go('today') }, 'Start one'));
    if (!logged.includes(progressEx)) progressEx = logged[0];
    const points = history(s.sessions, progressEx), weighted = points.some(p => p.best > 0);
    const values = points.map(p => weighted ? p.best : p.reps);
    const hi = Math.max(...values, 1), lo = Math.min(...values) * 0.9;
    const xy = values.map((v, i) => [points.length === 1 ? 150 : 12 + i * 276 / (points.length - 1), 98 - (v - lo) / (hi - lo || 1) * 84]);
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 300 112'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${weighted ? 'Estimated one-rep max' : 'Total reps'} across ${points.length} workouts`);
    const add = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); svg.append(el); };
    add('polyline', { points: xy.map(p => p.join(',')).join(' ') });
    for (const [cx, cy] of xy) add('circle', { cx, cy, r: 3.5 });
    return h('div', { class: 'progress' },
      h('section', { class: 'routine' }, h('h3', {}, 'Sets per muscle, last 7 days'), h('p', {}, 'Completed sets. Secondary muscles count as half.'),
        h('ul', { class: 'bars' }, Object.entries(volume).sort((a, b) => b[1] - a[1]).map(([m, v]) => h('li', {}, h('span', {}, muscles[m]), h('i', { style: `--v:${v / max}` }), h('b', {}, String(v))))),
        Object.keys(volume).length ? null : h('p', {}, 'No sets in the last week.')),
      h('section', { class: 'routine' }, h('h3', {}, 'Progressive overload'),
        h('label', {}, h('span', { class: 'sr-only' }, 'Exercise'), h('select', { onchange: e => { progressEx = e.target.value; render(); } }, logged.map(id => h('option', { value: id, selected: id === progressEx }, moves[id].name)))),
        h('p', {}, weighted ? `Estimated one-rep max (${s.unit}), from your best set` : 'Total reps per workout'), svg,
        h('table', {}, h('thead', {}, h('tr', {}, ['Date', 'Reps', weighted ? `Volume (${s.unit})` : 'Sets', weighted ? 'Est. 1RM' : ''].map(t => h('th', {}, t)))),
          h('tbody', {}, points.slice(-6).reverse().map(p => h('tr', {}, h('td', {}, when(p.date)), h('td', {}, String(p.reps)), h('td', {}, String(weighted ? Math.round(p.volume) : p.sets.length)), h('td', {}, weighted ? p.best.toFixed(1) : ''))))))) ;
  }

  function data() {
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async e => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      try {
        if (f.size > 4e6) throw new Error('That file is too large to be a Kineframe export.');
        const next = parseImport(await f.text()), before = JSON.stringify(store.state);
        set(st => Object.assign(st, next));
        toast('Import complete', { label: 'Undo', run: () => set(st => Object.assign(st, sanitize(JSON.parse(before)))) });
      } catch (err) { toast(err instanceof SyntaxError ? 'That file is not valid JSON.' : err.message); }
    } });
    return h('div', { class: 'data' },
      h('button', { class: 'pill', onclick: () => {
        const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(store.state, null, 2)], { type: 'application/json' })), download: `kineframe-${new Date().toISOString().slice(0, 10)}.json` });
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } }, 'Export data'),
      h('button', { class: 'pill', onclick: () => file.click() }, 'Import data'), file,
      h('label', {}, h('span', {}, 'Weight unit'), h('select', { onchange: e => set(st => { st.unit = e.target.value; }) }, ['kg', 'lb'].map(u => h('option', { value: u, selected: store.state.unit === u }, u)))));
  }

  function render() {
    const view = { today, routines, history: past, progress }[tab];
    body.replaceChildren(view(), data());
  }
  return { show: render };
}
