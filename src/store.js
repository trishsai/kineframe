// Local persistence and training maths. Pure functions plus a tiny storage wrapper.
import { moves } from './data.js';

export const KEY = 'kineframe.v1';
export const empty = () => ({ version: 1, favorites: [], recent: [], routines: [], sessions: [], active: null, unit: 'kg' });

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
const text = (v, d) => typeof v === 'string' && v.trim() ? v.slice(0, 80) : d;
const ids = v => Array.isArray(v) ? [...new Set(v.filter(id => Object.hasOwn(moves, id)))] : [];
let seq = 0;
export const uid = () => `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const cleanItem = i => {
  if (!isObj(i) || !Object.hasOwn(moves, i.ex)) return null;
  const lo = Math.round(num(i.lo, 1, 600, 8));
  return { ex: i.ex, sets: Math.round(num(i.sets, 1, 20, 3)), lo, hi: Math.round(num(i.hi, lo, 600, Math.max(lo, 12))), weight: num(i.weight, 0, 2000, 0), rest: Math.round(num(i.rest, 0, 900, 90)) };
};
const cleanRoutine = r => isObj(r) && Array.isArray(r.days) ? {
  id: text(r.id, uid()), name: text(r.name, 'My routine'),
  days: r.days.filter(isObj).map((d, n) => ({ name: text(d.name, `Day ${n + 1}`), items: (Array.isArray(d.items) ? d.items : []).map(cleanItem).filter(Boolean) })),
} : null;
const cleanSet = s => isObj(s) && Object.hasOwn(moves, s.ex) ? { ex: s.ex, weight: num(s.weight, 0, 2000, 0), reps: Math.round(num(s.reps, 0, 600, 0)), lo: num(s.lo, 1, 600, 8), hi: num(s.hi, 1, 600, 12), rest: num(s.rest, 0, 900, 90), done: !!s.done } : null;
const cleanSession = s => isObj(s) && Array.isArray(s.sets) && Number.isFinite(Date.parse(s.date)) ? { id: text(s.id, uid()), name: text(s.name, 'Workout'), date: new Date(s.date).toISOString(), sets: s.sets.map(cleanSet).filter(Boolean) } : null;

/** Accepts anything and returns a valid state; unknown fields and exercises are dropped. */
export function sanitize(data) {
  const base = empty();
  if (!isObj(data)) return base;
  const list = (v, f) => (Array.isArray(v) ? v : []).map(f).filter(Boolean);
  return { ...base, favorites: ids(data.favorites), recent: ids(data.recent).slice(0, 8), unit: data.unit === 'lb' ? 'lb' : 'kg',
    routines: list(data.routines, cleanRoutine), sessions: list(data.sessions, cleanSession), active: data.active ? cleanSession(data.active) : null };
}
export function parseImport(json) {
  const data = JSON.parse(json);
  if (!isObj(data) || data.version !== 1 || !Array.isArray(data.routines) || !Array.isArray(data.sessions)) throw new Error('This is not a Kineframe export.');
  return sanitize(data);
}

export function createStore(storage) {
  let state;
  try { state = sanitize(JSON.parse(storage?.getItem(KEY) || 'null')); } catch { state = empty(); }
  const listeners = new Set();
  const store = {
    get state() { return state; },
    saved: true,
    update(fn) {
      fn(state);
      try { storage.setItem(KEY, JSON.stringify(state)); store.saved = true; } catch { store.saved = false; }
      listeners.forEach(l => l(state));
    },
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
  };
  return store;
}

export const startSession = (routine, day) => ({ id: uid(), name: `${routine.name} · ${day.name}`, date: new Date().toISOString(),
  sets: day.items.flatMap(i => Array.from({ length: i.sets }, () => ({ ex: i.ex, weight: i.weight, reps: i.lo, lo: i.lo, hi: i.hi, rest: i.rest, done: false }))) });

/** Completed hard sets per muscle over the last 7 days. Secondary muscles count half. */
export function weeklyVolume(sessions, now = Date.now()) {
  const total = {};
  for (const s of sessions) {
    const age = now - Date.parse(s.date);
    if (age < 0 || age > 7 * 864e5) continue;
    for (const set of s.sets) {
      if (!set.done || !set.reps) continue;
      for (const m of moves[set.ex].primary) total[m] = (total[m] || 0) + 1;
      for (const m of moves[set.ex].secondary) total[m] = (total[m] || 0) + 0.5;
    }
  }
  return total;
}
export const estimate1RM = (weight, reps) => weight > 0 && reps > 0 ? weight * (1 + Math.min(reps, 12) / 30) : 0;

/** One point per session for an exercise, oldest first. */
export function history(sessions, ex) {
  return sessions.map(s => {
    const sets = s.sets.filter(x => x.ex === ex && x.done && x.reps > 0);
    if (!sets.length) return null;
    return { date: s.date, sets, best: Math.max(...sets.map(x => estimate1RM(x.weight, x.reps))), reps: sets.reduce((n, x) => n + x.reps, 0), volume: sets.reduce((n, x) => n + x.reps * x.weight, 0) };
  }).filter(Boolean).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

/** Double progression: fill the rep range, then add load. */
export function suggestion(sessions, item, unit = 'kg') {
  const last = history(sessions, item.ex).at(-1);
  if (!last) return null;
  const weight = Math.max(...last.sets.map(s => s.weight));
  const top = last.sets.length >= item.sets && last.sets.every(s => s.reps >= item.hi);
  if (top && weight > 0) return { weight: weight + (unit === 'lb' ? 5 : 2.5), reps: item.lo, note: 'You filled the rep range. Add a little load.' };
  const low = Math.min(...last.sets.map(s => s.reps));
  return { weight, reps: Math.min(item.hi, low + 1), note: top ? 'Range filled. Add reps or a harder variation.' : 'Same load, one more rep.' };
}
