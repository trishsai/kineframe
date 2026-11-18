import { moves, muscles, equipmentTypes } from './data.js';
import { motions, sample, duration } from './motions.js';
import { h, $, segmented, transition, poster, reduced, toast } from './ui.js';

const OVERLAYS = [['muscles', 'Muscles', true], ['equipment', 'Equipment', true], ['path', 'Path', false], ['angle', 'Joint angle', false]];

export function createStudio(app) {
  const root = $('#studio');
  let id, main, other, otherId, generation = 0, failed = false, scrubbing = false;
  const show = Object.fromEntries(OVERLAYS.map(([k, , v]) => [k, v]));

  const picker = h('select', { id: 'picker', onchange: e => { location.hash = `#studio/${e.target.value}`; } },
    Object.entries(equipmentTypes).map(([key, label]) => h('optgroup', { label }, Object.values(moves).filter(m => m.equipment === key).map(m => h('option', { value: m.id }, m.name)))));
  const step = d => { const list = [...picker.options].map(o => o.value); location.hash = `#studio/${list[(list.indexOf(id) + d + list.length) % list.length]}`; };

  // Stage
  const stageA = h('div', { class: 'stage' }), stageB = h('div', { class: 'stage compare-stage', hidden: true });
  const cue = h('p', { class: 'cue' }, h('b', {}), h('span', {}));
  const camera = segmented('Camera view', [['default', 'Best'], ['front', 'Front'], ['side', 'Side'], ['back', 'Back']], 'default', v => {
    for (const viewer of [main, other]) viewer && (v === 'default' ? viewer.reset() : viewer.preset(v));
  }, 'glass');
  const zoom = h('div', { class: 'zoom' }, h('button', { 'aria-label': 'Zoom in', title: 'Zoom in (+)', onclick: () => main?.zoomBy(1.15) }, '+'),
    h('button', { 'aria-label': 'Zoom out', title: 'Zoom out (−)', onclick: () => main?.zoomBy(0.87) }, '−'),
    h('button', { 'aria-label': 'Reset camera', title: 'Reset camera (0)', onclick: () => { camera.set('default'); main?.reset(); other?.reset(); } }, '⟲'));
  const full = h('button', { class: 'full', title: 'Fullscreen', 'aria-label': 'Toggle fullscreen', onclick: () => document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen?.() }, '⛶');
  if (!document.fullscreenEnabled) full.hidden = true;

  // Transport
  const playButton = h('button', { class: 'play', onclick: () => main?.playing ? main.pause() : main?.play() }, 'Play');
  const scrub = h('input', { type: 'range', id: 'scrub', min: 0, max: 1000, value: 0, 'aria-label': 'Position in the repetition',
    oninput: e => { const t = e.target.value / 1000 * duration(motions[id]); main ? (main.pause(), main.seek(t)) : manual(t); },
    onpointerdown: () => { scrubbing = true; }, onpointerup: () => { scrubbing = false; } });
  const bands = h('div', { class: 'bands', 'aria-hidden': 'true' });
  const speed = segmented('Playback speed', [['0.5', '0.5×'], ['1', '1×'], ['1.5', '1.5×']], '1', v => { if (main) main.speed = +v; });
  const pose = end => { const m = motions[id]; const i = m.phases.findIndex(p => p.kind === 'hold' && p.from === (end ? 1 : 0));
    const t = m.phases.slice(0, Math.max(i, 0)).reduce((n, p) => n + p.time, 0) + 0.01; const at = m.static && end ? duration(m) : t;
    main ? (main.pause(), main.seek(at)) : manual(at); };
  const startBtn = h('button', { class: 'pill', onclick: () => pose(false) }, 'Start pose');
  const endBtn = h('button', { class: 'pill', onclick: () => pose(true) }, 'End pose');
  const toggles = h('div', { class: 'toggles', role: 'group', 'aria-label': 'Overlays' }, OVERLAYS.map(([key, label]) =>
    h('button', { class: 'pill', 'aria-pressed': String(show[key]), onclick: e => {
      show[key] = !show[key]; e.currentTarget.setAttribute('aria-pressed', show[key]);
      main?.toggle(key, show[key]); other?.toggle(key, show[key]);
    } }, label)));

  const compare = h('select', { id: 'compare', onchange: e => setCompare(e.target.value) });

  const box = h('div', { class: 'viewer-box' },
    h('div', { class: 'stages' }, stageA, stageB),
    h('div', { class: 'stage-top' }, camera.el, full), zoom, cue);
  const transport = h('div', { class: 'transport' },
    h('div', { class: 'timeline' }, bands, scrub),
    h('div', { class: 'buttons' }, playButton, h('button', { class: 'pill', onclick: () => { if (main) { main.seek(0); main.play(); } else manual(0); } }, 'Restart'), startBtn, endBtn, speed.el),
    toggles,
    h('label', { class: 'compare-pick', for: 'compare' }, h('span', {}, 'Compare side by side'), compare));
  const info = h('aside', { class: 'info' });

  root.append(h('div', { class: 'studio-head' },
    h('a', { href: '#explore', class: 'back' }, '← Atlas'),
    h('div', { class: 'switcher' }, h('button', { 'aria-label': 'Previous exercise', onclick: () => step(-1) }, '‹'),
      h('label', { for: 'picker' }, h('span', { class: 'sr-only' }, 'Exercise'), picker),
      h('button', { 'aria-label': 'Next exercise', onclick: () => step(1) }, '›'))),
    h('div', { class: 'studio-grid' }, h('div', { class: 'viewer-col' }, box, transport), info));

  root.addEventListener('keydown', e => {
    if (e.code === 'Space' && !/^(BUTTON|SELECT|INPUT|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); playButton.click(); }
  });
  document.addEventListener('fullscreenchange', () => full.setAttribute('aria-pressed', String(!!document.fullscreenElement)));

  function renderInfo() {
    const m = moves[id], state = app.store.state, fav = state.favorites.includes(id);
    const list = (title, items, ordered, open) => h('details', { open }, h('summary', {}, title), h(ordered ? 'ol' : 'ul', {}, items.map(t => h('li', {}, t))));
    info.replaceChildren(
      h('p', { class: 'kicker' }, `${equipmentTypes[m.equipment]} movement`), h('h1', {}, m.name),
      h('div', { class: 'actions' },
        h('button', { class: 'pill', 'aria-pressed': String(fav), onclick: () => app.toggleFavorite(id) }, fav ? '★ Favorited' : '☆ Favorite'),
        h('button', { class: 'primary', onclick: () => app.addToWorkout(id) }, 'Add to workout')),
      h('dl', {},
        h('dt', {}, 'Primary'), h('dd', {}, h('ul', { class: 'chips strong' }, m.primary.map(k => h('li', {}, muscles[k])))),
        m.secondary.length ? [h('dt', {}, 'Secondary'), h('dd', {}, h('ul', { class: 'chips' }, m.secondary.map(k => h('li', {}, muscles[k]))))] : null,
        m.attachment ? [h('dt', {}, 'Equipment'), h('dd', {}, m.attachment)] : null,
        m.pulley ? [h('dt', {}, 'Pulley height'), h('dd', {}, m.pulley)] : null),
      h('p', { class: 'care' }, h('strong', {}, 'New to this one? '), 'Start with light weight or none, move slowly, and stop if anything hurts. Have a trainer watch your form before you add load.'),
      list('Setup', m.setup, false, true), list('Execution', m.steps, true, true), list('Common mistakes', m.mistakes, false, false),
      h('details', {}, h('summary', {}, 'Alternatives'), h('ul', { class: 'alts' }, m.alternatives.map(a => h('li', {},
        h('a', { href: `#studio/${a}` }, moves[a].name), h('button', { class: 'quiet', 'aria-label': `Compare with ${moves[a].name}`, onclick: () => { compare.value = a; setCompare(a); box.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' }); } }, 'Compare'))))),
      h('details', {}, h('summary', {}, 'Sources and confidence'),
        m.refs.length ? h('ul', {}, m.refs.map(([label, url]) => h('li', {}, h('a', { href: url, target: '_blank', rel: 'noopener' }, label)))) : null,
        m.note ? h('p', {}, m.note) : null,
        h('p', {}, m.refs.length ? 'The movement was drawn by hand and checked against the pages above. No qualified coach has reviewed it, and it is not a form assessment.' : 'The movement was drawn by hand from general convention. No qualified coach has reviewed it, and it is not a form assessment.')));
  }

  function frame({ time, total, s, phase, index }) {
    if (!scrubbing) scrub.value = Math.round(time / total * 1000);
    scrub.setAttribute('aria-valuetext', `${phase.name}, ${Math.round(s * 100)} percent`);
    const name = `${phase.name}${phase.kind === 'hold' ? '' : ` · ${phase.kind}`}`;
    if (cue.firstChild.textContent !== name) { cue.firstChild.textContent = name; cue.lastChild.textContent = moves[id].cues[phase.kind] || moves[id].cues.hold; }
    [...bands.children].forEach((b, i) => b.classList.toggle('on', i === index));
    playButton.textContent = main?.playing ? 'Pause' : 'Play';
    if (other && otherId) other.seek(time / total * duration(motions[otherId]));
    if (failed) stageA.dataset.end = s > 0.5 ? '1' : '';
  }
  function manual(time) {   // drives the cues and still images when 3D is unavailable
    const m = motions[id], now = sample(m, Math.min(time, duration(m) - 1e-4));
    frame({ time, total: duration(m), ...now });
  }

  function stills(stage, key) {
    return [h('img', { class: 'still a', src: poster(key), alt: `${moves[key].name}, start position`, width: 640, height: 480 }),
      h('img', { class: 'still b', src: poster(key, true), alt: `${moves[key].name}, end position`, width: 640, height: 480 })];
  }
  function fallback(reason) {
    failed = true; main?.dispose(); main = null; other?.dispose(); other = null;
    box.classList.add('no3d'); stageB.hidden = true; box.classList.remove('comparing');
    stageA.classList.remove('ready', 'loading');
    stageA.replaceChildren(...stills(stageA, id), h('div', { class: 'fail' }, h('span', {}, reason), h('button', { class: 'pill', onclick: () => { failed = false; box.classList.remove('no3d'); open(id, true); } }, 'Retry 3D')));
    manual(0);
  }

  async function ensureViewer(stage, onFrame) {
    const { Viewer, loadBody } = await app.viewerModule();
    const body = await loadBody();
    return new Viewer(stage, body, { onFrame, onLost: () => fallback('The 3D context was lost.') });
  }

  async function open(next, retry = false) {
    if (next === id && !retry) return;
    const run = ++generation;
    id = next;
    const m = moves[id];
    picker.value = id;
    compare.replaceChildren(h('option', { value: '' }, 'Off'), ...[...new Set([...m.alternatives, ...Object.keys(moves).filter(k => k !== id && moves[k].primary[0] === m.primary[0])])].map(k => h('option', { value: k }, moves[k].name)));
    setCompare('');
    bands.replaceChildren(...motions[id].phases.map(p => h('span', { class: p.kind, style: `flex:${p.time}`, title: p.name }, h('i', {}, p.name))));
    startBtn.hidden = endBtn.hidden = !!motions[id].static;
    camera.set('default');
    transition(renderInfo);
    app.seen(id);
    if (failed) return fallback('3D is unavailable on this device.');
    if (!main) {
      stageA.classList.add('loading');
      stageA.replaceChildren(h('img', { class: 'still a', src: poster(id), alt: `${m.name}, start position`, width: 640, height: 480 }), h('span', { class: 'spinner', role: 'status' }, 'Loading 3D model'));
      try {
        const viewer = await ensureViewer(stageA, frame);
        if (main) viewer.dispose(); else main = viewer;
      } catch (e) {
        console.warn(e);
        if (run === generation) fallback('3D could not start, so here are the start and end positions.');
        return;
      }
    }
    if (run !== generation) return;
    main.speed = +speed.value;
    Object.assign(main.show, show);
    main.setExercise(id, m);
    stageA.querySelectorAll('.still, .spinner').forEach(e => e.remove());
    stageA.classList.remove('loading'); stageA.classList.add('ready');
    reduced() ? main.pause() : main.play();
  }

  async function setCompare(key) {
    otherId = key || null; compare.value = key;
    stageB.hidden = !key; box.classList.toggle('comparing', !!key);
    stageA.dataset.name = key ? moves[id].name : ''; stageB.dataset.name = key ? moves[key].name : '';
    if (!key) { other?.dispose(); other = null; return; }
    if (failed) { stageB.hidden = true; otherId = null; return toast('Comparison needs 3D.'); }
    try {
      const viewer = other || await ensureViewer(stageB);
      if (otherId !== key) { if (viewer !== other) viewer.dispose(); return; }
      if (other && other !== viewer) viewer.dispose(); else other = viewer;
      Object.assign(other.show, show);
      other.setExercise(key, moves[key]);
      if (main) other.seek(main.time / duration(motions[id]) * duration(motions[key]));
    } catch { setCompare(''); toast('The second view could not start.'); }
  }

  app.store.subscribe(() => { if (id && !root.hidden) renderInfo(); });
  return {
    show(next) { open(moves[next] ? next : id || app.store.state.recent[0] || 'squat'); if (main && !reduced() && main.wasPlaying) main.play(); },
    hide() { if (main) { main.wasPlaying = main.playing; main.pause(); } },
  };
}
