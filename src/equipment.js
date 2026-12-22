// Equipment is described with four primitives (rod, box, disc, ball) computed from the
// solved pose, so handles and bars follow the hands by construction.
import { add, sub, mul, norm, lerp, cross, qmul, axisAngle, eulerYXZ, rot, RAD } from './math.js';

export const rod = (a, b, r = 0.022, m = 'steel') => ({ t: 'rod', a, b, r, m });
export const box = (at, size, m = 'pad', pitch = 0, yaw = 0) => ({ t: 'box', at, size, m, q: eulerYXZ(pitch, yaw) });
export const disc = (at, axis, r, w = 0.04, m = 'iron') => ({ t: 'disc', at, axis: norm(axis), r, w, m });
export const ball = (at, r, m = 'iron') => ({ t: 'ball', at, r, m });
const along = (p, axis, d) => add(p, mul(axis, d));

export function dumbbell(at, axis) {
  return [rod(along(at, axis, -0.085), along(at, axis, 0.085), 0.016),
    disc(along(at, axis, -0.092), axis, 0.062, 0.05), disc(along(at, axis, 0.092), axis, 0.062, 0.05)];
}
export const dumbbells = out => [...dumbbell(out.grip.l, out.gripAxis.l), ...dumbbell(out.grip.r, out.gripAxis.r)];

export function barbell(out) {
  const mid = lerp(out.grip.l, out.grip.r, 0.5), axis = norm(sub(out.grip.l, out.grip.r));
  const parts = [rod(along(mid, axis, -0.9), along(mid, axis, 0.9), 0.016)];
  for (const s of [-1, 1]) parts.push(disc(along(mid, axis, s * 0.72), axis, 0.17, 0.045),
    disc(along(mid, axis, s * 0.772), axis, 0.13, 0.04), disc(along(mid, axis, s * 0.66), axis, 0.035, 0.035, 'steel'));
  return parts;
}

/** A cable column whose pulley sits exactly at `pulley`. The carriage faces the athlete at (0,0). */
export function tower(pulley) {
  const [x, y, z] = pulley;
  const out = norm([x, 0, z]);
  const cx = x + out[0] * 0.14, cz = z + out[2] * 0.14;
  const side = norm(cross([0, 1, 0], out));
  const post = s => rod([cx + side[0] * s, 0.02, cz + side[2] * s], [cx + side[0] * s, 2.3, cz + side[2] * s], 0.026, 'frame');
  return [post(-0.11), post(0.11),
    rod([cx - side[0] * 0.11, 2.3, cz - side[2] * 0.11], [cx + side[0] * 0.11, 2.3, cz + side[2] * 0.11], 0.026, 'frame'),
    box([cx + out[0] * 0.04, 0.34, cz + out[2] * 0.04], [0.19, 0.6, 0.1], 'stack', 0, Math.atan2(out[0], out[2]) / RAD),
    box([cx, 0.025, cz], [0.42, 0.05, 0.42], 'frame', 0, Math.atan2(out[0], out[2]) / RAD),
    rod([cx, y, cz], pulley, 0.018, 'frame'),
    disc(pulley, side, 0.055, 0.025, 'steel'), disc(pulley, side, 0.022, 0.035, 'frame')];
}

/** D-handle held in one hand, cable clipped to its yoke. */
export function handle(grip, axis, pulley) {
  const toward = norm(sub(pulley, grip));
  const yoke = along(grip, toward, 0.11);
  const a = along(grip, axis, -0.065), b = along(grip, axis, 0.065);
  return [rod(a, b, 0.018, 'grip'), rod(a, yoke, 0.006), rod(b, yoke, 0.006), rod(yoke, pulley, 0.0045, 'cable')];
}
export function cableBar(out, pulley, extra = 0.1) {
  const axis = norm(sub(out.grip.l, out.grip.r)), mid = lerp(out.grip.l, out.grip.r, 0.5);
  const a = along(out.grip.r, axis, -extra), b = along(out.grip.l, axis, extra);
  const eye = along(mid, norm(sub(pulley, mid)), 0.09);
  return [rod(a, b, 0.017), rod(mid, eye, 0.012), rod(eye, pulley, 0.0045, 'cable')];
}
export function rope(out, pulley) {
  const mid = lerp(out.grip.l, out.grip.r, 0.5);
  const eye = along(mid, norm(sub(pulley, mid)), 0.2);
  const parts = [rod(eye, pulley, 0.0045, 'cable'), ball(eye, 0.022, 'steel')];
  for (const s of ['l', 'r']) {
    const end = along(out.grip[s], out.gripAxis[s], -0.075);
    parts.push(rod(eye, along(out.grip[s], out.gripAxis[s], 0.055), 0.013, 'rope'),
      rod(along(out.grip[s], out.gripAxis[s], 0.055), end, 0.013, 'rope'), ball(end, 0.024, 'grip'));
  }
  return parts;
}
export function bench(y, z0, z1, x = 0) {
  const zm = (z0 + z1) / 2;
  return [box([x, y - 0.035, zm], [0.3, 0.07, Math.abs(z1 - z0)], 'pad'),
    rod([x, y - 0.07, z0 - 0.08 * Math.sign(z0 - z1)], [x, 0.02, z0 - 0.08 * Math.sign(z0 - z1)], 0.03, 'frame'),
    rod([x, y - 0.07, z1 + 0.08 * Math.sign(z0 - z1)], [x, 0.02, z1 + 0.08 * Math.sign(z0 - z1)], 0.03, 'frame'),
    rod([x - 0.22, 0.025, z0], [x + 0.22, 0.025, z0], 0.025, 'frame'), rod([x - 0.22, 0.025, z1], [x + 0.22, 0.025, z1], 0.025, 'frame')];
}
export function seat(y, z, depth = 0.34) {
  return [box([0, y - 0.035, z], [0.34, 0.07, depth], 'pad'), rod([0, y - 0.07, z], [0, 0.02, z], 0.035, 'frame'),
    box([0, 0.025, z], [0.42, 0.05, 0.46], 'frame')];
}
