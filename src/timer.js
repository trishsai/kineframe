// Rest timer. Counts against a wall-clock deadline so background tabs stay accurate.
import { h } from './ui.js';

export function createTimer() {
  const time = h('b', {}, '0:00'), label = h('span', {}, 'Rest');
  const live = h('span', { class: 'sr-only', role: 'status' });
  let end = 0, id = 0;
  const el = h('div', { class: 'timer', hidden: true }, label, time,
    h('button', { onclick: () => { end = Math.max(Date.now(), end) + 15000; label.textContent = 'Rest'; if (!id) id = setInterval(tick, 250); tick(); } }, '+15 s'),
    h('button', { onclick: () => stop() }, 'Close'), live);
  function tick() {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    time.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (!left) { clearInterval(id); id = 0; label.textContent = 'Go'; live.textContent = 'Rest is over'; navigator.vibrate?.(120); }
  }
  function stop() { clearInterval(id); id = 0; el.hidden = true; }
  return { el, stop, start(seconds) { end = Date.now() + seconds * 1000; el.hidden = false; label.textContent = 'Rest'; live.textContent = `Resting for ${seconds} seconds`; clearInterval(id); id = setInterval(tick, 250); tick(); } };
}
