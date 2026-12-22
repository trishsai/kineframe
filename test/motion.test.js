// Runs the real solver over every exercise, without a browser or WebGL.
// These check mechanical consistency, not whether technique is correct: that needs a qualified reviewer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRig, solve } from '../src/rig.js';
import { motions, sample, duration, ease } from '../src/motions.js';
import { moves } from '../src/data.js';
import { dist, lerp } from '../src/math.js';

const meta = JSON.parse(readFileSync(new URL('../assets/body/body.json', import.meta.url)));
const rig = createRig(meta.bones);
const steps = Array.from({ length: 41 }, (_, i) => i / 40);
const poses = Object.fromEntries(Object.entries(motions).map(([id, m]) => [id, steps.map(s => {
  const spec = m.pose(s), out = solve(rig, spec);
  return { s, spec, out, gear: m.gear(s, out) };
})]));
const each = fn => { for (const [id, list] of Object.entries(poses)) for (const p of list) fn(id, p, `${id} at ${p.s}`); };
const mirror = (v, side) => side === 'l' ? v : [-v[0], v[1], v[2]];

test('every exercise has a movement and every movement an exercise', () => {
  assert.deepEqual(Object.keys(motions).sort(), Object.keys(moves).sort());
});

test('limb lengths never change', () => {
  const bones = [['upperarm', 'lowerarm'], ['lowerarm', 'hand'], ['thigh', 'calf'], ['calf', 'foot']];
  const rest = Object.fromEntries(meta.bones.map(b => [b.name, b.head]));
  each((id, { out }, at) => {
    for (const s of ['l', 'r']) for (const [a, b] of bones) {
      const was = dist(rest[`${a}_${s}`], rest[`${b}_${s}`]), now = dist(out.P[`${a}_${s}`], out.P[`${b}_${s}`]);
      assert.ok(Math.abs(now - was) < 0.003, `${at}: ${a}_${s} changed by ${now - was}`);
    }
  });
});

test('targets are within reach, joints stay in range and nothing sinks through the floor', () => {
  each((id, { out }, at) => {
    assert.ok(out.shortfall < 0.025, `${at}: limb short of its target by ${out.shortfall}`);
    for (const s of ['l', 'r']) {
      assert.ok(out.elbowFlex[s] <= 160, `${at}: elbow ${out.elbowFlex[s]}`);
      assert.ok(out.kneeFlex[s] <= 160, `${at}: knee ${out.kneeFlex[s]}`);
    }
    for (const [name, p] of Object.entries(out.joints)) {
      assert.ok(p.every(Number.isFinite), `${at}: ${name} is not finite`);
      assert.ok(p[1] > -0.02, `${at}: ${name} is below the floor at ${p[1]}`);
    }
  });
});

test('hands stay on their grip targets', () => {
  each((id, { spec, out }, at) => {
    for (const s of ['l', 'r']) {
      const arm = (s === 'l' ? spec.armL : spec.armR) || spec.arms;
      if (arm.grip) assert.ok(dist(out.grip[s], mirror(arm.grip, s)) < out.shortfall + 0.012, `${at}: ${s} hand is off by ${dist(out.grip[s], mirror(arm.grip, s))}`);
    }
  });
});

test('planted feet do not slide', () => {
  const free = new Set(['legpress', 'extension', 'legcurl', 'kickback']);   // the feet are what moves
  for (const [id, list] of Object.entries(poses)) {
    if (free.has(id)) continue;
    for (const name of ['ball_l', 'ball_r']) for (const { out, s } of list)
      assert.ok(dist(out.P[name], list[0].out.P[name]) < 0.015, `${id}: ${name} slid ${dist(out.P[name], list[0].out.P[name])} at ${s}`);
  }
});

test('cables end on a pulley', () => {
  let cables = 0;
  each((id, { gear }, at) => {
    const pulleys = gear.filter(p => p.t === 'disc');
    const lines = gear.filter(p => p.m === 'cable');
    if (moves[id].equipment === 'cable') assert.ok(lines.length, `${at}: no cable`);
    for (const line of lines) { cables++; assert.ok(pulleys.some(d => dist(d.at, line.b) < 1e-6), `${at}: loose cable`); }
  });
  assert.ok(cables > 0);
});

test('dumbbells and barbells follow the hands', () => {
  each((id, { out, gear }, at) => {
    if (!['dumbbell', 'barbell'].includes(moves[id].equipment) || id === 'goblet') return;
    const centres = gear.filter(p => p.t === 'rod').map(p => lerp(p.a, p.b, 0.5));
    const hands = moves[id].equipment === 'barbell' ? [lerp(out.grip.l, out.grip.r, 0.5)] : [out.grip.l, out.grip.r];
    for (const hand of hands) assert.ok(centres.some(c => dist(c, hand) < 0.001), `${at}: weight left the hand`);
  });
});

test('playback has no jumps and loops back to its start', () => {
  for (const [id, m] of Object.entries(motions)) {
    const total = duration(m), frames = Math.ceil(total * 60);
    let before;
    for (let i = 0; i <= frames; i++) {
      const joints = solve(rig, m.pose(sample(m, i / frames * (total - 1e-6)).s)).joints;
      if (before) for (const name in joints) assert.ok(dist(joints[name], before[name]) < 0.06, `${id}: ${name} jumped ${dist(joints[name], before[name])} at frame ${i}`);
      before = joints;
    }
    if (!m.static) assert.ok(Math.abs(sample(m, 0).s - sample(m, total - 1e-6).s) < 1e-3, `${id}: does not loop`);
  }
});

test('phases are continuous and easing starts and ends at rest', () => {
  for (const [id, m] of Object.entries(motions)) {
    m.phases.forEach((p, i) => { if (i) assert.equal(p.from, m.phases[i - 1].to, `${id}: gap before ${p.name}`); assert.ok(p.time > 0); });
    if (!m.static) for (const kind of ['concentric', 'eccentric']) assert.ok(m.phases.some(p => p.kind === kind), `${id}: no ${kind} phase`);
  }
  assert.equal(ease(0), 0); assert.equal(ease(1), 1);
  assert.ok(ease(0.01) < 0.001 && ease(0.99) > 0.999);
});
