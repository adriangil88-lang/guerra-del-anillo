# Convierte las mallas OBJ + texturas del mod (cacheadas) en binarios compactos para el visor WebGL.
# .bin: cabecera 48 B (u32 nv, u32 ni, f32 bmin[3], bmax[3], uvmin[2], uvmax[2]) + vértices de 16 B
# (pos u16x3 norm. + pad, normal i8x3 + pad, uv u16x2 norm.) + índices u16.  Altura normalizada a 1, pies en y=0, centrado en XZ.
import numpy as np, os, sys, json, struct, shutil
sys.path.insert(0, os.path.dirname(__file__))
from render_units import MAP, G, load_obj
from PIL import Image
OUT='/home/claude/wotr/app/models'; os.makedirs(OUT,exist_ok=True)
def tex_path(t):
    for d in ('images1','images2'):
        if os.path.exists(f'{G}/{d}/{t}'): return f'{G}/{d}/{t}'
man={}
for k,(n,o,t) in MAP.items():
    po=f'{G}/models/{o}'; pt=tex_path(t)
    if not os.path.exists(po) or not pt: print('FALTA',k); continue
    V,T,F=load_obj(po)
    # vértices únicos (pos,uv)
    idx={}; P=[];U=[];tri=[]
    for f in F:
        for (vi,ti) in f:
            kk=(vi,ti)
            if kk not in idx: idx[kk]=len(P); P.append(V[vi]); U.append(T[ti] if ti>=0 else (0,0))
        tri.append([idx[(f[0][0],f[0][1])],idx[(f[1][0],f[1][1])],idx[(f[2][0],f[2][1])]])
    P=np.array(P,np.float64); U=np.array(U,np.float64); tri=np.array(tri)
    P[:,[0,2]]-=(P[:,[0,2]].min(0)+P[:,[0,2]].max(0))/2; P[:,1]-=P[:,1].min(); P/=P[:,1].max()
    U[:,1]=1-U[:,1]
    # normales suaves por posición
    fn=np.cross(P[tri[:,1]]-P[tri[:,0]],P[tri[:,2]]-P[tri[:,0]]); N=np.zeros_like(P)
    # acumular por posición geométrica (redondeada) para suavizar costuras
    key=np.round(P,4); _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.reshape(-1)
    acc=np.zeros((inv.max()+1,3))
    for j in range(3): np.add.at(acc,inv[tri[:,j]],fn)
    N=acc[inv]; ln=np.linalg.norm(N,axis=1,keepdims=True); N=np.where(ln>1e-12,N/np.maximum(ln,1e-12),[0,1,0])
    bmin=P.min(0); bmax=P.max(0); umin=U.min(0); umax=U.max(0)
    q=lambda a,lo,hi:np.round((a-lo)/np.maximum(hi-lo,1e-9)*65535).astype(np.uint16)
    buf=np.zeros(len(P),dtype=[('p','<u2',3),('pp','<u2'),('n','i1',3),('np','i1'),('u','<u2',2)])
    buf['p']=np.stack([q(P[:,i],bmin[i],bmax[i]) for i in range(3)],1)
    buf['n']=np.round(N*127).astype(np.int8); buf['u']=np.stack([q(U[:,i],umin[i],umax[i]) for i in range(2)],1)
    fn_=k.replace(' ','_')
    with open(f'{OUT}/{fn_}.bin','wb') as fh:
        fh.write(struct.pack('<II6f4f',len(P),len(tri)*3,*bmin,*bmax,*umin,*umax)); fh.write(buf.tobytes()); fh.write(tri.astype('<u2').tobytes())
    im=Image.open(pt).convert('RGB'); im.thumbnail((768,768),Image.LANCZOS); im.save(f'{OUT}/{fn_}.jpg',quality=84)
    man[fn_]={'yaw':-45 if k=='C_Gandalf el Gris' else 0}
    print('ok',k,len(P),len(tri))
# arte de estandartes de líderes de la Sombra
sys.path.insert(0,'/home/claude/wotr/tools')
import render_leaders as RL
for k,(a,src,crop,col) in RL.L.items():
    arr=RL.card_banner(src,crop); Image.fromarray((arr*255).astype(np.uint8)).save(f'{OUT}/banner_{k}.jpg',quality=88)
json.dump(man,open(f'{OUT}/models.json','w'))

import glob,base64
for f in glob.glob(OUT+'/*.bin'): open(f[:-4]+'.b64.txt','w').write(base64.b64encode(open(f,'rb').read()).decode())
