import { creators, examples, ACCESSED } from './creators.js';
import { moves } from './data.js';
import { h, $, segmented, transition, toast } from './ui.js';
import { uid } from './store.js';

export function createPrograms(app) {
  const panel = h('article', { class: 'creator', 'aria-live': 'polite' });
  const tabs = segmented('Creator', creators.map(c => [c.id, c.name]), creators[0].id, id => transition(() => render(id)), 'scroll');
  const link = (label, url) => h('a', { href: url, target: '_blank', rel: 'noopener' }, label);
  function render(id) {
    const c = creators.find(c => c.id === id);
    panel.replaceChildren(
      h('header', {}, h('div', {}, h('h2', {}, c.name), h('p', {}, c.role)), h('div', { class: 'actions' }, link('Official site ↗', c.home), link('YouTube ↗', c.channel))),
      h('div', { class: 'facts-grid' }, [['Training philosophy', c.philosophy], ['Publicly discussed splits', c.splits], ['Exercise selection', c.selection], ['Progression', c.progression]]
        .map(([t, body]) => h('section', {}, h('h3', {}, t), h('p', {}, body)))),
      h('section', {}, h('h3', {}, 'Official videos'), h('ul', { class: 'videos' }, c.videos.map(([title, url, date]) => h('li', {}, link(`${title} ↗`, url), h('time', { datetime: date }, date))))),
      h('section', {}, h('h3', {}, `Sources, read ${ACCESSED}`), h('ul', {}, c.sources.map(([title, url, date]) => h('li', {}, link(title, url), ` · ${date}`)))),
      h('p', { class: 'note' }, `Summarised in Kineframe’s words from public pages. ${c.name} has not reviewed or endorsed Kineframe, and no paid program is reproduced here.`));
  }
  const save = r => {
    app.store.update(s => s.routines.push({ id: uid(), name: r.name, days: r.days.map(d => ({ name: d.name, items: d.items.map(i => ({ ...i })) })) }));
    toast(`${r.name} saved to your workouts`, { label: 'Open', run: () => { location.hash = '#train'; } });
  };
  $('#programs').append(
    h('div', { class: 'page-head' }, h('p', { class: 'kicker' }, 'Training library'), h('h1', {}, 'How people train'), h('p', {}, 'Public approaches from three educators, with links back to the originals.')),
    tabs.el, panel,
    h('div', { class: 'section-head' }, h('div', {}, h('p', { class: 'kicker' }, 'Kineframe examples'), h('h2', {}, 'Starter routines'), h('p', {}, 'Written by Kineframe from general training principles. Not any creator’s program.'))),
    h('div', { class: 'routines' }, examples.map(r => h('article', { class: 'routine' },
      h('p', { class: 'kicker' }, `Kineframe example · ${r.level}`), h('h3', {}, r.name), h('p', {}, r.blurb),
      r.days.map(d => h('details', {}, h('summary', {}, `${d.name} · ${d.items.length} exercises`), h('ul', {}, d.items.map(i => h('li', {},
        h('a', { href: `#studio/${i.ex}` }, moves[i.ex].name), h('span', {}, `${i.sets} × ${i.lo}–${i.hi}${i.ex === 'plank' ? ' s' : ''}`)))))),
      h('button', { class: 'primary', onclick: () => save(r) }, 'Save to my workouts')))));
  render(creators[0].id);
  return { show() {} };
}
