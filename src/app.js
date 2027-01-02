import { moves } from './data.js';
import { createStore, cleanItem, uid } from './store.js';
import { $, h, transition, toast, reduced } from './ui.js';
import { createExplore } from './explore.js';

let storage = null;
try { storage = window.localStorage; } catch { /* private mode */ }
const store = createStore(storage);
let module;
const app = {
  store,
  // The 3D code and body are fetched only when a view needs them.
  viewerModule: () => module ||= (new URLSearchParams(location.search).has('nogl') ? Promise.reject(new Error('3D disabled')) : import('./viewer.js')).catch(e => { module = null; throw e; }),
  toggleFavorite(id) {
    store.update(s => { s.favorites = s.favorites.includes(id) ? s.favorites.filter(f => f !== id) : [...s.favorites, id]; });
  },
  seen(id) {
    store.update(s => { s.recent = [id, ...s.recent.filter(r => r !== id)].slice(0, 8); });
  },
  addToWorkout(id) {
    store.update(s => {
      if (!s.routines.length) s.routines.push({ id: uid(), name: 'My routine', days: [{ name: 'Day 1', items: [] }] });
      const routine = s.routines.at(-1);
      routine.days.at(-1).items.push(cleanItem({ ex: id }));
    });
    const r = store.state.routines.at(-1);
    toast(`${moves[id].name} added to ${r.name}, ${r.days.at(-1).name}`, { label: 'Open', run: () => { location.hash = '#train'; } });
  },
};

const views = { explore: createExplore(app) };
const lazy = { studio: () => import('./studio.js').then(m => m.createStudio(app)), programs: () => import('./programs.js').then(m => m.createPrograms(app)), train: () => import('./train.js').then(m => m.createTrain(app)) };
const titles = { explore: 'movement atlas', studio: 'movement studio', programs: 'training library', train: 'your training' };
const nav = $('.topnav'), indicator = $('.nav-ind');
let current, first = true, turn = 0;

function slide() {
  const link = $(`[data-nav="${current}"]`, nav);
  if (link) Object.assign(indicator.style, { width: `${link.offsetWidth}px`, transform: `translateX(${link.offsetLeft}px)` });
}
async function route() {
  const [name, arg] = location.hash.slice(1).split('/');
  if (name === 'main') { $('#main').focus(); return; }
  const next = name in titles ? name : 'explore';
  const run = ++turn;
  try { views[next] ||= await lazy[next](); } catch { toast('That page could not load. Check your connection and try again.'); return; }
  if (run !== turn) return;
  const changed = next !== current;
  const update = () => {
    for (const s of document.querySelectorAll('[data-view]')) s.hidden = s.dataset.view !== next;
    if (changed) { views[current]?.hide?.(); current = next; }
    for (const a of nav.querySelectorAll('a')) a.dataset.nav === next ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    slide();
    views[next].show(arg);
    document.documentElement.dataset.routed = '';
    document.title = `Kineframe — ${next === 'studio' && moves[arg] ? moves[arg].name : titles[next]}`;
  };
  if (changed && !first) {
    transition(() => { update(); scrollTo({ top: 0, behavior: 'instant' }); $('#main').focus({ preventScroll: true }); });
  } else {
    update();
    if (name === 'library') $('#library').scrollIntoView({ behavior: first || reduced() ? 'auto' : 'smooth' });
  }
  first = false;
}
addEventListener('hashchange', route);
addEventListener('resize', slide);
document.fonts?.ready.then(slide);
route();
