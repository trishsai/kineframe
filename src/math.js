// Minimal vector / quaternion helpers. No dependencies, so the solver runs under `node --test`.
export const RAD = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => len(sub(a, b));
export const norm = a => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 0, 0]; };
export const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const reject = (v, axis) => sub(v, mul(axis, dot(v, axis)));   // part of v perpendicular to a unit axis
export const angle = (a, b) => Math.acos(clamp(dot(norm(a), norm(b)), -1, 1));
export const slerpDir = (a, b, t) => {
  const u = norm(a), v = norm(b), w = angle(u, v);
  if (w < 1e-4) return u;
  return add(mul(u, Math.sin((1 - t) * w) / Math.sin(w)), mul(v, Math.sin(t * w) / Math.sin(w)));
};

// Quaternions are [x, y, z, w].
export const IDENT = [0, 0, 0, 1];
export const axisAngle = (axis, rad) => { const a = norm(axis), s = Math.sin(rad / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(rad / 2)]; };
export const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const rot = (q, v) => {
  const t = mul(cross(q, v), 2);
  return add(add(v, mul(t, q[3])), cross(q, t));
};
export const eulerYXZ = (pitch = 0, yaw = 0, roll = 0) =>
  qmul(axisAngle([0, 1, 0], yaw * RAD), qmul(axisAngle([1, 0, 0], pitch * RAD), axisAngle([0, 0, 1], roll * RAD)));
/** Shortest rotation taking direction a onto direction b. */
export const between = (a, b) => {
  const u = norm(a), v = norm(b), c = cross(u, v), w = 1 + dot(u, v);
  if (w < 1e-6) return axisAngle(Math.abs(u[0]) < 0.9 ? cross(u, [1, 0, 0]) : cross(u, [0, 1, 0]), Math.PI);
  const l = Math.hypot(c[0], c[1], c[2], w);
  return [c[0] / l, c[1] / l, c[2] / l, w / l];
};
/** Rotation taking the frame (primary a, secondary b) onto the frame (primary c, secondary d). */
export const frameRot = (a, b, c, d) => {
  const first = between(a, c);
  const axis = norm(c);
  const from = norm(reject(rot(first, b), axis)), to = norm(reject(d, axis));
  const twist = Math.atan2(dot(cross(from, to), axis), dot(from, to));
  return qmul(axisAngle(axis, twist), first);
};
