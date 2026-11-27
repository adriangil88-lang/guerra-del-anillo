# Bandejas de dados / peana del mod (.unity3d, Unity 5.6) -> app/models/T_*.bin|b64.txt|jpg + trays.json (medidas reales)
import os, sys, struct, base64, json, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'unity'))
from unityfs import load
from ser import parse, R
from mesh import read_mesh
from dxt import decode
from PIL import Image
G = '/home/claude/gda/bundles/'; OUT = '/home/claude/wotr/app/models'
SRC = {'war': ('dicetray', {'Tray': 100, 'DiceArea': 100}), 'uboat': ('dasboot', {'Tray_Uboat': 1, 'DiceArea_Uboat': 1}), 'bottom': ('armybottom', {'Bottom': 100})}
meta = {}
def bundle(key):
    f = [x for x in os.listdir(G) if key in x][0]; d = load(G + f); k = [n for n in d if not n.endswith('.resource')][0]; b = d[k]; return b, parse(b)[2]
def write_bin(name, P, U, N, tri, scale):
    P = P * scale; ymin = float(P[:, 1].min()); H = max(0.5, float(P[:, 1].max() - ymin)); hw = float(np.abs(P[:, [0, 2]]).max())
    P = P.copy(); P[:, 1] -= ymin; P /= H; U = U.copy(); U[:, 1] = 1 - U[:, 1]
    bmin = P.min(0); bmax = P.max(0); umin = U.min(0); umax = U.max(0)
    q = lambda a, lo, hi: np.round((a - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype(np.uint16)
    buf = np.zeros(len(P), dtype=[('p', '<u2', 3), ('pp', '<u2'), ('n', 'i1', 3), ('np', 'i1'), ('u', '<u2', 2)])
    buf['p'] = np.stack([q(P[:, i], bmin[i], bmax[i]) for i in range(3)], 1); buf['n'] = np.round(N * 127).astype(np.int8); buf['u'] = np.stack([q(U[:, i], umin[i], umax[i]) for i in range(2)], 1)
    data = struct.pack('<II6f4f', len(P), len(tri) * 3, *bmin, *bmax, *umin, *umax) + buf.tobytes() + tri.astype('<u2').tobytes()
    open(f'{OUT}/{name}.bin', 'wb').write(data); open(f'{OUT}/{name}.b64.txt', 'w').write(base64.b64encode(data).decode())
    meta[name] = {'H': H, 'ymin': ymin, 'hw': hw}
TEX = {'T_war_Tray': 'War_Tray_Albedo', 'T_war_DiceArea': 'War_DiceArea_Albedo', 'T_uboat_Tray_Uboat': 'Full_Tray_Uboat_Albedo', 'T_uboat_DiceArea_Uboat': 'Full_DiceArea_Uboat_Albedo', 'T_bottom_Bottom': 'Bottom_Albedo'}
for tag, (key, ms) in SRC.items():
    b, objs = bundle(key); texs = {}
    for pid, off, sz, cid in objs:
        if cid == 28:
            raw = b[off:off + sz]; r = R(raw); nm = r.string(); w = r.i32(); h = r.i32(); cis = r.i32(); fmt = r.i32(); r.i32()
            if 'Albedo' in nm and fmt in (10, 12): pos = raw.find(cis.to_bytes(4, 'little'), r.p); texs[nm] = decode(raw[pos + 4:pos + 4 + cis], w, h, fmt)[::-1]
        if cid == 43:
            name, subs, idx, out, comp = read_mesh(b[off:off + sz])
            if name not in ms: continue
            P = out[0][:, :3].astype(np.float64); N = out[1][:, :3] if 1 in out else np.tile([0, 1, 0], (len(P), 1)); U = out[3][:, :2].astype(np.float64)
            if tag in ('war', 'bottom'): P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)  # malla exportada tumbada (rotX -90 en Unity)
            tri = np.concatenate([idx[fb // 2:fb // 2 + ic].reshape(-1, 3) for fb, ic, *_ in subs]).astype(np.int64)
            n = np.linalg.norm(N, axis=1, keepdims=True); N = np.where(n > 1e-9, N / np.maximum(n, 1e-9), [0, 1, 0])
            write_bin(f'T_{tag}_{name}', P, U, N, tri, ms[name]); print(tag, name, len(P))
    for t, img in texs.items():
        for mk, tk in TEX.items():
            pass
    # asignar textura por nombre de malla
    for name in ms:
        cand = [t for t in texs if ('DiceArea' in t) == ('DiceArea' in name)]
        if tag == 'bottom': cand = list(texs)
        if cand:
            im = Image.fromarray(texs[cand[0]][..., :3], 'RGB'); im.thumbnail((1024, 1024)); im.save(f'{OUT}/T_{tag}_{name}.jpg', quality=85)
json.dump(meta, open(f'{OUT}/trays.json', 'w')); print(meta)
