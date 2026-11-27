# Figuras procedurales (Muertos de Dunharrow, Ent): no hay malla en las fuentes (assets integrados de TTS). Mismo formato .bin+.jpg que build_models2.py
import os,struct,sys,numpy as np
from PIL import Image,ImageFilter
OUT=sys.argv[1] if len(sys.argv)>1 else '/home/claude/wotr/app/models'; os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(7)
def lathe(prof,seg=20,cx=0,cz=0,tilt=None):
    # prof: [(r,y)] de abajo arriba -> malla con UV (u=ángulo, v=y normalizado dentro de la pieza)
    P=[];U=[];T=[]
    n=len(prof)
    for i,(r,y) in enumerate(prof):
        for k in range(seg+1):
            a=2*np.pi*k/seg;P.append([cx+r*np.cos(a),y,cz+r*np.sin(a)]);U.append([k/seg,i/(n-1)])
    for i in range(n-1):
        for k in range(seg):
            a=i*(seg+1)+k;b=a+seg+1;T+=[[a,b,a+1],[a+1,b,b+1]]
    return np.array(P),np.array(U),np.array(T)
def tube(p0,p1,r0,r1,seg=10):
    p0=np.array(p0,float);p1=np.array(p1,float);d=p1-p0;L=np.linalg.norm(d);d/=L
    a=np.array([1,0,0]) if abs(d[0])<.9 else np.array([0,1,0]);u=np.cross(d,a);u/=np.linalg.norm(u);v=np.cross(d,u)
    P=[];U=[];T=[]
    for i,t in enumerate([0,1]):
        c=p0+d*L*t;r=r0*(1-t)+r1*t
        for k in range(seg+1):
            ang=2*np.pi*k/seg;P.append(c+r*(np.cos(ang)*u+np.sin(ang)*v));U.append([k/seg,.2+.6*t])
    for k in range(seg): a=k;b=k+seg+1;T+=[[a,b,a+1],[a+1,b,b+1]]
    return np.array(P),np.array(U),np.array(T)
def sphere(c,r,ru=None,seg=12,v0=.0,v1=1.0):
    prof=[(r*np.sin(np.pi*t),c[1]-r*np.cos(np.pi*t)) for t in np.linspace(0,1,seg)];P,U,T=lathe(prof,seg*2,c[0],c[2]);U[:,1]=v0+U[:,1]*(v1-v0);return P,U,T
def merge(parts):
    P=[];U=[];T=[];o=0
    for p,u,t in parts: P.append(p);U.append(u);T.append(t+o);o+=len(p)
    return np.vstack(P),np.vstack(U),np.vstack(T)
def write(name,P,U,T,tex):
    P=P.copy();P[:,[0,2]]-=(P[:,[0,2]].min(0)+P[:,[0,2]].max(0))/2;P[:,1]-=P[:,1].min();P/=P[:,1].max();U=U.copy();tri=T.astype(int)
    fn=np.cross(P[tri[:,1]]-P[tri[:,0]],P[tri[:,2]]-P[tri[:,0]]);acc=np.zeros((len(P),3))
    for k in range(3): np.add.at(acc,tri[:,k],fn)
    ln=np.linalg.norm(acc,axis=1,keepdims=True);N=np.where(ln>1e-12,acc/np.maximum(ln,1e-12),[0,1,0])
    bmin=P.min(0);bmax=P.max(0);umin=U.min(0);umax=U.max(0)
    q=lambda a,lo,hi:np.round((a-lo)/np.maximum(hi-lo,1e-9)*65535).astype(np.uint16)
    buf=np.zeros(len(P),dtype=[('p','<u2',3),('pp','<u2'),('n','i1',3),('np','i1'),('u','<u2',2)])
    buf['p']=np.stack([q(P[:,i],bmin[i],bmax[i]) for i in range(3)],1);buf['n']=np.round(N*127).astype(np.int8);buf['u']=np.stack([q(U[:,i],umin[i],umax[i]) for i in range(2)],1)
    with open(f'{OUT}/{name}.bin','wb') as fh: fh.write(struct.pack('<II6f4f',len(P),len(tri)*3,*bmin,*bmax,*umin,*umax));fh.write(buf.tobytes());fh.write(tri.astype('<u2').tobytes())
    tex.save(f'{OUT}/{name}.jpg',quality=90);print('ok',name,len(P),len(tri))
def noise(w,h,base,var,scale=6,sm=1.5):
    a=rng.random((h//scale,w//scale));im=Image.fromarray((a*255).astype('uint8')).resize((w,h),Image.BICUBIC).filter(ImageFilter.GaussianBlur(sm))
    a=np.asarray(im)/255.;out=np.zeros((h,w,3))
    for c in range(3): out[...,c]=base[c]+(a-.5)*var
    return out
# --- Muerto de Dunharrow: guerrero espectral con túnica, yelmo y lanza ---
body=[(.0,0),(.34,0),(.30,.12),(.26,.35),(.22,.55),(.24,.70),(.26,.78),(.2,.84),(.1,.86)]
parts=[lathe([(r,y*1.0) for r,y in body],18)]
parts.append(sphere((0,.98,0),.15,v0=.85,v1=1.0))             # cabeza
parts.append(lathe([(.17,.99),(.19,1.06),(.12,1.15),(.0,1.18)],14))   # yelmo
parts.append(tube((.3,.72,0),(.55,.55,.1),.07,.05))            # brazo
parts.append(tube((-.3,.72,0),(-.5,.5,.12),.07,.05))
parts.append(tube((.55,0,.1),(.55,1.5,.1),.025,.02,6))         # lanza
parts.append(lathe([(.0,1.5),(.06,1.5),(.0,1.72)],6,.55,.1))   # punta
P,U,T=merge(parts)
t=noise(256,256,(120,170,150),90)                           # verde espectral
for y in range(256): t[y]*= (.55+.45*(y/255))
Image.fromarray(np.clip(t,0,255).astype('uint8')).save('/tmp/_dead.png')
write('F_deadmen',P,U,T,Image.fromarray(np.clip(t,0,255).astype('uint8')))
# --- Ent: tronco con raíces, brazos-ramas y copa ---
trunk=[(.0,0),(.30,0),(.34,.08),(.22,.18),(.20,.4),(.24,.55),(.22,.7),(.26,.82),(.2,.9),(.1,.94)]
parts=[lathe(trunk,16)]
for a in np.linspace(0,2*np.pi,5,endpoint=False): parts.append(tube((.18*np.cos(a),.2,.18*np.sin(a)),(.42*np.cos(a),0,.42*np.sin(a)),.07,.03,6))  # raíces
parts.append(tube((.22,.65,0),(.55,.5,.1),.07,.04));parts.append(tube((.55,.5,.1),(.7,.75,.12),.04,.02))   # brazos
parts.append(tube((-.22,.65,0),(-.55,.5,-.1),.07,.04));parts.append(tube((-.55,.5,-.1),(-.7,.75,-.12),.04,.02))
for c in [(0,1.02,0),(.22,.96,.1),(-.22,.98,-.08),(.1,1.1,-.15),(-.12,1.08,.14)]: parts.append(sphere(c,.2,v0=.9,v1=1.0))   # copa
P,U,T=merge(parts)
t=noise(256,256,(95,75,50),70,scale=4,sm=1.0);t[int(256*.88):]=noise(256,256-int(256*.88),(60,110,45),60)[:256-int(256*.88)] if False else t[int(256*.88):]
t[int(256*.88):,:,:]=np.array([70,120,48])+(rng.random((256-int(256*.88),256,1))-.5)*50
Image.fromarray(np.clip(t,0,255).astype('uint8')).save('/tmp/_ent.png')
write('F_ents',P,U,T,Image.fromarray(np.clip(t,0,255).astype('uint8')))
