// Pose solver. Turns an exercise-specific pose description into a world position and
// rotation for every bone. Bone lengths come from the rest skeleton and never change.
import { RAD, add, sub, mul, dot, cross, len, norm, clamp, reject, angle, rot, qmul, axisAngle, between, frameRot, eulerYXZ, IDENT } from './math.js';

const SIDES = ['l', 'r'];
const mirror = (v, s) => s === 'l' ? v : [-v[0], v[1], v[2]];   // specs are written for the body's left (+x)

export function createRig(bones) {
  const rest = {}, parent = {}, tail = {};
  for (const b of bones) { rest[b.name] = b.head; parent[b.name] = b.parent; tail[b.name] = b.tail; }
  const length = (a, b) => len(sub(rest[b], rest[a]));
  const hands = {}, feet = {};
  for (const s of SIDES) {
    const f = norm(sub(rest[`middle_01_${s}`], rest[`hand_${s}`]));
    const t = norm(reject(sub(rest[`index_01_${s}`], rest[`pinky_01_${s}`]), f));
    const p = s === 'l' ? cross(f, t) : cross(t, f);
    hands[s] = { f, t, p };
    feet[s] = { ball: sub(rest[`ball_${s}`], rest[`foot_${s}`]) };
  }
  return {
    bones, rest, parent, tail, hands, feet,
    upperArm: length('upperarm_l', 'lowerarm_l'), foreArm: length('lowerarm_l', 'hand_l'),
    thigh: length('thigh_l', 'calf_l'), shin: length('calf_l', 'foot_l'),
  };
}

// Where the palm wraps a handle, measured from the wrist along the fingers and into the palm.
export const GRIP_ALONG = 0.078, GRIP_IN = 0.030;

/** Two-bone analytic IK. `pole` is the direction the middle joint should point. */
export function twoBone(root, target, pole, l1, l2) {
  const d = sub(target, root), raw = len(d), u = norm(d);
  const reach = clamp(raw, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-5);
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const bend = norm(reject(pole, u));
  const mid = add(root, add(mul(u, along), mul(bend, height)));
  return { mid, end: add(root, mul(u, reach)), bend, shortfall: Math.max(0, raw - (l1 + l2)) };
}

export function solve(rig, spec) {
  const { rest, parent } = rig;
  const P = {}, D = {};
  const place = (name, delta) => {
    const up = parent[name];
    P[name] = up ? add(P[up], rot(D[up], sub(rest[name], rest[up]))) : rest[name];
    D[name] = delta;
  };
  const out = { P, D, joints: {}, grip: {}, gripAxis: {}, shortfall: 0, elbowFlex: {}, kneeFlex: {} };

  P.Root = rest.Root; D.Root = IDENT;
  const pelvis = spec.pelvis || {};
  const pelvisQ = eulerYXZ(pelvis.pitch, pelvis.yaw, pelvis.roll);
  P.pelvis = pelvis.pos || rest.pelvis; D.pelvis = pelvisQ;
  const sp = spec.spine || {};
  let q = pelvisQ;
  for (const [name, share] of [['spine_01', 0.3], ['spine_02', 0.35], ['spine_03', 0.35]]) {
    q = qmul(q, eulerYXZ((sp.pitch || 0) * share, (sp.yaw || 0) * share, (sp.roll || 0) * share));
    place(name, q);
  }
  const chest = D.spine_03;
  const head = spec.head || {};
  place('neck_01', qmul(chest, eulerYXZ((head.pitch || 0) * 0.45, (head.yaw || 0) * 0.45)));
  place('head', qmul(chest, eulerYXZ(head.pitch || 0, head.yaw || 0)));

  for (const s of SIDES) solveArm(rig, spec, s, place, out);
  for (const s of SIDES) solveLeg(rig, spec, s, place, out);

  for (const b of rig.bones) out.joints[b.name] = P[b.name];
  return out;
}

function solveArm(rig, spec, s, place, out) {
  const { rest, hands } = rig, { P, D } = out;
  const arm = (s === 'l' ? spec.armL : spec.armR) || spec.arms;
  const chest = D.spine_03;
  const clav = `clavicle_${s}`, ua = `upperarm_${s}`, la = `lowerarm_${s}`, hand = `hand_${s}`;
  const sign = s === 'l' ? 1 : -1;

  // Shoulder girdle follows the arm (scapulohumeral rhythm), plus authored shrug / protraction.
  P[clav] = add(P.spine_03, rot(chest, sub(rest[clav], rest.spine_03)));
  const shoulder0 = add(P[clav], rot(chest, sub(rest[ua], rest[clav])));
  const wanted = arm.fk ? rot(chest, mirror(norm(arm.fk.dir), s)) : norm(sub(mirror(arm.grip, s), shoulder0));
  const elevation = angle(wanted, rot(chest, [0, -1, 0])) / RAD;
  const raise = clamp((elevation - 35) * 0.2, 0, 28) + (arm.shrug || 0);
  const clavQ = qmul(chest, qmul(axisAngle([0, 0, 1], sign * raise * RAD), axisAngle([0, 1, 0], -sign * (arm.protract || 0) * RAD)));
  D[clav] = clavQ;
  P[ua] = add(P[clav], rot(clavQ, sub(rest[ua], rest[clav])));

  const rh = hands[s];
  const L1 = rig.upperArm, L2 = rig.foreArm;
  let elbow, wrist, bend, f, thumb, palm;
  const orient = foreDir => {
    f = arm.f ? norm(mirror(arm.f, s)) : foreDir;
    if (arm.palm) {
      palm = norm(reject(mirror(norm(arm.palm), s), f));
      thumb = s === 'l' ? cross(palm, f) : cross(f, palm);
    } else {
      thumb = norm(reject(mirror(norm(arm.thumb || [0, 0, 1]), s), f));
      palm = s === 'l' ? cross(f, thumb) : cross(thumb, f);
    }
  };

  if (arm.fk) {
    const u = wanted;
    const toward = norm(reject(rot(chest, mirror(norm(arm.fk.bend), s)), u));
    const flex = arm.fk.flex * RAD;
    const fore = add(mul(u, Math.cos(flex)), mul(toward, Math.sin(flex)));
    elbow = add(P[ua], mul(u, L1));
    wrist = add(elbow, mul(fore, L2));
    bend = mul(toward, -1);
    orient(fore);
  } else {
    const target = mirror(arm.grip, s);
    const pole = mirror(arm.pole, s);
    orient(norm(sub(target, P[ua])));
    let solved;
    for (let i = 0; i < 5; i++) {   // wrist position depends on hand direction, which follows the forearm
      const wristTarget = sub(sub(target, mul(f, GRIP_ALONG)), mul(palm, GRIP_IN));
      solved = twoBone(P[ua], wristTarget, pole, L1, L2);
      orient(norm(sub(solved.end, solved.mid)));
    }
    elbow = solved.mid; wrist = solved.end; bend = solved.bend;
    out.shortfall = Math.max(out.shortfall, solved.shortfall);
  }

  const u = norm(sub(elbow, P[ua])), fore = norm(sub(wrist, elbow));
  out.elbowFlex[s] = angle(u, fore) / RAD;
  const restU = norm(sub(rest[la], rest[ua])), restF = norm(sub(rest[hand], rest[la]));
  const restHinge = norm(cross(restU, restF));
  const hinge = norm(cross(u, mul(bend, -1)));
  const upperQ = frameRot(restU, restHinge, u, hinge);
  D[ua] = upperQ;
  // Near the shoulder, swing without the elbow's roll so the deltoid does not wring.
  P[`upperarm_twist_${s}`] = P[ua];
  const swing = qmul(between(rot(clavQ, restU), u), clavQ);
  D[`upperarm_twist_${s}`] = halfway(swing, upperQ, 0.3);
  P[la] = elbow;
  const foreQ = frameRot(restF, restHinge, fore, hinge);
  D[la] = foreQ;
  const handQ = frameRot(rh.f, rh.t, f, thumb);
  // Distal forearm takes the hand's pronation / supination.
  P[`lowerarm_twist_${s}`] = elbow;
  D[`lowerarm_twist_${s}`] = frameRot(restF, rot(between(rh.f, restF), rh.t), fore, rot(between(f, fore), thumb));
  P[hand] = wrist; D[hand] = handQ;

  const curl = arm.curl === undefined ? 1 : arm.curl;
  for (const finger of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
    let q = handQ;
    const isThumb = finger === 'thumb';
    const bones = [1, 2, 3].map(i => `${finger}_0${i}_${s}`);
    const dir = norm(sub(rest[bones[1]], rest[bones[0]]));
    const axis = norm(cross(dir, rh.p));
    const steps = isThumb ? [18, 22, 30] : [58, 78, 48];
    bones.forEach((name, i) => {
      q = qmul(q, axisAngle(axis, curl * steps[i] * RAD));
      place(name, q);
    });
  }
  out.grip[s] = add(add(wrist, mul(f, GRIP_ALONG)), mul(palm, GRIP_IN));
  out.gripAxis[s] = thumb;
}

function halfway(a, b, t) {
  const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  const q = a.map((v, i) => v * (1 - t) + b[i] * sign * t);
  const l = Math.hypot(...q);
  return q.map(v => v / l);
}

function solveLeg(rig, spec, s, place, out) {
  const { rest, feet } = rig, { P, D } = out;
  const leg = (s === 'l' ? spec.legL : spec.legR) || spec.legs;
  const th = `thigh_${s}`, ca = `calf_${s}`, ft = `foot_${s}`, ball = `ball_${s}`;
  const sign = s === 'l' ? 1 : -1;
  P[th] = add(P.pelvis, rot(D.pelvis, sub(rest[th], rest.pelvis)));
  const L1 = rig.thigh, L2 = rig.shin;
  let footQ = eulerYXZ(leg.pitch || 0, sign * (leg.yaw || 0));
  let knee, ankle, bend;
  if (leg.fk) {
    const u = mirror(norm(leg.fk.dir), s);
    const toward = norm(reject(mirror(norm(leg.fk.bend), s), u));
    const flex = leg.fk.flex * RAD;
    const shin = add(mul(u, Math.cos(flex)), mul(toward, Math.sin(flex)));
    knee = add(P[th], mul(u, L1));
    ankle = add(knee, mul(shin, L2));
    bend = mul(toward, -1);
    footQ = qmul(between(norm(sub(rest[ft], rest[ca])), shin), footQ);
  } else {
    // `toe` plants the ball of the foot and lets the heel move around it.
    const target = leg.toe ? sub(mirror(leg.toe, s), rot(footQ, feet[s].ball)) : mirror(leg.ankle, s);
    const solved = twoBone(P[th], target, mirror(leg.pole, s), L1, L2);
    knee = solved.mid; ankle = solved.end; bend = solved.bend;
    out.shortfall = Math.max(out.shortfall, solved.shortfall);
  }
  const u = norm(sub(knee, P[th])), shin = norm(sub(ankle, knee));
  out.kneeFlex[s] = angle(u, shin) / RAD;
  const restU = norm(sub(rest[ca], rest[th])), restS = norm(sub(rest[ft], rest[ca]));
  // A knee folds the opposite way to the direction it points.
  const restHinge = norm(cross(restU, [0, 0, -1]));
  const hinge = norm(cross(u, mul(bend, -1)));
  D[th] = frameRot(restU, restHinge, u, hinge);
  P[ca] = knee; D[ca] = frameRot(restS, restHinge, shin, hinge);
  P[ft] = ankle; D[ft] = footQ;
  place(ball, leg.ballPitch === undefined ? footQ : eulerYXZ(leg.ballPitch, sign * (leg.yaw || 0)));
}
