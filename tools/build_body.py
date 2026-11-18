#!/usr/bin/env python3
"""Build assets/body/{body.bin,body.json} from the CC0 MakeHuman sources in tools/source.

Run:  python3 -I tools/build_body.py
Output is deterministic. Needs numpy (build time only; the site has no build step).
"""
import gzip, json, pathlib
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'tools' / 'source', ROOT / 'assets' / 'body'

# Athletic adult male: MakeHuman macro shapes, blended.
TARGETS = {
    'caucasian-male-young': 1.0,
    'universal-male-young-maxmuscle-averageweight': 0.62,
    'universal-male-young-maxmuscle-minweight': 0.22,
}

verts, faces, group, joint_verts = [], [], None, {}
for line in (SRC / 'base.obj').read_text().splitlines():
    if line.startswith('v '):
        verts.append([float(v) for v in line.split()[1:4]])
    elif line.startswith('g '):
        group = line[2:].strip()
    elif line.startswith('f '):
        ids = [int(p.split('/')[0]) - 1 for p in line.split()[1:]]
        if group == 'body':
            faces.append(ids)
        else:
            joint_verts.setdefault(group, set()).update(ids)
verts = np.array(verts)

for name, weight in TARGETS.items():
    with gzip.open(SRC / f'{name}.target.gz', 'rt') as fh:
        for line in fh:
            p = line.split()
            if len(p) == 4 and not line.startswith('#'):
                verts[int(p[0])] += weight * np.array([float(p[1]), float(p[2]), float(p[3])])

body_ids = sorted({i for f in faces for i in f})
index = {old: new for new, old in enumerate(body_ids)}
floor = verts[body_ids, 1].min()
verts = (verts - [0, floor, 0]) * 0.1          # decimetres -> metres, feet on y=0
pos = verts[body_ids].copy()

rig = json.loads((SRC / 'rig.game_engine.json').read_text())
rig = rig.get('bones', rig)

def joint(spec):
    if spec['strategy'] == 'CUBE':
        return verts[sorted(joint_verts[spec['cube_name']])].mean(0)
    return verts[spec['vertex_indices']].mean(0)

bones = {n: {'parent': b['parent'] or None, 'head': joint(b['head']), 'tail': joint(b['tail'])}
         for n, b in rig.items()}

weights = json.loads((SRC / 'weights.game_engine.json').read_text())['weights']
W = {n: np.zeros(len(body_ids)) for n in bones}
for bone, pairs in weights.items():
    for v, w in pairs:
        if v in index:
            W[bone][index[v]] += w

def along(bone):
    h, t = bones[bone]['head'], bones[bone]['tail']
    d = t - h
    return (pos - h) @ d / (d @ d)

# Twist helpers: spread axial rotation along a segment so wrists and shoulders do not pinch.
for side in 'lr':
    for seg in ('lowerarm', 'upperarm'):
        bone, twist = f'{seg}_{side}', f'{seg}_twist_{side}'
        t = np.clip(along(bone), 0, 1)
        share = t ** 1.2 if seg == 'lowerarm' else np.clip(1 - t * 1.6, 0, 1)
        W[twist] = W[bone] * share
        W[bone] = W[bone] * (1 - share)
        bones[twist] = dict(bones[bone], parent=bone if seg == 'lowerarm' else bones[bone]['parent'])

order = []
def visit(name):
    if name in order:
        return
    if bones[name]['parent']:
        visit(bones[name]['parent'])
    order.append(name)
for n in sorted(bones):
    visit(n)

M = np.stack([W[n] for n in order], 1)
top = np.argsort(-M, 1)[:, :4]
val = np.take_along_axis(M, top, 1)
total = val.sum(1, keepdims=True)
missing = total[:, 0] == 0
val[missing] = [1, 0, 0, 0]
top[missing] = order.index('Root')
total[missing] = 1
val = val / total
q = np.round(val * 255).astype(int)
q[:, 0] += 255 - q.sum(1)

tris = []
for f in faces:
    f = [index[i] for i in f]
    for k in range(1, len(f) - 1):
        tris.append([f[0], f[k], f[k + 1]])
tris = np.array(tris)

# Vertex normals (used only to decide which face of the body a muscle sits on).
nrm = np.zeros_like(pos)
fn = np.cross(pos[tris[:, 1]] - pos[tris[:, 0]], pos[tris[:, 2]] - pos[tris[:, 0]])
for k in range(3):
    np.add.at(nrm, tris[:, k], fn)
nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12

REGIONS = ['none', 'chest', 'frontDelts', 'sideDelts', 'rearDelts', 'biceps', 'triceps', 'forearms',
           'abs', 'obliques', 'traps', 'upperBack', 'lats', 'lowerBack', 'glutes', 'quads',
           'hamstrings', 'adductors', 'calves']
R = {n: i for i, n in enumerate(REGIONS)}

H = lambda n: bones[n]['head']
dom = np.array([order[i] for i in top[:, 0]])
x, y, z = pos.T
ax = np.abs(x)
spine = ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01')
spine_z = np.interp(y, [H(n)[1] for n in spine], [H(n)[2] for n in spine])
arm_bone = np.array([d.split('_')[0] in ('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb') for d in dom])
region = np.zeros(len(pos), int)
strength = np.zeros(len(pos))

def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def claim(name, value):
    """Each vertex belongs to the muscle that covers it most strongly."""
    value = np.clip(value, 0, 1)
    better = value > strength
    region[better] = R[name]
    strength[better] = value[better]

def oval(cx, cy, rx, ry, gate, soft=0.22):
    r = np.sqrt(((ax - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)
    return step(1 + soft, 1 - soft, r) * gate

# Trunk. Heights are metres on the 1.75 m body; front/back comes from the surface normal.
trunk = ~arm_bone
front = step(-0.05, 0.35, nrm[:, 2]) * step(-0.02, 0.01, z - spine_z) * trunk
back = step(-0.05, 0.35, -nrm[:, 2]) * step(-0.02, 0.01, spine_z - z) * trunk
seam = step(0.004, 0.014, ax)                                   # midline groove
claim('chest', oval(0.085, 1.318, 0.098, 0.068, front) * seam)
claim('abs', oval(0.0, 1.11, 0.078, 0.150, front, 0.16) * (0.45 + 0.55 * step(0.003, 0.012, ax)))
claim('obliques', oval(0.124, 1.105, 0.046, 0.135, trunk * step(-0.55, -0.1, nrm[:, 2])))
claim('upperBack', oval(0.052, 1.305, 0.068, 0.082, back) * seam)
claim('lats', oval(0.112, 1.215, 0.072, 0.135, back))
claim('lowerBack', oval(0.040, 1.075, 0.042, 0.095, back) * seam)
half = np.interp(y, [1.30, 1.40, 1.46, 1.56], [0.012, 0.115, 0.085, 0.035])
claim('traps', step(1.25, 0.8, ax / half) * step(1.28, 1.33, y) * step(1.60, 1.55, y) * back)
claim('glutes', oval(0.078, 0.925, 0.092, 0.092, trunk * step(0.0, 0.35, -nrm[:, 2])) * (0.5 + 0.5 * step(0.003, 0.014, ax)))

for s, sg in (('l', 1), ('r', -1)):
    side = sg * x > 0
    sh, el, wr = H(f'upperarm_{s}'), H(f'lowerarm_{s}'), H(f'hand_{s}')
    length = np.linalg.norm(el - sh)
    axis = (el - sh) / length
    fore = (wr - el) / np.linalg.norm(wr - el)
    flexor = fore - axis * (fore @ axis)          # the side the elbow folds toward
    flexor /= np.linalg.norm(flexor)
    t = (pos - sh) @ axis / length
    radial = pos - sh - np.outer(t * length, axis)
    around = radial @ flexor / (np.linalg.norm(radial, axis=1) + 1e-9)
    upper = np.array([d in (f'upperarm_{s}', f'upperarm_twist_{s}') for d in dom])
    shoulder = np.array([d in (f'upperarm_{s}', f'upperarm_twist_{s}', f'clavicle_{s}') for d in dom]) & side

    centre = sh + axis * 0.035 + np.array([sg * 0.012, 0.008, 0])
    reach = np.linalg.norm(pos - centre, axis=1)
    cap = step(0.132, 0.094, reach) * shoulder
    rel = pos - centre
    fz = rel[:, 2] / (np.linalg.norm(rel, axis=1) + 1e-9)
    claim('frontDelts', cap * step(0.30, 0.55, fz))
    claim('rearDelts', cap * step(0.30, 0.55, -fz))
    claim('sideDelts', cap * step(0.75, 0.45, np.abs(fz)))
    claim('biceps', upper * step(0.22, 0.34, t) * step(1.02, 0.9, t) * step(-0.05, 0.35, around))
    claim('triceps', upper * step(0.20, 0.34, t) * step(1.02, 0.9, t) * step(-0.05, 0.35, -around))
    ft = along(f'lowerarm_{s}')
    lower = np.array([d in (f'lowerarm_{s}', f'lowerarm_twist_{s}') for d in dom])
    claim('forearms', lower * step(0.0, 0.12, ft) * step(0.86, 0.66, ft))

    hip, knee, ankle = H(f'thigh_{s}'), H(f'calf_{s}'), H(f'foot_{s}')
    tt = along(f'thigh_{s}')
    thigh = (dom == f'thigh_{s}') | ((dom == 'pelvis') & side & (y < hip[1] - 0.04))
    nz = nrm[:, 2]
    inward = -sg * nrm[:, 0]
    claim('adductors', thigh * step(0.45, 0.75, inward) * step(0.08, 0.2, tt) * step(0.68, 0.52, tt))
    claim('quads', thigh * step(0.06, 0.2, tt) * step(0.95, 0.86, tt) * step(-0.25, 0.2, nz))
    claim('hamstrings', thigh * step(0.16, 0.3, tt) * step(0.95, 0.84, tt) * step(-0.05, 0.4, -nz))
    ct = along(f'calf_{s}')
    claim('calves', (dom == f'calf_{s}') * step(0.02, 0.14, ct) * step(0.68, 0.48, ct) * step(-0.25, 0.2, -nz))

# Training shorts: crisp waistband and hem.
leg_t = np.where(x >= 0, along('thigh_l'), along('thigh_r'))
waist = H('thigh_l')[1] + 0.082
cloth = step(waist + 0.008, waist - 0.008, y) * step(0.425, 0.385, leg_t) * ~arm_bone
region[strength < 0.02] = 0

OUT.mkdir(parents=True, exist_ok=True)
chunks, meta = [], {}
offset = 0
for key, arr in (('position', pos.astype('<f4')), ('index', tris.astype('<u2')),
                 ('skinIndex', top.astype('u1')), ('skinWeight', q.astype('u1')),
                 ('region', region.astype('u1')),
                 ('strength', np.round(strength * 255).astype('u1')), ('cloth', np.round(cloth * 255).astype('u1'))):
    raw = arr.tobytes()
    meta[key] = [offset, arr.size]
    pad = (-len(raw)) % 4
    chunks.append(raw + b'\0' * pad)
    offset += len(raw) + pad
(OUT / 'body.bin').write_bytes(b''.join(chunks))
rnd = lambda v: [round(float(a), 5) for a in v]
(OUT / 'body.json').write_text(json.dumps({
    'license': 'CC0-1.0', 'source': 'MakeHuman / MPFB2 base mesh, game_engine rig and weights',
    'regions': REGIONS, 'layout': meta,
    'bones': [{'name': n, 'parent': bones[n]['parent'], 'head': rnd(bones[n]['head']), 'tail': rnd(bones[n]['tail'])}
              for n in order],
}, separators=(',', ':')))
print('verts', len(pos), 'tris', len(tris), 'bytes', offset, 'height', round(float(pos[:, 1].max()), 3))
for n in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l',
          'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'middle_01_l', 'index_01_l', 'pinky_01_l', 'thumb_01_l'):
    print(n, rnd(bones[n]['head']), rnd(bones[n]['tail']))
