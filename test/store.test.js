import test from 'node:test';
import assert from 'node:assert/strict';
import { KEY, createStore, sanitize, parseImport, cleanItem, startSession, weeklyVolume, estimate1RM, history, suggestion } from '../src/store.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const session = (date, sets) => ({ id: date, name: 'w', date, sets });
const set = (ex, weight, reps, done = true) => ({ ex, weight, reps, done });

test('state survives a reload', () => {
  const storage = memory();
  createStore(storage).update(s => s.favorites.push('curl'));
  assert.deepEqual(createStore(storage).state.favorites, ['curl']);
});

test('corrupt or blocked storage does not break the app', () => {
  const storage = memory(); storage.setItem(KEY, '{nope');
  assert.deepEqual(createStore(storage).state.routines, []);
  const blocked = createStore({ getItem: () => null, setItem: () => { throw new Error('quota'); } });
  blocked.update(s => s.favorites.push('curl'));
  assert.equal(blocked.saved, false);
  assert.deepEqual(blocked.state.favorites, ['curl']);
});

test('imports are validated and cleaned', () => {
  assert.throws(() => parseImport('{"hello":1}'), /not a Kineframe export/);
  assert.throws(() => parseImport('nope'), SyntaxError);
  const clean = sanitize({ favorites: ['curl', 'curl', '__proto__', 'nothing'], unit: 'stone',
    routines: [{ name: 'x'.repeat(500), days: [{ items: [{ ex: 'curl', sets: 999, lo: -3 }, { ex: 'toString' }] }] }], sessions: [{ date: 'never', sets: [] }] });
  assert.deepEqual(clean.favorites, ['curl']);
  assert.equal(clean.unit, 'kg');
  assert.equal(clean.routines[0].name.length, 80);
  assert.equal(clean.routines[0].days[0].items.length, 1);
  assert.equal(clean.routines[0].days[0].items[0].sets, 20);
  assert.equal(clean.sessions.length, 0);
  assert.equal(cleanItem({ ex: 'constructor' }), null);
});

test('a session expands each item into its sets', () => {
  const s = startSession({ name: 'R' }, { name: 'D', items: [cleanItem({ ex: 'curl', sets: 3, lo: 8, hi: 10, weight: 12 })] });
  assert.equal(s.sets.length, 3);
  assert.deepEqual([s.sets[0].reps, s.sets[0].weight, s.sets[0].done], [8, 12, false]);
});

test('weekly volume counts recent completed sets, secondary muscles as half', () => {
  const now = Date.parse('2026-06-15T12:00:00Z');
  const v = weeklyVolume([session('2026-06-14T10:00:00Z', [set('curl', 10, 10), set('curl', 10, 10, false)]), session('2026-05-01T10:00:00Z', [set('curl', 10, 10)])], now);
  assert.equal(v.biceps, 1);
  assert.equal(v.forearms, 0.5);
});

test('progression fills the rep range before adding load', () => {
  const item = { ex: 'curl', sets: 2, lo: 8, hi: 12 };
  assert.equal(suggestion([], item), null);
  const short = [session('2026-06-01T00:00:00Z', [set('curl', 10, 12), set('curl', 10, 9)])];
  assert.deepEqual([suggestion(short, item).weight, suggestion(short, item).reps], [10, 10]);
  const full = [session('2026-06-01T00:00:00Z', [set('curl', 10, 12), set('curl', 10, 12)])];
  assert.deepEqual([suggestion(full, item).weight, suggestion(full, item).reps], [12.5, 8]);
  assert.equal(suggestion(full, item, 'lb').weight, 15);
  assert.equal(history(full, 'curl')[0].volume, 240);
  assert.ok(Math.abs(estimate1RM(100, 3) - 110) < 1e-9);
  assert.equal(estimate1RM(0, 5), 0);
});
