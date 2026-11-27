import struct
class R:
    def __init__(s,b,e='<'): s.b=b; s.p=0; s.e=e
    def u32(s): v=struct.unpack(s.e+'I',s.b[s.p:s.p+4])[0]; s.p+=4; return v
    def i32(s): v=struct.unpack(s.e+'i',s.b[s.p:s.p+4])[0]; s.p+=4; return v
    def u16(s): v=struct.unpack(s.e+'H',s.b[s.p:s.p+2])[0]; s.p+=2; return v
    def i16(s): v=struct.unpack(s.e+'h',s.b[s.p:s.p+2])[0]; s.p+=2; return v
    def i64(s): v=struct.unpack(s.e+'q',s.b[s.p:s.p+8])[0]; s.p+=8; return v
    def u8(s): v=s.b[s.p]; s.p+=1; return v
    def f32(s): v=struct.unpack(s.e+'f',s.b[s.p:s.p+4])[0]; s.p+=4; return v
    def cstr(s): e=s.b.index(b'\0',s.p); v=s.b[s.p:e].decode('utf8','replace'); s.p=e+1; return v
    def align(s,n=4): s.p=(s.p+n-1)//n*n
    def string(s): n=s.i32(); v=s.b[s.p:s.p+n].decode('utf8','replace'); s.p+=n; s.align(); return v
    def raw(s,n): v=s.b[s.p:s.p+n]; s.p+=n; return v
def parse(b):
    r=R(b,'>'); meta=r.u32(); fsz=r.u32(); ver=r.u32(); doff=r.u32(); endian=r.u8(); r.p+=3
    r.e='<' if endian==0 else '>'
    uv=r.cstr(); plat=r.u32(); tt=r.u8()
    nt=r.u32(); types=[]
    for _ in range(nt):
        cid=r.i32()
        if ver>=16: r.u8()
        if ver>=17: r.i16()
        if cid==114 or (ver<17 and False): r.p+=16
        r.p+=16
        if tt:
            n=r.u32(); sb=r.u32(); r.p+=n*24; r.p+=sb
        types.append(cid)
    no=r.u32(); objs=[]
    for _ in range(no):
        if ver>=14: r.align()
        pid=r.i64(); bs=r.u32(); sz=r.u32(); ti=r.i32()
        objs.append((pid,doff+bs,sz,types[ti]))
    return ver,uv,objs
