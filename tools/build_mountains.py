# Montañas del mod (135 instancias, 21 mallas) -> app/models/MT_*.bin + mountains.json (posición en unidades del mod)
import json, os, sys, struct, base64, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from render_units import load_obj, G
from PIL import Image
OUT = '/home/claude/wotr/app/models'
d = json.load(open('/home/claude/gda2/34e9c98b-3110784590/1518887040.json'))
inst = []
def walk(o):
    if isinstance(o, dict):
        if o.get('Nickname') == 'Montaña' and o.get('CustomMesh'):
            t = o['Transform']; u = o['CustomMesh']['MeshURL']
            inst.append((u, t['posX'], t['posZ'], t['rotY'], t['scaleX']))
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
walk(d)
def fname(u): return ''.join(c for c in u if c.isalnum()) + '.obj'
heights = {}
for u in sorted({i[0] for i in inst}):
    k = 'MT_' + u.split('/')[-1]
    V, T, F = load_obj(f'{G}/models/{fname(u)}')
    idx = {}; P = []; U = []; tri = []
    for f in F:
        for (vi, ti) in f:
            kk = (vi, ti)
            if kk not in idx: idx[kk] = len(P); P.append(V[vi]); U.append(T[ti] if ti >= 0 else (0, 0))
        tri.append([idx[(f[0][0], f[0][1])], idx[(f[1][0], f[1][1])], idx[(f[2][0], f[2][1])]])
    P = np.array(P, np.float64); U = np.array(U, np.float64); tri = np.array(tri)
    P[:, [0, 2]] -= (P[:, [0, 2]].min(0) + P[:, [0, 2]].max(0)) / 2; P[:, 1] -= P[:, 1].min(); hh = P[:, 1].max(); P /= hh; heights[k] = float(hh)
    U[:, 1] = 1 - U[:, 1]
    fn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    key = np.round(P, 4); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1)
    acc = np.zeros((inv.max() + 1, 3))
    for j in range(3): np.add.at(acc, inv[tri[:, j]], fn)
    N = acc[inv]; ln = np.linalg.norm(N, axis=1, keepdims=True); N = np.where(ln > 1e-12, N / np.maximum(ln, 1e-12), [0, 1, 0])
    bmin = P.min(0); bmax = P.max(0); umin = U.min(0); umax = U.max(0)
    q = lambda a, lo, hi: np.round((a - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype(np.uint16)
    buf = np.zeros(len(P), dtype=[('p', '<u2', 3), ('pp', '<u2'), ('n', 'i1', 3), ('np', 'i1'), ('u', '<u2', 2)])
    buf['p'] = np.stack([q(P[:, i], bmin[i], bmax[i]) for i in range(3)], 1)
    buf['n'] = np.round(N * 127).astype(np.int8); buf['u'] = np.stack([q(U[:, i], umin[i], umax[i]) for i in range(2)], 1)
    data = struct.pack('<II6f4f', len(P), len(tri) * 3, *bmin, *bmax, *umin, *umax) + buf.tobytes() + tri.astype('<u2').tobytes()
    open(f'{OUT}/{k}.bin', 'wb').write(data); open(f'{OUT}/{k}.b64.txt', 'w').write(base64.b64encode(data).decode())
    print(k, len(P), len(tri))
im = Image.open(f'{G}/images1/httpiimgurcomdws1x76png.png').convert('RGB'); im.thumbnail((512, 512)); im.save(f'{OUT}/MT.jpg', quality=84)
json.dump({'h': heights, 'items': [{'k': 'MT_' + u.split('/')[-1], 'x': round(x, 3), 'z': round(z, 3), 'yaw': round(ry, 1), 's': round(s, 3)} for (u, x, z, ry, s) in inst]}, open(f'{OUT}/mountains.json', 'w'))
print(len(inst))
