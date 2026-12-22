import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { regions, moves, muscles, equipmentTypes, search, regionOf } from '../src/data.js';
import { creators, examples } from '../src/creators.js';

test('catalog entries are complete', () => {
  for (const [id, m] of Object.entries(moves)) {
    assert.ok(equipmentTypes[m.equipment], `${id}: equipment`);
    assert.ok(m.primary.length, `${id}: primary muscle`);
    for (const k of [...m.primary, ...m.secondary]) assert.ok(muscles[k], `${id}: muscle ${k}`);
    for (const key of ['setup', 'steps', 'mistakes', 'alternatives']) assert.ok(m[key].length, `${id}: ${key}`);
    for (const a of m.alternatives) assert.ok(moves[a] && a !== id, `${id}: alternative ${a}`);
    for (const kind of ['hold']) assert.ok(m.cues[kind], `${id}: cue`);
    assert.ok(m.refs.length || m.note, `${id}: needs a source or a note saying there is none`);
    for (const [, url] of m.refs) assert.match(url, /^https:\/\//);
    if (m.equipment === 'cable') assert.ok(m.attachment && m.pulley, `${id}: attachment and pulley height`);
    for (const end of ['a', 'b']) assert.ok(existsSync(new URL(`../assets/posters/${id}-${end}.webp`, import.meta.url)), `${id}: still image ${end}`);
  }
});

test('every muscle belongs to one region and every region has exercises', () => {
  for (const k of Object.keys(muscles)) assert.ok(regions[regionOf(k)], k);
  for (const [id, r] of Object.entries(regions)) {
    assert.ok(['front', 'back'].includes(r.view));
    assert.ok(search({ region: id }).length, id);
  }
});

test('search matches names, muscles and equipment together', () => {
  assert.ok(search({ query: 'cable lats' }).some(m => m.id === 'pulldown'));
  assert.ok(search({ query: 'GLUTES' }).some(m => m.id === 'bridge'));
  assert.ok(search({ equipment: 'machine' }).every(m => m.equipment === 'machine'));
  assert.deepEqual(search({ favorites: ['curl'] }).map(m => m.id), ['curl']);
  assert.equal(search({ query: 'zzzz' }).length, 0);
});

test('example routines and creator profiles are well formed', () => {
  for (const r of examples) for (const d of r.days) for (const i of d.items) assert.ok(moves[i.ex] && i.sets > 0 && i.lo <= i.hi, `${r.id}: ${i.ex}`);
  for (const c of creators) {
    for (const [, url, date] of [...c.videos, ...c.sources]) { assert.match(url, /^https:\/\//); assert.ok(date); }
  }
});
