# Líderes de la Sombra (el mod no trae figura propia): miniatura Élite de la nación del mod + peana + estandarte 3D
# con el arte de la carta de personaje, rasterizado con la misma luz/cámara que el resto de sprites.
import numpy as np, os, sys
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from render_units import load_obj, MAP, G
SP='/tmp/claude-0/-home-claude/11c64bc9-f750-5953-9c7b-14895817f204/scratchpad/'
# nación -> (sprite élite, arte, recorte(cx,cy,ancho rel), color nación)
L={'S':('SH_S_e','art_S.png',(.50,.45,.62),(150,40,30)),
   'I':('SH_I_e','art_I.png',(.50,.48,.70),(200,200,205)),
   'H':('SH_H_r','art_H.png',(.52,.40,.62),(205,125,40))}
def tex_path(t):
    for d in ('images1','images2'):
        if os.path.exists(f'{G}/{d}/{t}'): return f'{G}/{d}/{t}'
def solid(c): return np.full((2,2,3),np.array(c,np.float32)/255,np.float32)
def box(x0,x1,y0,y1,z0,z1):
    V=np.array([[x,y,z] for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],float); T=np.array([[.5,.5]])
    q=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; F=[]
    for a,b,c,d in q: F+= [((a,0),(b,0),(c,0)),((a,0),(c,0),(d,0))]
    return V,T,F
def cyl(r,h,y0=0,n=40):
    V=[];F=[]
    for i in range(n): a=2*np.pi*i/n; V+= [[r*np.cos(a),y0,r*np.sin(a)],[r*np.cos(a),y0+h,r*np.sin(a)]]
    V+= [[0,y0,0],[0,y0+h,0]]; c0,c1=2*n,2*n+1
    for i in range(n):
        j=(i+1)%n; a0,a1,b0,b1=2*i,2*i+1,2*j,2*j+1
        F+= [((a0,0),(b0,0),(a1,0)),((b0,0),(b1,0),(a1,0)),((c1,0),(a1,0),(b1,0)),((c0,0),(b0,0),(a0,0))]
    return np.array(V),np.array([[.5,.5]]),F
def banner(x0,y0,w,h,z=0.0,seg=10,wave=.05):
    V=[];T=[];F=[]
    for j in range(seg+1):
        for k in range(2):
            u=j/seg; V.append([x0+u*w,y0+k*h,z+wave*np.sin(u*np.pi*1.5)*u]); T.append([u,k])
    for j in range(seg):
        a=2*j;b=2*j+1;c=2*j+2;d=2*j+3
        F+= [((a,a),(c,c),(b,b)),((c,c),(d,d),(b,b))]
    return np.array(V),np.array(T),F
def card_banner(src,crop):
    art=Image.open(SP+src).convert('RGB'); cx,cy,rw=crop
    aw=int(art.width*rw); ah=int(aw*1.2)
    if ah>art.height: ah=art.height; aw=int(ah/1.2)
    x0=max(0,min(art.width-aw,int(art.width*cx-aw/2))); y0=max(0,min(art.height-ah,int(art.height*cy-ah/2)))
    a=art.crop((x0,y0,x0+aw,y0+ah)).resize((240,288),Image.LANCZOS)
    t=Image.new('RGB',(264,312),(40,30,20)); d=ImageDraw.Draw(t); d.rectangle((0,0,263,311),fill=(170,135,60)); d.rectangle((6,6,257,305),fill=(35,25,18)); t.paste(a,(12,12))
    return np.asarray(t).astype(np.float32)/255
def raster(parts,yaw=0,pitch=20,size=192,ss=2):
    allV=np.concatenate([p[0] for p in parts]); a=np.radians(yaw); b=np.radians(pitch)
    Ry=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); Rx=np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]])
    PA=allV@Ry.T@Rx.T; S=size*ss; mn=PA[:,:2].min(0); mx=PA[:,:2].max(0); sc=0.92*S/max(mx-mn); off=(S-(mx-mn)*sc)/2
    img=np.zeros((S,S,4),np.float32); zb=np.full((S,S),-1e9,np.float32)
    Ld=np.array([0.4,0.7,0.6]); Ld/=np.linalg.norm(Ld)
    for V,T,F,tex in parts:
        th,tw=tex.shape[:2]; P=V@Ry.T@Rx.T
        X=(P[:,0]-mn[0])*sc+off[0]; Y=S-((P[:,1]-mn[1])*sc+off[1]); Z=P[:,2]
        for (i0,t0),(i1,t1),(i2,t2) in F:
            x=np.array([X[i0],X[i1],X[i2]]); y=np.array([Y[i0],Y[i1],Y[i2]]); z=np.array([Z[i0],Z[i1],Z[i2]])
            n=np.cross(P[i1]-P[i0],P[i2]-P[i0]); ln=np.linalg.norm(n)
            if ln<1e-12: continue
            n/=ln; sh=0.75+0.35*abs(n@Ld)
            x0,x1=int(max(0,np.floor(x.min()))),int(min(S-1,np.ceil(x.max()))); y0,y1=int(max(0,np.floor(y.min()))),int(min(S-1,np.ceil(y.max())))
            if x1<x0 or y1<y0: continue
            d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
            if abs(d)<1e-9: continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
            w0=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d; w1=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d; w2=1-w0-w1
            m=(w0>=0)&(w1>=0)&(w2>=0)
            if not m.any(): continue
            zz=w0*z[0]+w1*z[1]+w2*z[2]; sub=zb[y0:y1+1,x0:x1+1]; m&=zz>sub
            if not m.any(): continue
            if t0>=0 and t1>=0 and t2>=0:
                u=w0*T[t0][0]+w1*T[t1][0]+w2*T[t2][0]; v=w0*T[t0][1]+w1*T[t1][1]+w2*T[t2][1]
                px=np.clip((u%1.0 if tw>2 and False else np.clip(u,0,1))*(tw-1),0,tw-1).astype(int); py=np.clip((1-np.clip(v,0,1))*(th-1),0,th-1).astype(int)
                col=tex[py,px]
            else: col=np.full(gx.shape+(3,),0.6,np.float32)
            sub[m]=zz[m]; zb[y0:y1+1,x0:x1+1]=sub
            blk=img[y0:y1+1,x0:x1+1]; blk[m,:3]=col[m]*sh; blk[m,3]=1
    return Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8),'RGBA').resize((size,size),Image.LANCZOS)
def elite(key):
    n,o,t=MAP[key]; V,T,F=load_obj(f'{G}/models/{o}'); tex=np.asarray(Image.open(tex_path(t)).convert('RGB')).astype(np.float32)/255
    V=V.copy(); V[:,[0,2]]-= (V[:,[0,2]].min(0)+V[:,[0,2]].max(0))/2; V[:,1]-=V[:,1].min(); V/=V[:,1].max()   # altura 1, apoyada en y=0
    return V,T,F,tex
def make(k,out,**kw):
    key,src,crop,col=L[k]; V,T,F,tex=elite(key)
    V=V*(1.35 if k=='H' else 1.1)+np.array([-0.2,0.115,0]); parts=[(V,T,F,tex)]
    bv,bt,bf=cyl(.72,.07); bv=bv+np.array([.05,0,0]); parts.append((bv,bt,bf,solid((28,24,22))))
    bv,bt,bf=cyl(.67,.045,y0=.07); bv=bv+np.array([.05,0,0]); parts.append((bv,bt,bf,solid(col)))
    pv,pt,pf=box(.33,.37,.07,1.40,-.02,.02); parts.append((pv,pt,pf,solid((60,45,30))))
    cv,ct,cf=cyl(.045,.05,y0=1.36); parts.append((cv,ct,cf,solid((200,160,60))))
    pv,pt,pf=box(.28,.44,1.06,1.1,-.03,.03); parts.append((pv,pt,pf,solid((90,70,40))))
    wv,wt,wf=banner(.37,.45,.45,.6,z=0,wave=.04); parts.append((wv,wt,wf,card_banner(src,crop)))
    raster(parts,**kw).save(out)
if __name__=='__main__':
    for k in L: make(k,f'assets/units/SH_{k}_l.png'); print('ok',k)
