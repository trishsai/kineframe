// Small DOM helpers. Text is always set as text, never parsed as HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  if (tag === 'button' && !el.hasAttribute('type')) el.type = 'button';
  el.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return el;
}
export const $ = (s, root = document) => root.querySelector(s);
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cross-fade a DOM update where the browser supports it. A newer call simply takes over. */
export function transition(update) {
  if (!document.startViewTransition || reduced() || document.hidden) return update();
  const t = document.startViewTransition(update);
  for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => {});
}

/** Radio-style control with one indicator that slides between options. */
export function segmented(label, options, value, onChange, cls = '') {
  const root = h('div', { class: `seg ${cls}`, role: 'group', 'aria-label': label }, h('span', { class: 'seg-ind', 'aria-hidden': 'true' }));
  const buttons = options.map(([id, text]) => h('button', { 'data-id': id, onclick: () => { api.set(id); onChange(id); } }, text));
  root.append(...buttons);
  const api = { el: root, value,
    set(id) { api.value = id; buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); slide(); } };
  function slide() {
    const b = buttons.find(b => b.dataset.id === api.value), ind = root.firstChild;
    ind.style.opacity = b ? 1 : 0;
    if (b && b.offsetWidth) Object.assign(ind.style, { width: `${b.offsetWidth}px`, height: `${b.offsetHeight}px`, transform: `translate(${b.offsetLeft}px, ${b.offsetTop}px)` });
  }
  new ResizeObserver(slide).observe(root);
  api.set(value);
  return api;
}

let toastTimer;
export function toast(message, action) {
  const box = $('#toast');
  clearTimeout(toastTimer);
  box.replaceChildren(h('span', {}, message), ...(action ? [h('button', { onclick: () => { box.classList.remove('open'); action.run(); } }, action.label)] : []));
  box.classList.add('open');
  toastTimer = setTimeout(() => box.classList.remove('open'), action ? 7000 : 2600);
}

export const poster = (id, end = false) => `assets/posters/${id}-${end ? 'b' : 'a'}.webp`;
