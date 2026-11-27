import numpy as np
def c565(c):
    r=((c>>11)&31)*255//31; g=((c>>5)&63)*255//63; b=(c&31)*255//31; return np.stack([r,g,b],-1).astype(np.int32)
def dxt_color(blocks,dxt1):
    c0=blocks[:,0].astype(np.uint16)|(blocks[:,1].astype(np.uint16)<<8); c1=blocks[:,2].astype(np.uint16)|(blocks[:,3].astype(np.uint16)<<8)
    a=c565(c0); b=c565(c1); pal=np.zeros((len(blocks),4,3),np.int32)
    pal[:,0]=a; pal[:,1]=b
    four=(c0>c1)|(not dxt1)
    pal[:,2]=np.where(four[:,None],(2*a+b)//3,(a+b)//2); pal[:,3]=np.where(four[:,None],(a+2*b)//3,0)
    bits=blocks[:,4].astype(np.uint32)|(blocks[:,5].astype(np.uint32)<<8)|(blocks[:,6].astype(np.uint32)<<16)|(blocks[:,7].astype(np.uint32)<<24)
    idx=np.stack([(bits>>(2*i))&3 for i in range(16)],1)
    px=np.take_along_axis(pal,idx[:,:,None].repeat(3,2),1)
    alpha=np.full((len(blocks),16),255,np.int32)
    if dxt1: alpha=np.where((~four)[:,None]&(idx==3),0,255)
    return px,alpha
def decode(data,w,h,fmt):
    bw,bh=w//4,h//4
    if fmt==10:
        bl=np.frombuffer(data[:bw*bh*8],np.uint8).reshape(-1,8); px,al=dxt_color(bl,True)
    else:
        bl=np.frombuffer(data[:bw*bh*16],np.uint8).reshape(-1,16)
        a0=bl[:,0].astype(np.int32); a1=bl[:,1].astype(np.int32)
        bits=np.zeros(len(bl),np.uint64)
        for i in range(6): bits|=bl[:,2+i].astype(np.uint64)<<np.uint64(8*i)
        ai=np.stack([((bits>>np.uint64(3*i))&np.uint64(7)).astype(np.int32) for i in range(16)],1)
        pal=np.zeros((len(bl),8),np.int32); pal[:,0]=a0; pal[:,1]=a1
        for k in range(1,7):
            pal[:,k+1]=np.where((a0>a1),((7-k)*a0+k*a1)//7,0)
        for k in range(1,5): pal[:,k+1]=np.where(a0>a1,((7-k)*a0+k*a1)//7,((5-k)*a0+k*a1)//5)
        pal[:,6]=np.where(a0>a1,(1*a0+6*a1)//7,0); pal[:,7]=np.where(a0>a1,(0*a0+7*a1)//7,255)
        al=np.take_along_axis(pal,ai,1)
        px,_=dxt_color(bl[:,8:],False)
    out=np.zeros((bh,bw,4,4,4),np.uint8)
    px=px.reshape(bh,bw,4,4,3); al=al.reshape(bh,bw,4,4)
    out[...,:3]=px; out[...,3]=al
    return out.transpose(0,2,1,3,4).reshape(h,w,4)
