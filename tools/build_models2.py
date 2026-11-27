# Modelos de expansiones (WoME/LoME) desde el mod 1538211623: malla en gda4/b, textura en gda4/d (o c). Uso: python3 build_models2.py [lado_tex=1024]
import json,re,os,sys,struct,numpy as np
sys.path.insert(0,'/home/claude/wotr/tools')
from render_units import load_obj
from PIL import Image
TEX=int(sys.argv[1]) if len(sys.argv)>1 else 1024
OUT=sys.argv[2] if len(sys.argv)>2 else '/home/claude/wotr/app/models'; os.makedirs(OUT,exist_ok=True)
B='/home/claude/gda4/b/'; D='/home/claude/gda4/d/'
key=lambda u:re.sub(r'[^A-Za-z0-9]','',u)
j=json.load(open('/home/claude/gda4/c/1538211623.json'))
cat={}
def walk(o):
    cm=o.get('CustomMesh')
    if cm and cm.get('MeshURL'): cat.setdefault(o.get('Nickname'),[]).append((cm['MeshURL'],cm.get('DiffuseURL'),o.get('Transform',{}).get('scaleY',1)))
    for c in o.get('ContainedObjects',[]): walk(c)
for o in j['ObjectStates']: walk(o)
def findtex(u):
    k=key(u)
    for f in os.listdir(D):
        if key(f.rsplit('.',1)[0])==k: return D+f
    return None
def build(name,mesh,tex):
    V,T,F=load_obj(mesh); idx={};P=[];U=[];tri=[]
    for f in F:
        for (vi,ti) in f:
            kk=(vi,ti)
            if kk not in idx: idx[kk]=len(P);P.append(V[vi]);U.append(T[ti] if ti>=0 else (0,0))
        tri.append([idx[(f[0][0],f[0][1])],idx[(f[1][0],f[1][1])],idx[(f[2][0],f[2][1])]])
    P=np.array(P);U=np.array(U);tri=np.array(tri)
    P[:,[0,2]]-=(P[:,[0,2]].min(0)+P[:,[0,2]].max(0))/2;P[:,1]-=P[:,1].min();P/=P[:,1].max();U[:,1]=1-U[:,1]
    fn=np.cross(P[tri[:,1]]-P[tri[:,0]],P[tri[:,2]]-P[tri[:,0]]);key_=np.round(P,4);_,inv=np.unique(key_,axis=0,return_inverse=True);inv=inv.reshape(-1)
    acc=np.zeros((inv.max()+1,3))
    for k in range(3): np.add.at(acc,inv[tri[:,k]],fn)
    N=acc[inv];ln=np.linalg.norm(N,axis=1,keepdims=True);N=np.where(ln>1e-12,N/np.maximum(ln,1e-12),[0,1,0])
    bmin=P.min(0);bmax=P.max(0);umin=U.min(0);umax=U.max(0)
    q=lambda a,lo,hi:np.round((a-lo)/np.maximum(hi-lo,1e-9)*65535).astype(np.uint16)
    buf=np.zeros(len(P),dtype=[('p','<u2',3),('pp','<u2'),('n','i1',3),('np','i1'),('u','<u2',2)])
    buf['p']=np.stack([q(P[:,i],bmin[i],bmax[i]) for i in range(3)],1);buf['n']=np.round(N*127).astype(np.int8);buf['u']=np.stack([q(U[:,i],umin[i],umax[i]) for i in range(2)],1)
    with open(f'{OUT}/{name}.bin','wb') as fh: fh.write(struct.pack('<II6f4f',len(P),len(tri)*3,*bmin,*bmax,*umin,*umax));fh.write(buf.tobytes());fh.write(tri.astype('<u2').tobytes())
    im=Image.open(tex).convert('RGB');im.thumbnail((TEX,TEX),Image.LANCZOS);im.save(f'{OUT}/{name}.jpg',quality=88)
    print('ok',name,len(P),len(tri),tex.split('/')[-1][-14:])
WANT={'F_eagle':'Eagles','F_dunl':'Dunledings','F_spider':'Spiders','M_balrog':'The Balrog of Moria','M_witch2':'The Witch-king, Chief of the Ringwraiths'}
if __name__=='__main__':
    for nm,nick in WANT.items():
        for (mu,du,sc) in cat[nick]:
            m=B+key(mu)+'.obj'
            if os.path.getsize(m)<20000 or not du: continue
            t=findtex(du)
            if t: build(nm,m,t); break
        else: print('FALTA',nm)
