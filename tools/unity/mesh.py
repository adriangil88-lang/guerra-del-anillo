import struct,numpy as np
from ser import R
def read_mesh(b):
    r=R(b); name=r.string()
    ns=r.u32(); subs=[]
    for _ in range(ns):
        fb=r.u32(); ic=r.u32(); topo=r.i32(); fv=r.u32(); vc=r.u32(); r.p+=24; subs.append((fb,ic,topo,fv,vc))
    for _ in range(4):
        n=r.u32(); assert n==0 or True
        if n: raise Exception('blendshape data')
    n=r.u32(); r.p+=n*64; n=r.u32(); r.p+=n*4; r.u32()
    comp=r.u8(); r.u8(); r.u8(); r.u8(); r.align()
    n=r.u32(); idx=np.frombuffer(r.raw(n),dtype='<u2'); r.align()
    r.u32(); r.u32(); vcount=r.u32(); nc=r.u32(); ch=[]
    for _ in range(nc): ch.append((r.u8(),r.u8(),r.u8(),r.u8()))
    n=r.u32(); data=r.raw(n)
    # streams
    nstr=max(c[0] for c in ch if c[3])+1
    stride=[0]*nstr
    sz={0:4,1:2,2:1,3:1}
    for s,o,f,dm in ch:
        if dm: stride[s]=max(stride[s],o+sz[f]*(dm&0xF))
    base=[];p=0
    for s in range(nstr): base.append(p); p=(p+stride[s]*vcount+15)//16*16
    out={}
    for ci,(s,o,f,dm) in enumerate(ch):
        dm&=0xF
        if not dm: continue
        a=np.zeros((vcount,dm),np.float32)
        for v in range(vcount):
            q=base[s]+v*stride[s]+o
            if f==0: a[v]=struct.unpack_from('<'+'f'*dm,data,q)
            elif f==1: a[v]=np.frombuffer(data[q:q+2*dm],dtype='<f2')
            elif f==2: a[v]=np.frombuffer(data[q:q+dm],dtype=np.uint8)/255.
        out[ci]=a
    return name,subs,idx,out,comp
def to_obj(path,name,subs,idx,out):
    P=out[0];N=out.get(1);U=out.get(3)
    L=[f'v {x} {y} {z}' for x,y,z in P[:,:3]]
    if U is not None: L+= [f'vt {u} {v}' for u,v in U[:,:2]]
    if N is not None: L+= [f'vn {x} {y} {z}' for x,y,z in N[:,:3]]
    for fb,ic,topo,fv,vc in subs:
        ii=idx[fb//2:fb//2+ic]
        for a,b,c in ii.reshape(-1,3)+0:
            a+=1;b+=1;c+=1
            L.append(f'f {a}/{a if U is not None else ""} {b}/{b if U is not None else ""} {c}/{c if U is not None else ""}')
    open(path,'w').write('\n'.join(L))
