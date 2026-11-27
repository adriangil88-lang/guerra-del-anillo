# Siervos de la Sombra (modelos del mod) -> app/models/M_*.bin|b64.txt|jpg
import os, sys, struct, base64, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from render_units import load_obj, G
from PIL import Image
OUT = '/home/claude/wotr/app/models'
S = lambda h: [f for f in os.listdir(G + '/models') if f.endswith(h + '.obj')][0]
T = lambda h: [d + '/' + f for d in ('images1', 'images2') for f in os.listdir(f'{G}/{d}') if h in f][0]
MIN = {'M_saruman': ('920EB5674AED4B5E71C2EC03A4D93E42CCD1', '8A82B735F786DAA219D71C4C0EBB99E64346FF1B'),
       'M_rey': ('69730C0FBF753B0E8B0B4A5543A984B68B9C', '3B69E5993F66DFBEAF5A49AA3B3ADAAF4FFF2511'),
       'M_boca': ('F6A771161FF4A5E7389EEA1B2DBEDB7B5A12', '73C087CD3D758A0E922AEC5E16EBC09214BB2CC9')}
for k, (o, t) in MIN.items():
    V, T_, F = load_obj(f'{G}/models/{S(o)}')
    idx = {}; P = []; U = []; tri = []
    for f in F:
        for (vi, ti) in f:
            kk = (vi, ti)
            if kk not in idx: idx[kk] = len(P); P.append(V[vi]); U.append(T_[ti] if ti >= 0 else (0, 0))
        tri.append([idx[(f[0][0], f[0][1])], idx[(f[1][0], f[1][1])], idx[(f[2][0], f[2][1])]])
    P = np.array(P, np.float64); U = np.array(U, np.float64); tri = np.array(tri)
    P[:, [0, 2]] -= (P[:, [0, 2]].min(0) + P[:, [0, 2]].max(0)) / 2; P[:, 1] -= P[:, 1].min(); P /= P[:, 1].max(); U[:, 1] = 1 - U[:, 1]
    fn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    _, inv = np.unique(np.round(P, 4), axis=0, return_inverse=True); inv = inv.reshape(-1); acc = np.zeros((inv.max() + 1, 3))
    for j in range(3): np.add.at(acc, inv[tri[:, j]], fn)
    N = acc[inv]; ln = np.linalg.norm(N, axis=1, keepdims=True); N = np.where(ln > 1e-12, N / np.maximum(ln, 1e-12), [0, 1, 0])
    bmin = P.min(0); bmax = P.max(0); umin = U.min(0); umax = U.max(0)
    q = lambda a, lo, hi: np.round((a - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype(np.uint16)
    buf = np.zeros(len(P), dtype=[('p', '<u2', 3), ('pp', '<u2'), ('n', 'i1', 3), ('np', 'i1'), ('u', '<u2', 2)])
    buf['p'] = np.stack([q(P[:, i], bmin[i], bmax[i]) for i in range(3)], 1)
    buf['n'] = np.round(N * 127).astype(np.int8); buf['u'] = np.stack([q(U[:, i], umin[i], umax[i]) for i in range(2)], 1)
    data = struct.pack('<II6f4f', len(P), len(tri) * 3, *bmin, *bmax, *umin, *umax) + buf.tobytes() + tri.astype('<u2').tobytes()
    open(f'{OUT}/{k}.bin', 'wb').write(data); open(f'{OUT}/{k}.b64.txt', 'w').write(base64.b64encode(data).decode())
    im = Image.open(f'{G}/{T(t)}').convert('RGB'); im.thumbnail((768, 768)); im.save(f'{OUT}/{k}.jpg', quality=84); print(k, len(P), len(tri))
