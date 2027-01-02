import { moves, regions, muscles, equipmentTypes, search, regionOf } from './data.js';
import { h, $, segmented, transition, poster, reduced } from './ui.js';

export function createExplore(app) {
  let region = 'chest', viewer, loading = false;
  const filters = { query: '', region: 'all', equipment: 'all', favorites: false };

  const nav = segmented('Muscle region', Object.entries(regions).map(([id, r]) => [id, r.name]), region, id => select(id), 'regions');
  const side = segmented('Body view', [['front', 'Front'], ['back', 'Back']], 'front', id => viewer?.preset(id), 'map-side');
  const fallback = h('img', { class: 'map-poster', src: 'assets/posters/map.webp', alt: 'Front view of the body model with the chest highlighted', width: 480, height: 620 });
  const stage = h('div', { class: 'map-stage' }, fallback);
  const detail = h('div', { class: 'detail', 'aria-live': 'polite' });
  $('#atlas').append(h('div', { class: 'region-col' }, h('p', { class: 'kicker' }, 'Regions'), nav.el),
    h('div', { class: 'map' }, side.el, stage, h('p', { class: 'caption' }, 'Tap a muscle, or drag to turn the body')), detail);

  function select(id, { turn = true } = {}) {
    region = id; nav.set(id);
    if (turn) { side.set(regions[id].view); viewer?.preset(regions[id].view); }
    viewer?.paint(regions[id].muscles, []);
    transition(renderDetail);
  }
  function renderDetail() {
    const r = regions[region], list = search({ region }).filter(m => m.primary.some(k => regionOf(k) === region));
    detail.replaceChildren(h('p', { class: 'kicker' }, 'Selected region'), h('h2', {}, r.name), h('p', { class: 'lede' }, r.description),
      h('ul', { class: 'chips' }, r.muscles.map(m => h('li', {}, muscles[m]))),
      h('div', { class: 'rows' }, list.slice(0, 4).map(m => h('a', { class: 'row', href: `#studio/${m.id}` },
        h('img', { src: poster(m.id, true), alt: '', width: 72, height: 54, loading: 'lazy' }),
        h('span', {}, h('b', {}, m.name), h('small', {}, equipmentTypes[m.equipment]))))),
      h('button', { class: 'quiet', onclick: () => { filters.region = region; regionSelect.value = region; renderLibrary(); $('#library').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }); } }, `All ${list.length} ${r.name.toLowerCase()} exercises`));
  }

  // Library
  const input = h('input', { type: 'search', id: 'search', placeholder: 'Try “cable back” or “glutes”', autocomplete: 'off', spellcheck: 'false',
    oninput: e => { filters.query = e.target.value; renderLibrary(); } });
  const equipment = segmented('Equipment', [['all', 'All'], ...Object.entries(equipmentTypes)], 'all', id => { filters.equipment = id; transition(renderLibrary); }, 'scroll');
  const regionSelect = h('select', { id: 'regionFilter', onchange: e => { filters.region = e.target.value; transition(renderLibrary); } },
    h('option', { value: 'all' }, 'All muscles'), Object.entries(regions).map(([id, r]) => h('option', { value: id }, r.name)));
  const favOnly = h('button', { class: 'pill', 'aria-pressed': 'false', onclick: () => { filters.favorites = !filters.favorites; favOnly.setAttribute('aria-pressed', filters.favorites); transition(renderLibrary); } }, '★ Favorites');
  const grid = h('ul', { class: 'grid' }), count = h('p', { class: 'count', role: 'status' }), recent = h('div', { class: 'recent' });
  $('#library').append(h('div', { class: 'section-head' }, h('div', {}, h('p', { class: 'kicker' }, 'Exercise library'), h('h2', {}, 'Find a movement'))),
    h('div', { class: 'filters' }, h('label', { class: 'search', for: 'search' }, h('span', { class: 'sr-only' }, 'Search by name, muscle or equipment'), input),
      h('label', { for: 'regionFilter' }, h('span', { class: 'sr-only' }, 'Muscle region'), regionSelect), favOnly, equipment.el),
    recent, count, grid);

  // Opened straight from a link, the first cards are the page, so their pictures go ahead of the rest.
  const deep = location.hash === '#library';
  function card(m, i) {
    const first = deep && i < 2;
    const fav = app.store.state.favorites.includes(m.id);
    return h('li', { class: 'card', style: `view-transition-name: card-${m.id}` },
      h('a', { href: `#studio/${m.id}` },
        h('span', { class: 'thumb' }, h('img', { src: poster(m.id), alt: '', width: 640, height: 480, loading: first ? 'eager' : 'lazy', fetchpriority: first && 'high' }),
          h('img', { class: 'end', src: poster(m.id, true), alt: '', width: 640, height: 480, loading: 'lazy' })),
        h('b', {}, m.name), h('small', {}, `${equipmentTypes[m.equipment]} · ${m.primary.map(k => muscles[k]).join(', ')}`)),
      h('button', { class: 'fav', 'aria-pressed': String(fav), 'aria-label': `Favorite ${m.name}`, title: fav ? 'Remove favorite' : 'Add favorite', onclick: () => app.toggleFavorite(m.id) }, '★'));
  }
  function renderLibrary() {
    const list = search({ ...filters, favorites: filters.favorites ? app.store.state.favorites : null });
    count.textContent = `${list.length} ${list.length === 1 ? 'exercise' : 'exercises'}`;
    grid.replaceChildren(...list.map(card));
    if (!list.length) grid.append(h('li', { class: 'empty' }, h('b', {}, 'Nothing matches those filters.'),
      h('p', {}, filters.favorites && !app.store.state.favorites.length ? 'Star an exercise to keep it here.' : 'Try another word or clear the filters.'),
      h('button', { class: 'pill', onclick: clear }, 'Clear filters')));
    const ids = app.store.state.recent;
    recent.replaceChildren(...(ids.length ? [h('span', {}, 'Recently viewed'), ...ids.slice(0, 5).map(id => h('a', { href: `#studio/${id}` }, moves[id].name))] : []));
  }
  function clear() {
    Object.assign(filters, { query: '', region: 'all', equipment: 'all', favorites: false });
    input.value = ''; regionSelect.value = 'all'; equipment.set('all'); favOnly.setAttribute('aria-pressed', 'false');
    transition(renderLibrary);
  }

  async function loadMap() {
    if (viewer || loading) return;
    loading = true;
    // The still picture goes up first; the 3D library and body come after it, so they don't compete for the connection.
    await fallback.decode().catch(() => {});
    try {
      const { Viewer, loadBody } = await app.viewerModule();
      viewer = new Viewer(stage, await loadBody(), { map: true, label: 'Body map. Use the region buttons to choose a muscle group',
        onPick: m => select(regionOf(m), { turn: false }), onLost: () => drop() });
      viewer.groupOf = m => regions[regionOf(m)].muscles;
      viewer.setMap(); viewer.paint(regions[region].muscles, []);
      stage.classList.add('ready');
    } catch (e) { drop(e); }
    loading = false;
  }
  function drop() {   // keep the still image; the region buttons keep working
    viewer?.dispose(); viewer = null; stage.classList.remove('ready'); side.el.hidden = true;
    $('#atlas .caption').textContent = '3D is unavailable here. Choose a region from the list.';
  }

  select(region, { turn: false });
  renderLibrary();
  app.store.subscribe(renderLibrary);
  // The 3D map is fetched once it is on screen or close to it, so a link straight to the library doesn't pay for it first.
  const near = new IntersectionObserver(seen => { if (seen.some(e => e.isIntersecting)) loadMap(); }, { rootMargin: '-96px 0px 200px' });   // 96px: what the header covers
  return { show() { near.unobserve(stage); near.observe(stage); renderLibrary(); } };
}
