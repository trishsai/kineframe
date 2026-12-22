// WebGL viewer. Loaded on demand; everything it allocates is released by dispose().
import * as THREE from '../vendor/three.min.js';
import { createRig, solve } from './rig.js';
import { motions, sample, duration } from './motions.js';
import { add, sub, mul, norm, lerp, angle, RAD, rot } from './math.js';

let bodyPromise;
export function loadBody() {
  return bodyPromise ||= Promise.all([
    fetch(new URL('../assets/body/body.json', import.meta.url)).then(ok).then(r => r.json()),
    fetch(new URL('../assets/body/body.bin', import.meta.url)).then(ok).then(r => r.arrayBuffer()),
  ]).then(([meta, buf]) => {
    const view = (key, Type) => new Type(buf, meta.layout[key][0], meta.layout[key][1]);
    const body = { meta, rig: createRig(meta.bones), position: view('position', Float32Array), index: view('index', Uint16Array),
      skinIndex: view('skinIndex', Uint8Array), skinWeight: view('skinWeight', Uint8Array), region: view('region', Uint8Array), strength: view('strength', Uint8Array), cloth: view('cloth', Uint8Array) };
    return body;
  }).catch(e => { bodyPromise = null; throw e; });
}
function ok(r) { if (!r.ok) throw new Error(`${r.status} ${r.url}`); return r; }

const COLOR = { skin: '#c9cdc6', cloth: '#31534d', primary: '#0f9674', secondary: '#7cc7ab', hover: '#a8d8c4' };
const MATERIALS = {
  steel: ['#aab7b6', 0.55, 0.35], iron: ['#2b3d3b', 0.35, 0.5], frame: ['#5f7773', 0.3, 0.55], pad: ['#1f3b36', 0, 0.8],
  stack: ['#3a514d', 0.4, 0.5], grip: ['#14302c', 0.1, 0.7], cable: ['#31443f', 0.2, 0.6], rope: ['#8a7f6a', 0, 0.95],
};
const STANCE = { pelvis: { pos: [0, 0.938, 0] }, legs: { ankle: [0.15, 0.0723, 0], pole: [0.1, 0, 1], yaw: 7 }, arms: { fk: { dir: [0.42, -1, 0.02], bend: [0, 0, 1], flex: 9 }, thumb: [0, 0, 1], curl: 0.15 } };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const PRESETS = { front: 0, side: 90, back: 180 };

export class Viewer {
  constructor(el, body, { onFrame, onPick, onLost, map = false, label = '3D movement demonstration' } = {}) {
    this.el = el; this.body = body; this.onFrame = onFrame; this.onPick = onPick; this.isMap = map;
    this.time = 0; this.speed = 1; this.playing = false; this.visible = true; this.zoom = 1;
    this.show = { muscles: true, equipment: true, path: false, angle: false };
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });   // throws without WebGL
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    const canvas = this.canvas = this.renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');   // it handles arrow keys itself
    canvas.setAttribute('aria-label', `${label}. Arrow keys rotate, plus and minus zoom, 0 resets.`);
    el.append(canvas);
    this.tag = el.appendChild(Object.assign(document.createElement('span'), { className: 'angle-tag', hidden: true }));
    canvas.addEventListener('webglcontextlost', e => {
      if (this.dead) return;   // dispose() releases the context on purpose
      e.preventDefault(); this.stop(); onLost?.();
    });

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8fb0a6', 1.55));
    const key = new THREE.DirectionalLight('#fff7ee', 1.9);
    key.position.set(2.2, 4, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.4, bottom: -2, near: 0.5, far: 10 });
    key.shadow.bias = -0.0006; key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#bfe6ff', 1.1); rim.position.set(-3, 2.5, -2.5);
    this.scene.add(key, rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.9, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.34, depthWrite: false }));
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 64), new THREE.ShadowMaterial({ opacity: 0.17 }));
    floor.rotation.x = shadow.rotation.x = -Math.PI / 2; floor.position.y = -0.002; shadow.receiveShadow = true;
    this.scene.add(floor, shadow);

    this.buildBody();
    this.gear = new THREE.Group(); this.pathGroup = new THREE.Group(); this.scene.add(this.gear, this.pathGroup);
    this.geo = { rod: new THREE.CylinderGeometry(1, 1, 1, 12), box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 14, 10), cone: new THREE.ConeGeometry(0.028, 0.075, 12) };
    this.mats = Object.fromEntries(Object.entries(MATERIALS).map(([k, [color, metalness, roughness]]) => [k, new THREE.MeshStandardMaterial({ color, metalness, roughness })]));
    for (const k of ['frame', 'stack']) this.mats[`${k}Ghost`] = Object.assign(this.mats[k].clone(), { transparent: true, opacity: 0.14, depthWrite: false });
    this.mats.path = new THREE.MeshBasicMaterial({ color: '#127a62', transparent: true, opacity: 0.85, depthTest: false });

    this.cam = { yaw: 20, pitch: 8, dist: 4, x: 0, y: 0.9, z: 0 }; this.goal = { ...this.cam }; this.vel = { yaw: 0, pitch: 0, dist: 0, x: 0, y: 0, z: 0 };
    this.bind();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.wake(); }); this.io.observe(el);
    this.onVisibility = () => this.wake(); document.addEventListener('visibilitychange', this.onVisibility);
    this.resize();
  }

  buildBody() {
    const { body } = this, count = body.region.length;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(body.position, 3));
    geometry.setIndex(new THREE.BufferAttribute(body.index, 1));
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(body.skinIndex), 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(body.skinWeight, 4, true));
    this.colors = new Float32Array(count * 3); this.targetColors = new Float32Array(count * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 });
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.castShadow = true; this.mesh.receiveShadow = false; this.mesh.frustumCulled = false;
    this.bones = body.meta.bones.map(b => { const bone = new THREE.Bone(); bone.name = b.name; this.scene.add(bone); return bone; });
    const inverses = body.meta.bones.map(b => new THREE.Matrix4().makeTranslation(-b.head[0], -b.head[1], -b.head[2]));
    this.scene.add(this.mesh);
    this.mesh.bind(new THREE.Skeleton(this.bones, inverses), new THREE.Matrix4());
    this.paint([], []);
    this.colors.set(this.targetColors);
  }

  /** Colour the body by muscle. Changes cross-fade and can be re-targeted mid-fade. */
  paint(primary, secondary, hover = []) {
    this.highlight = { primary, secondary, hover };
    const { body } = this, names = body.meta.regions, count = body.region.length;
    const skin = new THREE.Color(COLOR.skin), cloth = new THREE.Color(COLOR.cloth);
    const on = this.show.muscles;
    const pick = id => {
      const n = names[id];
      if (on && primary.includes(n)) return [new THREE.Color(COLOR.primary), 1];
      if (on && secondary.includes(n)) return [new THREE.Color(COLOR.secondary), 1];
      if (hover.includes(n)) return [new THREE.Color(COLOR.hover), 1];
      return null;
    };
    const table = names.map((_, i) => pick(i));
    const out = this.targetColors, mix = new THREE.Color();
    for (let v = 0; v < count; v++) {
      const hit = table[body.region[v]], wear = body.cloth[v] / 255;
      mix.copy(skin).lerp(cloth, wear);
      if (hit) mix.lerp(hit[0], body.strength[v] / 255 * (1 - wear * 0.18));
      out[v * 3] = mix.r; out[v * 3 + 1] = mix.g; out[v * 3 + 2] = mix.b;
    }
    this.fading = true; this.wake();
  }

  setExercise(id, meta) {
    const motion = motions[id];
    this.motion = motion; this.meta = meta; this.id = id; this.time = 0; this.zoom = 1;
    this.clearGear();
    this.paint(meta.primary, meta.secondary);
    this.pose(motion.pose(0), 0);
    this.computeFrame();
    this.buildPath();
    this.reset();
    this.emit(); this.wake();
  }

  setMap() {
    this.motion = null; this.pose(STANCE);
    this.frame = [[-0.55, 0, -0.1], [0.55, 0, 0.15], [-0.55, 1.77, -0.1], [0.55, 1.77, 0.15]];
    this.home = { yaw: 0, pitch: 3 };
    this.reset(); this.wake();
  }

  pose(spec, s) {
    const out = solve(this.body.rig, spec);
    this.body.meta.bones.forEach((b, i) => {
      const bone = this.bones[i];
      bone.position.fromArray(out.P[b.name]); bone.quaternion.fromArray(out.D[b.name]);
    });
    this.solved = out;
    this.drawGear(this.motion && s !== undefined ? this.motion.gear(s, out) : []);
    return out;
  }

  drawGear(parts) {
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    parts.forEach((p, i) => {
      let mesh = this.gear.children[i];
      if (!mesh) {
        mesh = new THREE.Mesh(this.geo[p.t === 'disc' ? 'rod' : p.t], this.mats[p.m]);
        mesh.castShadow = p.m !== 'cable'; mesh.receiveShadow = p.t === 'box';
        this.gear.add(mesh);
      }
      if (p.t === 'box') { mesh.position.fromArray(p.at); mesh.scale.fromArray(p.size); mesh.quaternion.fromArray(p.q); }
      else if (p.t === 'ball') { mesh.position.fromArray(p.at); mesh.scale.setScalar(p.r); }
      else {
        const a = p.t === 'rod' ? p.a : sub(p.at, mul(p.axis, p.w / 2)), b = p.t === 'rod' ? p.b : add(p.at, mul(p.axis, p.w / 2));
        dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const length = dir.length();
        mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        mesh.scale.set(p.r, length || 1e-4, p.r);
        mesh.quaternion.setFromUnitVectors(up, dir.normalize());
      }
    });
    this.gear.visible = this.show.equipment;
    this.parts = parts;
  }
  clearGear() { this.gear.clear(); }

  tracked(out, name) {
    if (name === 'hand_l') return out.grip.l;
    if (name === 'hand_r') return out.grip.r;
    return out.joints[name];
  }

  computeFrame() {
    const points = [];
    for (const s of [0, 0.5, 1]) {
      const out = solve(this.body.rig, this.motion.pose(s));
      for (const n of ['head', 'pelvis', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r']) points.push(out.joints[n]);
      points.push(add(out.joints.head, rot(out.D.head, [0, 0.17, 0])), add(out.joints.head, [0, 0, 0.12]));
      for (const p of this.motion.gear(s, out)) {
        if (p.t === 'rod') points.push(p.a, p.b);
        else if (p.t === 'disc') points.push(add(p.at, [0, p.r, 0]), add(p.at, [0, -p.r, 0]));
        else if (p.t === 'box') points.push(add(p.at, mul(p.size, 0.5)), sub(p.at, mul(p.size, 0.5)));
      }
    }
    this.frame = points;
    this.home = this.motion.view;
  }

  buildPath() {
    this.pathGroup.traverse(o => { if (o.geometry && o.geometry !== this.geo.cone && o.geometry !== this.geo.ball) o.geometry.dispose(); });
    this.pathGroup.clear(); this.arrows = [];
    for (const name of this.motion.track) {
      const pts = [];
      for (let i = 0; i <= 24; i++) pts.push(new THREE.Vector3().fromArray(this.tracked(solve(this.body.rig, this.motion.pose(i / 24)), name)));
      if (pts[0].distanceTo(pts[24]) < 0.03 && pts[0].distanceTo(pts[12]) < 0.03) continue;
      const curve = new THREE.CatmullRomCurve3(pts);
      const dots = Math.max(6, Math.round(curve.getLength() / 0.045));
      for (let i = 1; i < dots; i++) {
        const dot = new THREE.Mesh(this.geo.ball, this.mats.path);
        dot.position.copy(curve.getPointAt(i / dots)); dot.scale.setScalar(0.009); dot.renderOrder = 5;
        this.pathGroup.add(dot);
      }
      const ends = [0, 1].map(end => {
        const cone = new THREE.Mesh(this.geo.cone, this.mats.path);
        cone.position.copy(curve.getPointAt(end));
        const tangent = curve.getTangentAt(end).multiplyScalar(end ? 1 : -1);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
        cone.renderOrder = 6; this.pathGroup.add(cone);
        return cone;
      });
      this.arrows.push(ends);
    }
  }

  apply() {
    if (!this.motion) return;
    const now = sample(this.motion, this.time);
    this.now = now;
    this.pose(this.motion.pose(now.s), now.s);
    this.pathGroup.visible = this.show.path;
    // One arrowhead: it points the way the body is travelling now.
    const towardEnd = now.phase.to > now.phase.from || (now.phase.from === now.phase.to && now.phase.to === 0);
    for (const [start, end] of this.arrows || []) { end.visible = towardEnd; start.visible = !towardEnd; }
  }

  emit() {
    if (!this.motion) return;
    const now = sample(this.motion, this.time);
    this.onFrame?.({ time: this.time, total: duration(this.motion), s: now.s, phase: now.phase, index: now.index });
  }

  seek(time) { const total = duration(this.motion); this.time = Math.min(Math.max(time, 0), total - 1e-4); this.dirtyPose = true; this.emit(); this.wake(); }
  play() { this.playing = true; this.last = undefined; this.emit(); this.wake(); }
  pause() { this.playing = false; this.emit(); this.wake(); }
  toggle(key, value) {
    this.show[key] = value;
    if (key === 'muscles') this.paint(this.highlight.primary, this.highlight.secondary);
    this.dirtyPose = true; this.wake();
  }

  preset(name) { this.turnTo(PRESETS[name], 4); }
  reset() { this.zoom = 1; this.turnTo(this.home.yaw, this.home.pitch, true); }
  turnTo(yaw, pitch, refit = false) {
    const delta = ((yaw - this.cam.yaw) % 360 + 540) % 360 - 180;   // shortest way round
    this.goal.yaw = this.cam.yaw + delta; this.goal.pitch = pitch;
    this.fit(); this.wake();
  }
  orbit(dyaw, dpitch) {
    this.goal.yaw += dyaw; this.goal.pitch = Math.max(-5, Math.min(70, this.goal.pitch + dpitch));
    this.fit(); this.wake();
  }
  zoomBy(f) { this.zoom = Math.max(0.55, Math.min(1.8, this.zoom * f)); this.fit(); this.wake(); }

  fit() {
    if (!this.frame) return;
    const yaw = this.goal.yaw * RAD, pitch = this.goal.pitch * RAD;
    const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const upv = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of this.frame) { const q = [dot(p, right), dot(p, upv), dot(p, back)]; lo = lo.map((v, i) => Math.min(v, q[i])); hi = hi.map((v, i) => Math.max(v, q[i])); }
    const mid = lo.map((v, i) => (v + hi[i]) / 2);
    const center = add(add(mul(right, mid[0]), mul(upv, mid[1])), mul(back, mid[2]));
    const tan = Math.tan(this.camera.fov * RAD / 2), aspect = this.camera.aspect;
    let dist = 0;
    for (const p of this.frame) {
      const d = sub(p, center);
      dist = Math.max(dist, dot(d, back) + Math.max(Math.abs(dot(d, right)) / (tan * aspect), Math.abs(dot(d, upv)) / tan));
    }
    Object.assign(this.goal, { dist: Math.max(dist * 1.09, 3.3) / this.zoom, x: center[0], y: center[1], z: center[2] });
  }

  /** Critically damped springs keep camera moves smooth when the goal changes mid-flight. */
  stepCamera(dt) {
    let moving = false;
    const w = 14;
    for (const k in this.goal) {
      if (still() || this.dragging) { this.cam[k] = this.goal[k]; this.vel[k] = 0; continue; }
      const x = this.cam[k] - this.goal[k], v = this.vel[k], e = Math.exp(-w * dt), c = v + w * x;
      this.cam[k] = this.goal[k] + (x + c * dt) * e;
      this.vel[k] = (v - w * c * dt) * e;
      if (Math.abs(this.cam[k] - this.goal[k]) > 0.001 || Math.abs(this.vel[k]) > 0.01) moving = true;
    }
    const { yaw, pitch, dist, x, y, z } = this.cam;
    this.camera.position.set(x + Math.sin(yaw * RAD) * Math.cos(pitch * RAD) * dist, y + Math.sin(pitch * RAD) * dist, z + Math.cos(yaw * RAD) * Math.cos(pitch * RAD) * dist);
    this.camera.lookAt(x, y, z);
    return moving;
  }

  stepColors(dt) {
    if (!this.fading) return false;
    const k = still() ? 1 : 1 - Math.exp(-dt * 16);
    let left = 0;
    for (let i = 0; i < this.colors.length; i++) {
      const d = this.targetColors[i] - this.colors[i];
      this.colors[i] += d * k; if (Math.abs(d) > left) left = Math.abs(d);
    }
    this.mesh.geometry.attributes.color.needsUpdate = true;
    return this.fading = left > 0.004;
  }

  wake() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(t => this.tick(t)); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  tick(now) {
    this.raf = 0;
    if (!this.visible || document.hidden) { this.last = undefined; return; }
    const dt = Math.min(0.05, this.last === undefined ? 1 / 60 : (now - this.last) / 1000);
    this.last = now;
    if (this.playing && this.motion) { this.time = (this.time + dt * this.speed) % duration(this.motion); this.dirtyPose = true; this.emit(); }
    const moving = this.stepCamera(dt), fading = this.stepColors(dt);
    this.render();
    if (this.playing || moving || fading) this.wake(); else this.last = undefined;
  }
  render() {
    if (this.dirtyPose) { this.apply(); this.dirtyPose = false; }
    this.ghostBlockers();
    this.renderer.render(this.scene, this.camera);
    this.drawAngle();
  }

  /** Fade machine framing that stands between the camera and the athlete. */
  ghostBlockers() {
    const J = this.solved?.joints;
    if (!J) return;
    const c = lerp(J.pelvis, J.head, 0.5), e = this.camera.position.toArray();
    const view = norm(sub(c, e)), reach = Math.hypot(...sub(c, e));
    this.gear.children.forEach((mesh, i) => {
      const part = this.parts[i];
      if (!part || !/^(frame|stack)$/.test(part.m)) return;
      const d = sub(mesh.position.toArray(), e);
      const depth = d[0] * view[0] + d[1] * view[1] + d[2] * view[2];
      const off = sub(d, mul(view, depth));
      const blocks = depth < reach - 0.3 && Math.hypot(off[0], off[2]) < 0.45 * depth / reach;
      mesh.material = blocks ? this.mats[`${part.m}Ghost`] : this.mats[part.m];
    });
  }

  drawAngle() {
    const spec = this.motion?.angle;
    this.arc?.geometry.dispose(); this.arc && this.scene.remove(this.arc); this.arc = null;
    this.tag.hidden = !(spec && this.show.angle);
    if (this.tag.hidden || !this.solved) return;
    const [an, bn, cn] = spec, J = this.solved.joints, b = J[bn];
    const a = this.motion.abduction ? add(b, [0, -1, 0]) : J[an];
    const u = norm(sub(a, b)), v = norm(sub(J[cn], b)), theta = angle(u, v);
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, s = Math.sin(theta) || 1;
      const d = add(mul(u, Math.sin((1 - t) * theta) / s), mul(v, Math.sin(t * theta) / s));
      pts.push(new THREE.Vector3().fromArray(add(b, mul(d, 0.14))));
    }
    if (theta > 0.08 && theta < 3.05) {
      this.arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.0055, 6), this.mats.path);
      this.arc.renderOrder = 7; this.scene.add(this.arc);
    }
    const label = this.motion.abduction ? 'Arm raise' : ({ calf_l: 'Knee', lowerarm_l: 'Elbow', thigh_l: 'Hip', foot_l: 'Ankle', spine_02: 'Trunk', upperarm_l: 'Shoulder', pelvis: 'Hips' }[bn] || 'Angle');
    const p = pts[10].clone().project(this.camera);
    this.tag.textContent = `${label} ${Math.round(theta / RAD)}°`;
    this.tag.style.transform = `translate(${(p.x + 1) / 2 * this.el.clientWidth}px, ${(1 - p.y) / 2 * this.el.clientHeight}px)`;
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.fit();
    Object.assign(this.cam, this.goal);
    this.wake();
  }

  bind() {
    const c = this.canvas, pointers = new Map();
    let start, pinch, moved = 0;
    c.addEventListener('pointerdown', e => {
      pointers.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId);
      start = [e.clientX, e.clientY]; moved = 0; pinch = null; this.dragging = true;
      Object.assign(this.goal, this.cam);
    });
    c.addEventListener('pointermove', e => {
      const prev = pointers.get(e.pointerId);
      if (!prev) { if (this.isMap && e.pointerType === 'mouse') this.hoverAt(e); return; }
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.zoomBy(d / pinch);
        pinch = d; moved = 99; return;
      }
      moved = Math.max(moved, Math.hypot(e.clientX - start[0], e.clientY - start[1]));
      this.orbit(-(e.clientX - prev[0]) * 0.45, e.pointerType === 'mouse' ? (e.clientY - prev[1]) * 0.3 : 0);
    });
    const end = e => {
      if (!pointers.delete(e.pointerId)) return;
      this.dragging = pointers.size > 0; pinch = null;
      if (e.type === 'pointerup' && moved < 6 && this.isMap) { const m = this.muscleAt(e); if (m) this.onPick?.(m); }
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => this.isMap && this.highlight.hover.length && this.paint(this.highlight.primary, this.highlight.secondary));
    c.addEventListener('wheel', e => {   // plain scrolling stays with the page
      if (!e.ctrlKey && !e.metaKey && !document.fullscreenElement) return;
      e.preventDefault(); this.zoomBy(Math.exp(-e.deltaY * 0.004));
    }, { passive: false });
    c.addEventListener('keydown', e => {
      const act = { ArrowLeft: () => this.orbit(15, 0), ArrowRight: () => this.orbit(-15, 0), ArrowUp: () => this.orbit(0, 8), ArrowDown: () => this.orbit(0, -8),
        '+': () => this.zoomBy(1.12), '=': () => this.zoomBy(1.12), '-': () => this.zoomBy(0.89), 0: () => this.reset() }[e.key];
      if (act) { e.preventDefault(); act(); }
    });
  }

  muscleAt(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ray ||= new THREE.Raycaster();
    this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), this.camera);
    this.scene.updateMatrixWorld(); this.mesh.skeleton.update();
    this.mesh.computeBoundingSphere(); this.mesh.computeBoundingBox();
    const hit = this.ray.intersectObject(this.mesh)[0];
    if (!hit) return null;
    const id = [hit.face.a, hit.face.b, hit.face.c].filter(v => this.body.strength[v] > 60).map(v => this.body.region[v]).find(Boolean);
    return id ? this.body.meta.regions[id] : null;
  }
  hoverAt(e) {
    if (this.hoverWait) return;
    this.hoverWait = requestAnimationFrame(() => {
      this.hoverWait = 0;
      if (this.dead) return;
      const m = this.muscleAt(e);
      this.canvas.style.cursor = m ? 'pointer' : 'grab';
      const group = m ? this.groupOf?.(m) || [m] : [];
      if (group.join() !== this.highlight.hover.join()) this.paint(this.highlight.primary, this.highlight.secondary, group);
    });
  }

  /** Render one frame into an image (used for posters). */
  async still(type = 'image/webp', quality = 0.82) {
    Object.assign(this.cam, this.goal); this.colors.set(this.targetColors); this.mesh.geometry.attributes.color.needsUpdate = true;
    this.stepCamera(1); this.render();
    return new Promise(done => this.canvas.toBlob(done, type, quality));
  }

  dispose() {
    this.dead = true; this.stop(); cancelAnimationFrame(this.hoverWait);
    this.ro.disconnect(); this.io.disconnect(); document.removeEventListener('visibilitychange', this.onVisibility);
    this.scene.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => m?.dispose()); });
    Object.values(this.geo).forEach(g => g.dispose()); Object.values(this.mats).forEach(m => m.dispose());
    this.mesh.skeleton.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss();
    this.canvas.remove(); this.tag.remove();
  }
}
