// One authored movement per exercise. `pose(s)` describes the body at progress s,
// where s = 0 is the start position and s = 1 is the far end of the repetition.
// Coordinates are metres: y up, +z is the direction the athlete faces, +x is their left.
import { lerp, add, sub, mul, norm, slerpDir, rot, eulerYXZ, RAD } from './math.js';
import * as eq from './equipment.js';
const { rod, box, disc, ball } = eq;

const ANKLE_Y = 0.0723;
const standLegs = (x = 0.14, yaw = 6, z = 0) => ({ ankle: [x, ANKLE_Y, z], pole: [0.12, 0, 1], yaw });
const hipsAt = (y, z = 0, pitch = 0, x = 0) => ({ pos: [x, y, z], pitch });
const STAND = 0.938;
const hang = { fk: { dir: [0.2, -1, 0.02], bend: [0, 0, 1], flex: 10 }, thumb: [0, 0, 1], curl: 0.35 };

// Seated at a station: thighs roughly level, feet flat.
const seated = (seatY, footZ = 0.46, x = 0.17) => ({ ankle: [x, ANKLE_Y, footZ], pole: [0.15, 1, 0.6], yaw: 8 });

// Lying face-up with the head toward -z.
const supine = (y, z = 0) => ({ pelvis: { pos: [0, y, z], pitch: -90 }, head: { pitch: 0 } });

// Straight-body support on the toes. `theta` is the body's angle above the floor.
function plankBody(theta, footZ = -0.62) {
  const toe = [0.12, 0.022, footZ];
  const pitch = 70 - theta;
  const ankle = sub(toe, rot(eulerYXZ(pitch), [0.0028, -0.064, 0.1278]));
  const d = [0, Math.sin(theta * RAD), Math.cos(theta * RAD)];
  const pelvis = [0, ankle[1] + d[1] * 0.86, ankle[2] + d[2] * 0.86];
  return { pelvis: { pos: pelvis, pitch: 90 - theta }, head: { pitch: -18 },
    legs: { toe, pole: [0, -1, 0.2], pitch, ballPitch: 0 }, along: d };
}

// Upper body pivoting about the shoulders while they stay on the floor.
function bridgePose(s) {
  const lift = lerp(1, 24, s) * RAD;
  const shoulder = [0, 0.135, -0.46];
  return [shoulder[0], shoulder[1] + Math.sin(lift) * 0.465, shoulder[2] + Math.cos(lift) * 0.465];
}

// Rep templates. `concentric`, `eccentric` and `hold` drive the phase indicator.
const liftFirst = (up = 'Lift', down = 'Lower', top = 'Squeeze') => [
  { name: 'Set', kind: 'hold', time: 0.5, from: 0, to: 0 }, { name: up, kind: 'concentric', time: 1.3, from: 0, to: 1 },
  { name: top, kind: 'hold', time: 0.5, from: 1, to: 1 }, { name: down, kind: 'eccentric', time: 2.0, from: 1, to: 0 }];
const lowerFirst = (down = 'Lower', up = 'Drive', bottom = 'Pause') => [
  { name: 'Brace', kind: 'hold', time: 0.6, from: 0, to: 0 }, { name: down, kind: 'eccentric', time: 2.0, from: 0, to: 1 },
  { name: bottom, kind: 'hold', time: 0.4, from: 1, to: 1 }, { name: up, kind: 'concentric', time: 1.4, from: 1, to: 0 }];
const statics = [{ name: 'Hold', kind: 'hold', time: 5, from: 0, to: 1 }];

const squatPose = (s, arms) => ({
  pelvis: hipsAt(lerp(STAND, 0.505, s), lerp(0, -0.23, s), lerp(2, 36, s)),
  spine: { pitch: lerp(0, -4, s) }, head: { pitch: lerp(0, -26, s) },
  legs: standLegs(0.19, 17), arms,
});

export const motions = {
  squat: {
    view: { yaw: 68, pitch: 8 }, phases: lowerFirst(), track: ['pelvis'], angle: ['thigh_l', 'calf_l', 'foot_l'],
    pose: s => squatPose(s, { fk: { dir: slerpDir([0.16, -1, 0.05], [0.04, -0.05, 1], s), bend: [0, 1, 0.3], flex: lerp(12, 6, s) }, thumb: [0, 1, 0], palm: [-1, -0.3, 0], curl: 0.15 }),
    gear: () => [],
  },
  goblet: {
    view: { yaw: 55, pitch: 8 }, phases: lowerFirst(), track: ['pelvis'], angle: ['thigh_l', 'calf_l', 'foot_l'],
    pose: s => {
      const base = squatPose(s, null);
      const chest = [0.052, lerp(1.27, 0.86, s), lerp(0.23, 0.12, s)];
      return { ...base, spine: { pitch: lerp(0, -6, s) }, pelvis: hipsAt(lerp(STAND, 0.505, s), lerp(0, -0.21, s), lerp(2, 28, s)),
        legs: standLegs(0.21, 22), arms: { grip: chest, pole: [0.35, -1, 0.1], palm: [-1, 0.25, 0], f: [-0.35, 0.55, 0.75], curl: 0.7 } };
    },
    gear: (s, o) => {
      const c = lerp(o.grip.l, o.grip.r, 0.5);
      return [rod(add(c, [0, -0.13, 0.015]), add(c, [0, 0.045, 0.015]), 0.018),
        disc(add(c, [0, 0.062, 0.015]), [0, 1, 0], 0.078, 0.055), disc(add(c, [0, -0.15, 0.015]), [0, 1, 0], 0.078, 0.055)];
    },
  },
  hinge: {
    view: { yaw: 90, pitch: 6 }, phases: lowerFirst('Hinge back', 'Drive hips', 'Stretch'), track: ['pelvis', 'head'], angle: ['spine_02', 'thigh_l', 'calf_l'],
    pose: s => ({ pelvis: hipsAt(lerp(STAND, 0.875, s), lerp(0, -0.27, s), lerp(0, 76, s)), head: { pitch: lerp(0, -28, s) },
      legs: standLegs(0.13, 6),
      arms: { fk: { dir: slerpDir([0.22, -1, 0.05], [0.14, -0.2, 1], s), bend: [0, 1, 0], flex: 6 }, thumb: [-0.3, 0, 1], curl: 0.3 } }),
    gear: () => [],
  },
  lunge: {
    view: { yaw: 82, pitch: 6 }, phases: lowerFirst('Lower', 'Drive up', 'Pause'), track: ['pelvis'], angle: ['thigh_l', 'calf_l', 'foot_l'],
    pose: s => ({ pelvis: hipsAt(lerp(0.875, 0.55, s), 0.02, lerp(4, 10, s)), head: { pitch: -5 },
      legL: { ankle: [0.12, ANKLE_Y, 0.38], pole: [0.05, 0, 1], yaw: 2 },
      legR: { toe: [0.12, 0.022, -0.36], pole: [0.02, -0.7, 1], pitch: lerp(22, 68, s), ballPitch: 0 },
      arms: hang }),
    gear: (s, o) => eq.dumbbells(o),
  },
  pushup: {
    view: { yaw: 72, pitch: 14 }, phases: lowerFirst('Lower', 'Press', 'Hover'), track: ['spine_03'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => {
      const b = plankBody(lerp(18.5, 4.5, s));
      return { ...b, arms: { grip: [0.29, 0.03, 0.58], pole: [0.75, 0.15, -1], f: [-0.08, 0, 1], thumb: [-1, 0, 0.1], curl: 0.04 } };
    },
    gear: () => [],
  },
  plank: {
    view: { yaw: 82, pitch: 9 }, phases: statics, static: true, track: [], angle: ['thigh_l', 'pelvis', 'spine_03'],
    pose: () => {
      const b = plankBody(7.2);
      return { ...b, arms: { grip: [0.17, 0.035, 0.83], pole: [0.1, -1, -0.35], f: [-0.12, 0, 1], thumb: [0, 1, 0], curl: 0.75 } };
    },
    gear: () => [],
  },
  bridge: {
    view: { yaw: 84, pitch: 9 }, phases: liftFirst('Drive hips', 'Lower', 'Squeeze'), track: ['pelvis'], angle: ['spine_02', 'thigh_l', 'calf_l'],
    pose: s => {
      const p = bridgePose(s), lift = lerp(1, 24, s);
      return { pelvis: { pos: p, pitch: -90 - lift }, head: { pitch: lerp(2, 26, s) }, spine: { pitch: lerp(0, 3, s) },
        legs: { ankle: [0.14, ANKLE_Y, 0.42], pole: [0.08, 1, 0.3], yaw: 6 },
        arms: { grip: [0.27, 0.035, 0.085], pole: [1, 0.2, -0.3], f: [0.05, 0, 1], thumb: [-1, 0, 0], curl: 0.05 } };
    },
    gear: () => [],
  },
  calf: {
    view: { yaw: 70, pitch: 6 }, phases: liftFirst('Rise', 'Lower', 'Squeeze'), track: ['pelvis', 'foot_l'], angle: ['calf_l', 'foot_l', 'ball_l'],
    pose: s => {
      const pitch = lerp(0, 34, s);
      const toe = [0.13, 0.015, 0.128];
      const ankle = sub(toe, rot(eulerYXZ(pitch), [0.0028, -0.064, 0.1278]));
      return { pelvis: hipsAt(STAND - 0.004 + ankle[1] - ANKLE_Y, ankle[2]), legs: { toe, pole: [0.05, 0, 1], pitch, ballPitch: 0 }, arms: hang };
    },
    gear: () => [],
  },
  bench: {
    view: { yaw: 40, pitch: 27 }, phases: lowerFirst('Lower', 'Press', 'Touch'), track: ['hand_l'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ ...supine(0.562, 0.03), spine: { pitch: -5 }, head: { pitch: 4 },
      legs: { ankle: [0.27, ANKLE_Y, 0.42], pole: [0.45, 1, 0.45], yaw: 14 },
      arms: { grip: [0.36, lerp(1.13, 0.78, s), lerp(-0.42, -0.31, s)], pole: [1, -0.55, 0.62], thumb: [-1, 0, 0], f: [0.06, 1, 0] } }),
    gear: (s, o) => [...eq.barbell(o), ...eq.bench(0.45, 0.16, -0.86),
      rod([-0.56, 0.02, -0.78], [-0.56, 1.04, -0.78], 0.03, 'frame'), rod([0.56, 0.02, -0.78], [0.56, 1.04, -0.78], 0.03, 'frame'),
      rod([-0.56, 1.04, -0.78], [-0.56, 1.04, -0.70], 0.022, 'frame'), rod([0.56, 1.04, -0.78], [0.56, 1.04, -0.70], 0.022, 'frame')],
  },
  dbpress: {
    view: { yaw: 62, pitch: 22 }, phases: lowerFirst('Lower', 'Press', 'Elbows touch'), track: ['hand_l', 'hand_r'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ ...supine(0.118, 0.03), head: { pitch: 4 },
      legs: { ankle: [0.18, ANKLE_Y, 0.45], pole: [0.15, 1, 0.3], yaw: 8 },
      arms: { grip: [lerp(0.2, 0.39, s), lerp(0.69, 0.33, s), lerp(-0.44, -0.33, s)], pole: [1, -0.7, 0.55], thumb: [-1, 0, 0], f: [0, 1, 0] } }),
    gear: (s, o) => eq.dumbbells(o),
  },
  lateral: {
    view: { yaw: 18, pitch: 8 }, phases: liftFirst('Raise', 'Lower', 'Level'), track: ['hand_l', 'hand_r'], angle: ['spine_03', 'upperarm_l', 'hand_l'], abduction: true,
    pose: s => {
      const e = lerp(12, 88, s) * RAD, plane = 22 * RAD;
      return { pelvis: hipsAt(STAND, 0, 3), head: { pitch: -2 }, legs: standLegs(),
        arms: { fk: { dir: [Math.cos(plane) * Math.sin(e), -Math.cos(e), Math.sin(plane) * Math.sin(e)], bend: [0, 0.35, 1], flex: 14 }, thumb: [0, 0, 1] } };
    },
    gear: (s, o) => eq.dumbbells(o),
  },
  press: {
    view: { yaw: 30, pitch: 5 }, phases: liftFirst('Press', 'Lower', 'Lockout'), track: ['hand_l', 'hand_r'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(STAND), head: { pitch: 0 }, legs: standLegs(),
      arms: { grip: [lerp(0.34, 0.17, s), lerp(1.49, 1.99, s), lerp(0.11, 0.03, s)], pole: [1, -0.35, lerp(0.45, 0.2, s)], thumb: [-1, 0, 0], f: [0, 1, 0] } }),
    gear: (s, o) => eq.dumbbells(o),
  },
  curl: {
    view: { yaw: 52, pitch: 7 }, phases: liftFirst('Curl', 'Lower'), track: ['hand_l'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(STAND), legs: standLegs(),
      arms: { fk: { dir: [0.14, -1, lerp(0, 0.06, s)], bend: [0.12, 0, 1], flex: lerp(9, 138, s) }, thumb: [1, 0, 0] } }),
    gear: (s, o) => eq.dumbbells(o),
  },
  row: {
    view: { yaw: 76, pitch: 9 }, phases: liftFirst('Row', 'Lower'), track: ['hand_l'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(0.855, -0.22, 62), head: { pitch: -30 }, legs: standLegs(0.15, 7),
      arms: { grip: [lerp(0.23, 0.26, s), lerp(0.62, 0.93, s), lerp(0.2, -0.05, s)], pole: [0.35, 0.35, -1], thumb: [0, 0, 1], protract: lerp(8, -12, s) } }),
    gear: (s, o) => eq.dumbbells(o),
  },

  // --- Cable station ---------------------------------------------------------
  fly: {
    view: { yaw: 24, pitch: 20 }, phases: liftFirst('Hug in', 'Open', 'Squeeze'), track: ['hand_l', 'hand_r'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(0.915, 0, 9), head: { pitch: -6 },
      legL: { ankle: [0.14, ANKLE_Y, 0.2], pole: [0.1, 0, 1] }, legR: { toe: [0.14, 0.022, -0.15], pole: [0.1, 0, 1], pitch: 12, ballPitch: 0 },
      arms: { fk: { dir: slerpDir([1, -0.06, -0.12], [0.02, -0.34, 1], s), bend: slerpDir([0, 0.1, 1], [-1, 0.1, 0.1], s), flex: lerp(22, 20, s) }, thumb: [0, 1, 0] } }),
    gear: (s, o) => ['l', 'r'].flatMap(k => { const p = [k === 'l' ? 1.12 : -1.12, 1.42, -0.22]; return [...eq.tower(p), ...eq.handle(o.grip[k], o.gripAxis[k], p)]; }),
  },
  cablepress: {
    view: { yaw: 66, pitch: 12 }, phases: liftFirst('Press', 'Return', 'Reach'), track: ['hand_l'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(0.915, 0, 9), head: { pitch: -6 },
      legL: { ankle: [0.14, ANKLE_Y, 0.2], pole: [0.1, 0, 1] }, legR: { toe: [0.14, 0.022, -0.15], pole: [0.1, 0, 1], pitch: 12, ballPitch: 0 },
      arms: { grip: [lerp(0.36, 0.13, s), lerp(1.28, 1.30, s), lerp(0.14, 0.66, s)], pole: [1, -0.5, -0.45], thumb: [-1, 0, 0], protract: lerp(-6, 10, s) } }),
    gear: (s, o) => ['l', 'r'].flatMap(k => { const p = [k === 'l' ? 0.72 : -0.72, 1.36, -0.72]; return [...eq.tower(p), ...eq.handle(o.grip[k], o.gripAxis[k], p)]; }),
  },
  pulldown: {
    view: { yaw: 148, pitch: 10 }, phases: liftFirst('Pull down', 'Control up', 'Squeeze'), track: ['hand_l', 'hand_r'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(0.575, 0, lerp(-5, -15, s)), spine: { pitch: lerp(0, -8, s) }, head: { pitch: lerp(-10, 4, s) },
      legs: seated(0.48, 0.45),
      arms: { grip: [lerp(0.43, 0.37, s), lerp(1.58, 1.07, s), lerp(0.05, 0.11, s)], pole: [1, -0.35, lerp(0.1, -0.25, s)], thumb: [-1, 0, 0], protract: lerp(0, -10, s), shrug: lerp(3, -9, s) } }),
    gear: (s, o) => { const p = [0, 2.2, 0.16]; return [...eq.tower([0, 2.2, 0.62]).slice(0, 5), rod([0, 2.3, 0.76], [0, 2.28, 0.16], 0.028, 'frame'),
      disc(p, [1, 0, 0], 0.055, 0.025, 'steel'), ...eq.cableBar(o, p, 0.14), ...eq.seat(0.48, -0.02),
      rod([-0.26, 0.71, 0.27], [0.26, 0.71, 0.27], 0.055, 'pad'), rod([0, 0.71, 0.27], [0, 0.46, 0.45], 0.025, 'frame'), rod([0, 0.46, 0.45], [0, 0.02, 0.5], 0.03, 'frame')]; },
  },
  seatedrow: {
    view: { yaw: 78, pitch: 10 }, phases: liftFirst('Row', 'Reach', 'Squeeze'), track: ['hand_l'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(0.555, 0, lerp(9, -4, s)), spine: { pitch: lerp(5, -5, s) }, head: { pitch: -4 },
      legs: { ankle: [0.15, 0.4, 0.73], pole: [0.1, 1, 0.1], pitch: -62, yaw: 4 },
      arms: { grip: [0.075, lerp(0.93, 0.83, s), lerp(0.62, 0.17, s)], pole: [0.55, -0.25, -1], palm: [-1, 0, 0], protract: lerp(12, -14, s) } }),
    gear: (s, o) => { const p = [0, 0.66, 1.3]; const mid = lerp(o.grip.l, o.grip.r, 0.5), eye = add(mid, [0, -0.02, 0.14]);
      return [...eq.tower(p), rod(o.grip.l, eye, 0.009), rod(o.grip.r, eye, 0.009), rod(add(o.grip.l, mul(o.gripAxis.l, -0.06)), add(o.grip.l, mul(o.gripAxis.l, 0.06)), 0.018, 'grip'),
        rod(add(o.grip.r, mul(o.gripAxis.r, -0.06)), add(o.grip.r, mul(o.gripAxis.r, 0.06)), 0.018, 'grip'), rod(eye, p, 0.0045, 'cable'),
        ...eq.seat(0.45, -0.02), box([0, 0.33, 0.83], [0.5, 0.32, 0.045], 'frame', 28), rod([0, 0.2, 0.86], [0, 0.02, 0.9], 0.03, 'frame'), rod([0, 0.06, 0], [0, 0.06, 1.35], 0.03, 'frame')]; },
  },
  cablelateral: {
    view: { yaw: 12, pitch: 8 }, phases: liftFirst('Raise', 'Lower', 'Level'), track: ['hand_l'], angle: ['spine_03', 'upperarm_l', 'hand_l'], abduction: true,
    pose: s => {
      const e = lerp(-8, 88, s) * RAD, plane = 24 * RAD;
      return { pelvis: hipsAt(STAND), legs: standLegs(),
        armL: { fk: { dir: [Math.cos(plane) * Math.sin(e), -Math.cos(e), Math.sin(plane) * Math.sin(e) + lerp(0.3, 0, s)], bend: [0, 0.3, 1], flex: 16 }, thumb: [0, 0, 1] },
        armR: { fk: { dir: [0.45, -1, -0.12], bend: [-1, 0, 0.3], flex: 68 }, thumb: [0, 0, 1], curl: 0.5 } };
    },
    gear: (s, o) => { const p = [-0.78, 0.2, 0.2]; return [...eq.tower(p), ...eq.handle(o.grip.l, o.gripAxis.l, p)]; },
  },
  facepull: {
    view: { yaw: 112, pitch: 16 }, phases: liftFirst('Pull apart', 'Return', 'Squeeze'), track: ['hand_l', 'hand_r'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(0.93, 0, -3), head: { pitch: -2 },
      legL: standLegs(0.15, 6, 0.1), legR: standLegs(0.15, 6, -0.12),
      arms: { grip: [lerp(0.07, 0.29, s), lerp(1.50, 1.63, s), lerp(0.56, 0.08, s)], pole: [1, 0.15, lerp(-0.1, -0.35, s)], thumb: slerpDir([-1, 0.2, 0], [-0.25, 0.1, -1], s), protract: lerp(8, -14, s) } }),
    gear: (s, o) => { const p = [0, 1.63, 1.05]; return [...eq.tower(p), ...eq.rope(o, p)]; },
  },
  pushdown: {
    view: { yaw: 70, pitch: 8 }, phases: liftFirst('Push down', 'Return', 'Lockout'), track: ['hand_l'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(0.93, -0.02, 10), head: { pitch: -6 }, legs: standLegs(),
      arms: { fk: { dir: [0.1, -1, -0.04], bend: [-0.1, 0.15, 1], flex: lerp(104, 8, s) }, thumb: [-1, 0, 0] } }),
    gear: (s, o) => { const p = [0, 2.1, 0.5]; return [...eq.tower(p), ...eq.cableBar(o, p)]; },
  },
  overhead: {
    view: { yaw: 74, pitch: 6 }, phases: liftFirst('Extend', 'Stretch back', 'Lockout'), track: ['hand_l'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(0.91, 0, 16), spine: { pitch: -6 }, head: { pitch: -6 },
      legL: standLegs(0.14, 6, 0.22), legR: { toe: [0.14, 0.022, -0.14], pole: [0.1, 0, 1], pitch: 14, ballPitch: 0 },
      arms: { fk: { dir: [0.13, 0.78, 0.62], bend: [-0.22, 0, -1], flex: lerp(128, 14, s) }, palm: [-1, 0, 0] } }),
    gear: (s, o) => { const p = [0, 1.22, -0.85]; return [...eq.tower(p), ...eq.rope(o, p)]; },
  },
  cablecurl: {
    view: { yaw: 58, pitch: 7 }, phases: liftFirst('Curl', 'Lower'), track: ['hand_l'], angle: ['upperarm_l', 'lowerarm_l', 'hand_l'],
    pose: s => ({ pelvis: hipsAt(STAND, -0.02), legs: standLegs(),
      arms: { fk: { dir: [0.11, -1, lerp(0.02, 0.08, s)], bend: [0.05, 0, 1], flex: lerp(14, 134, s) }, thumb: [1, 0, 0] } }),
    gear: (s, o) => { const p = [0, 0.16, 0.68]; return [...eq.tower(p), ...eq.cableBar(o, p)]; },
  },
  pallof: {
    view: { yaw: 22, pitch: 22 }, phases: liftFirst('Press out', 'Return', 'Resist'), track: ['hand_l'], angle: null,
    pose: s => ({ pelvis: hipsAt(0.89, -0.03, 6), head: { pitch: -4 }, legs: { ankle: [0.24, ANKLE_Y, 0], pole: [0.22, 0, 1], yaw: 10 },
      arms: { grip: [0.012, lerp(1.24, 1.27, s), lerp(0.23, 0.58, s)], pole: [1, -0.8, -0.2], f: [-0.45, 0.15, 1], thumb: [0, 1, 0] } }),
    gear: (s, o) => { const p = [1.15, 1.26, 0.04]; const mid = lerp(o.grip.l, o.grip.r, 0.5); return [...eq.tower(p), ...eq.handle(mid, [0, 1, 0], p)]; },
  },
  crunch: {
    view: { yaw: 80, pitch: 8 }, phases: liftFirst('Crunch', 'Uncurl', 'Exhale'), track: ['head'], angle: ['neck_01', 'spine_02', 'pelvis'],
    pose: s => ({ pelvis: hipsAt(lerp(0.515, 0.49, s), lerp(-0.02, -0.07, s), lerp(12, 34, s)), spine: { pitch: lerp(4, 68, s) }, head: { pitch: lerp(-6, 14, s) },
      legs: { ankle: [0.12, 0.085, -0.43], pole: [0.05, -0.35, 1], pitch: 118 },
      arms: { fk: { dir: [0.3, -0.12, 1], bend: [-0.55, 1, -0.15], flex: 128 }, palm: [-1, 0, 0] } }),
    gear: (s, o) => { const p = [0, 2.1, 0.7]; return [...eq.tower(p), ...eq.rope(o, p), box([0, 0.012, -0.12], [0.55, 0.024, 0.75], 'pad')]; },
  },
  kickback: {
    view: { yaw: 84, pitch: 8 }, phases: liftFirst('Kick back', 'Return', 'Squeeze'), track: ['foot_l'], angle: ['spine_02', 'thigh_l', 'calf_l'],
    pose: s => ({ pelvis: hipsAt(0.905, -0.06, 30), head: { pitch: -18 },
      legR: { ankle: [0.11, ANKLE_Y, -0.02], pole: [0.05, 0, 1] },
      legL: { fk: { dir: [0.06, -Math.cos(lerp(4, -36, s) * RAD), Math.sin(lerp(4, -36, s) * RAD)], bend: [0, 0, -1], flex: lerp(46, 12, s) } },
      arms: { grip: [0.2, 1.1, 0.52], pole: [0.6, -1, -0.3], thumb: [-1, 0, 0], f: [0, 0.2, 1] } }),
    gear: (s, o) => { const p = [0, 0.16, 0.66]; const a = o.joints.foot_l; return [...eq.tower(p), disc(add(a, [0, 0.03, 0]), sub(a, o.joints.calf_l), 0.058, 0.055, 'grip'),
      rod(add(a, [0, 0.03, 0.05]), p, 0.0045, 'cable'), rod([-0.25, 1.1, 0.55], [0.25, 1.1, 0.55], 0.022, 'frame'),
      rod([-0.11, 1.1, 0.8], [-0.2, 1.1, 0.55], 0.018, 'frame'), rod([0.11, 1.1, 0.8], [0.2, 1.1, 0.55], 0.018, 'frame')]; },
  },
  pullthrough: {
    view: { yaw: 82, pitch: 8 }, phases: lowerFirst('Hinge back', 'Drive hips', 'Stretch'), track: ['pelvis', 'hand_l'], angle: ['spine_02', 'thigh_l', 'calf_l'],
    pose: s => ({ pelvis: hipsAt(lerp(STAND, 0.84, s), lerp(0.04, -0.24, s), lerp(0, 68, s)), head: { pitch: lerp(0, -26, s) }, legs: standLegs(0.24, 14),
      arms: { grip: [0.055, lerp(0.86, 0.52, s), lerp(0.2, -0.08, s)], pole: [1, 0, -0.4], palm: [-1, 0, 0], f: norm([-0.1, -1, lerp(0.1, -0.35, s)]) } }),
    gear: (s, o) => { const p = [0, 0.18, -0.95]; return [...eq.tower(p), ...eq.rope(o, p)]; },
  },

  // --- Selectorized and plate machines ----------------------------------------
  legpress: {
    view: { yaw: 78, pitch: 10 }, phases: lowerFirst('Lower sled', 'Press', 'Pause'), track: ['foot_l'], angle: ['thigh_l', 'calf_l', 'foot_l'],
    pose: s => { const reach = lerp(0.82, 0.47, s), d = [0, Math.SQRT1_2, Math.SQRT1_2];
      return { pelvis: hipsAt(0.5, -0.2, -48), head: { pitch: 26 }, spine: { pitch: 4 },
        legs: { ankle: [0.16, 0.5 + d[1] * reach, -0.2 + d[2] * reach], pole: [0.22, 0.75, -0.65], pitch: -52, yaw: 12 },
        arms: { grip: [0.27, 0.5, -0.18], pole: [1, 0.2, -0.4], thumb: [0, 0.3, 1], f: [0, -1, 0.2] } }; },
    gear: (s, o) => { const a = lerp(o.joints.foot_l, o.joints.foot_r, 0.5), d = [0, Math.SQRT1_2, Math.SQRT1_2];
      const plate = add(a, mul(d, 0.105));
      return [box(plate, [0.66, 0.46, 0.04], 'frame', -45), box([0, 0.69, -0.57], [0.36, 0.72, 0.09], 'pad', -48), box([0, 0.38, -0.23], [0.38, 0.08, 0.36], 'pad', -20),
        rod([-0.27, 0.5, -0.28], [-0.27, 0.5, -0.08], 0.018, 'grip'), rod([0.27, 0.5, -0.28], [0.27, 0.5, -0.08], 0.018, 'grip'),
        rod([-0.36, 0.14, 0.02], [-0.36, 1.32, 1.2], 0.028, 'frame'), rod([0.36, 0.14, 0.02], [0.36, 1.32, 1.2], 0.028, 'frame'), rod([0, 0.3, -0.25], [0, 0.04, -0.25], 0.05, 'frame'),
        rod([-0.4, 0.04, -0.6], [-0.4, 0.04, 1.2], 0.028, 'frame'), rod([0.4, 0.04, -0.6], [0.4, 0.04, 1.2], 0.028, 'frame'),
        rod([-0.36, 1.32, 1.2], [-0.4, 0.04, 1.2], 0.028, 'frame'), rod([0.36, 1.32, 1.2], [0.4, 0.04, 1.2], 0.028, 'frame'),
        disc(add(plate, [-0.45, -0.12, 0.08]), [1, 0, 0], 0.13, 0.05), disc(add(plate, [0.45, -0.12, 0.08]), [1, 0, 0], 0.13, 0.05), rod(add(plate, [-0.49, -0.12, 0.08]), add(plate, [0.49, -0.12, 0.08]), 0.018)]; },
  },
  extension: {
    view: { yaw: 70, pitch: 8 }, phases: liftFirst('Extend', 'Lower', 'Squeeze'), track: ['foot_l'], angle: ['thigh_l', 'calf_l', 'foot_l'],
    pose: s => ({ pelvis: hipsAt(0.66, 0, -10), head: { pitch: 6 },
      legs: { fk: { dir: [0.04, -0.04, 1], bend: [0, -1, 0], flex: lerp(94, 8, s) } },
      arms: { grip: [0.24, 0.64, 0.02], pole: [1, 0.1, -0.5], thumb: [0, 0, 1], f: [0, -1, 0.15] } }),
    gear: (s, o) => legMachine(o, 1),
  },
  legcurl: {
    view: { yaw: 70, pitch: 8 }, phases: liftFirst('Curl', 'Return', 'Squeeze'), track: ['foot_l'], angle: ['thigh_l', 'calf_l', 'foot_l'],
    pose: s => ({ pelvis: hipsAt(0.66, 0, -8), head: { pitch: 6 },
      legs: { fk: { dir: [0.04, -0.04, 1], bend: [0, -1, 0], flex: lerp(10, 100, s) } },
      arms: { grip: [0.24, 0.64, 0.02], pole: [1, 0.1, -0.5], thumb: [0, 0, 1], f: [0, -1, 0.15] } }),
    gear: (s, o) => [...legMachine(o, -1), rod([-0.25, 0.77, 0.3], [0.25, 0.77, 0.3], 0.055, 'pad')],
  },
};

// Shared chair for the knee machines. `front` puts the shin pad in front (+1) or behind (-1).
function legMachine(o, front) {
  const a = lerp(o.joints.foot_l, o.joints.foot_r, 0.5), k = lerp(o.joints.calf_l, o.joints.calf_r, 0.5);
  const shin = norm(sub(a, k)), n = norm([0, -shin[2], shin[1]]);
  const pad = add(lerp(k, a, 0.86), mul(n, -0.1 * front));
  return [box([0, 0.545, 0.1], [0.42, 0.08, 0.42], 'pad'), box([0, 0.87, -0.2], [0.38, 0.62, 0.08], 'pad', -10),
    rod([0, 0.5, 0], [0, 0.03, 0], 0.045, 'frame'), box([0, 0.025, 0.02], [0.6, 0.05, 0.62], 'frame'),
    rod([-0.26, k[1], k[2]], [-0.2, k[1], k[2]], 0.035, 'steel'), rod([-0.24, k[1], k[2]], [-0.24, pad[1], pad[2]], 0.022, 'frame'),
    rod([-0.24, pad[1], pad[2]], [0.24, pad[1], pad[2]], 0.052, 'pad'),
    rod([-0.24, 0.55, 0.05], [-0.24, 0.66, 0.05], 0.016, 'frame'), rod([0.24, 0.55, 0.05], [0.24, 0.66, 0.05], 0.016, 'frame'),
    rod([-0.24, 0.66, -0.06], [-0.24, 0.66, 0.14], 0.017, 'grip'), rod([0.24, 0.66, -0.06], [0.24, 0.66, 0.14], 0.017, 'grip')];
}

/** Minimum-jerk easing: starts and ends at rest, never overshoots. */
export const ease = t => t * t * t * (10 + t * (-15 + 6 * t));
export const duration = m => m.phases.reduce((n, p) => n + p.time, 0);
/** Progress and phase at `time` seconds into a repetition. */
export function sample(m, time) {
  const total = duration(m);
  let t = ((time % total) + total) % total;
  for (const [index, p] of m.phases.entries()) {
    if (t <= p.time) return { s: p.from + (p.to - p.from) * ease(t / p.time), phase: p, index };
    t -= p.time;
  }
  return { s: m.phases.at(-1).to, phase: m.phases.at(-1), index: m.phases.length - 1 };
}
