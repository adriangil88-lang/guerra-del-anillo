import struct,os,lzma
def lz4_block(src,usize):
    dst=bytearray(); i=0; n=len(src)
    while i<n:
        t=src[i]; i+=1; ll=t>>4
        if ll==15:
            while True:
                b=src[i]; i+=1; ll+=b
                if b!=255: break
        dst+=src[i:i+ll]; i+=ll
        if i>=n: break
        off=src[i]|(src[i+1]<<8); i+=2; ml=t&15
        if ml==15:
            while True:
                b=src[i]; i+=1; ml+=b
                if b!=255: break
        ml+=4; s=len(dst)-off
        if off>=ml: dst+=dst[s:s+ml]
        else:
            for k in range(ml): dst.append(dst[s+k])
    return bytes(dst[:usize]) if usize else bytes(dst)
def dec(b,comp,usize):
    if comp==0: return b
    if comp==1: return lzma.LZMADecompressor(format=lzma.FORMAT_ALONE).decompress(b,usize) if False else lzma.decompress(b[:5]+struct.pack('<q',usize)+b[5:],format=lzma.FORMAT_ALONE)
    return lz4_block(b,usize)
def load(path):
    b=open(path,'rb').read(); i=b.index(b'\0'); p=i+1; p+=4
    p=b.index(b'\0',p)+1; p=b.index(b'\0',p)+1
    size,cbi,ubi,flags=struct.unpack('>qIII',b[p:p+20]); p+=20
    bi=dec(b[p:p+cbi],flags&0x3,ubi); p+=cbi
    q=16; nb=struct.unpack('>I',bi[q:q+4])[0]; q+=4; blocks=[]
    for _ in range(nb): u,c,f=struct.unpack('>IIH',bi[q:q+10]); q+=10; blocks.append((u,c,f))
    nn=struct.unpack('>I',bi[q:q+4])[0]; q+=4; nodes=[]
    for _ in range(nn):
        o,s,f=struct.unpack('>qqI',bi[q:q+20]); q+=20; e=bi.index(b'\0',q); nodes.append((bi[q:e].decode(),o,s)); q=e+1
    data=b''
    for u,c,f in blocks: data+=dec(b[p:p+c],f&0x3F,u); p+=c
    return {n:data[o:o+s] for n,o,s in nodes}
