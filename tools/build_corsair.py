# Barco corsario (bundle Unity con ~15 mallas/texturas) -> app/models/F_corsair.bin/jpg (atlas 4x4 de 512)
import os,sys,struct,base64,numpy as np
sys.path.insert(0,os.path.join(os.path.dirname(__file__),'unity'))
from unityfs import load
from ser import parse,R
from mesh import read_mesh
from dxt import decode
from PIL import Image
OUT=sys.argv[2] if len(sys.argv)>2 else '/home/claude/wotr/app/models'; TILE=int(sys.argv[1]) if len(sys.argv)>1 else 512
f=[x for x in os.listdir('/home/claude/gda4/a') if x.endswith('C74F.unity3d')][0]
d=load('/home/claude/gda4/a/'+f); b=d[[n for n in d if not n.endswith('.resource')][0]]; objs=parse(b)[2]
tex={};meshes={}
for pid,off,sz,cid in objs:
    raw=b[off:off+sz]
    if cid==28:
        r=R(raw);nm=r.string();w=r.i32();h=r.i32();cis=r.i32();fmt=r.i32();r.i32()
        try:
            pos=raw.find(cis.to_bytes(4,'little'),r.p); tex[nm]=decode(raw[pos+4:pos+4+cis],w,h,fmt)[::-1]
        except Exception as e: print('tex fail',nm,fmt,e)
    if cid==43:
        name,subs,idx,out,comp=read_mesh(raw); meshes[name]=(out,subs,idx)
print(list(tex),list(meshes))
SOLID={'M_0041_Chocolate':(110,70,40),'_Burnt_Umber_1':(90,55,30),'M_0136_Charcoal':(40,40,44),'M_0043_SaddleBrown':(110,70,35),'Color_A01':(70,60,50),'Default':(60,50,45)}
TEXMAP={'tx_sail':'tx_sail2','tx_maszty':'tx_maszty','tx_belki':'tx_belki','tx_belka_jasna':'wood_darkgrain','tx_jasne_deski':'wood_darkgrain','tx_deska_kadluba':'wood_darkgrain','tx_kabestan':'tx_kabestan','tx_poklad':'tx_poklad','Wood_Bamboo_Medium':'Wood_Bamboo_Medium'}
names=[n for n in meshes if n!='basetex']
atlas=Image.new('RGB',(4*TILE,4*TILE),(60,50,45)); tiles={}
for i,n in enumerate(names):
    t=TEXMAP.get(n)
    if t in tex: im=Image.fromarray(np.asarray(tex[t])[...,:3].astype(np.uint8)).resize((TILE,TILE))
    else: im=Image.new('RGB',(TILE,TILE),SOLID.get(n,(70,60,50)))
    atlas.paste(im,((i%4)*TILE,(i//4)*TILE)); tiles[n]=i
P=[];U=[];N=[];tri=[];base=0
for n in names:
    out,subs,idx=meshes[n]; p=out[0][:,:3].astype(np.float64); nn=out[1][:,:3] if 1 in out else np.tile([0,1,0],(len(p),1)); uv=out[3][:,:2].astype(np.float64) if 3 in out else np.zeros((len(p),2))
    t=np.concatenate([idx[fb//2:fb//2+ic].reshape(-1,3) for fb,ic,*_ in subs]).astype(np.int64)
    i=tiles[n]; ox,oy=(i%4)/4,(i//4)/4
    # UV: por triángulo, llevar al rango [0,1) y comprimir al tile (con margen)
    nv=[];nu=[];nt=[]
    for tr in t:
        u3=uv[tr]; fl=np.floor(u3.min(0)); u3=u3-fl; u3=np.clip(u3,0,1)
        for k in range(3): nv.append(p[tr[k]]);nu.append([ox+0.002+u3[k][0]*(0.25-0.004),oy+0.002+u3[k][1]*(0.25-0.004)]);N.append(nn[tr[k]])
        nt.append([base,base+1,base+2]);base+=3
    P+=nv;U+=nu;tri+=nt
P=np.array(P);U=np.array(U);N=np.array(N);tri=np.array(tri)
print('bbox',P.min(0),P.max(0))

P[:,[0,2]]-=(P[:,[0,2]].min(0)+P[:,[0,2]].max(0))/2; P[:,1]-=P[:,1].min(); P/=P[:,1].max()
ln=np.linalg.norm(N,axis=1,keepdims=True); N=np.where(ln>1e-9,N/np.maximum(ln,1e-9),[0,1,0])
Uu=U.copy(); Uu[:,1]=1-Uu[:,1]
bmin=P.min(0);bmax=P.max(0);umin=Uu.min(0);umax=Uu.max(0)
q=lambda a,lo,hi:np.round((a-lo)/np.maximum(hi-lo,1e-9)*65535).astype(np.uint16)
buf=np.zeros(len(P),dtype=[('p','<u2',3),('pp','<u2'),('n','i1',3),('np','i1'),('u','<u2',2)])
buf['p']=np.stack([q(P[:,i],bmin[i],bmax[i]) for i in range(3)],1);buf['n']=np.round(N*127).astype(np.int8);buf['u']=np.stack([q(Uu[:,i],umin[i],umax[i]) for i in range(2)],1)
os.makedirs(OUT,exist_ok=True)
open(f'{OUT}/F_corsair.bin','wb').write(struct.pack('<II6f4f',len(P),len(tri)*3,*bmin,*bmax,*umin,*umax)+buf.tobytes()+tri.astype('<u2').tobytes())
atlas.save(f'{OUT}/F_corsair.jpg',quality=88); print('ok corsair',len(P),len(tri))
