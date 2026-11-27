# Renderiza las miniaturas del mod (OBJ + textura cacheados) a sprites PNG con un rasterizador por software.
import numpy as np, os, sys, json
from PIL import Image
G='/home/claude/gda'
MAP={
 'FP_E_r':('Elfo Regular','httpssteamusercontentaakamaihdnetugc8538456491540127140296B734D785B5FAE2168400B46961D74663190E.obj','httpssteamusercontentaakamaihdnetugc853845649151110083E0E8E337A8148D9E20FB1D7DD3615ABFF7C84C3A.jpg'),
 'FP_E_e':('Elfo Elite','httpssteamusercontentaakamaihdnetugc853845649154016659CE967971E5C7328712AF3167BE4C0FAFA9E57829.obj','httpssteamusercontentaakamaihdnetugc853845649154008450F69DE6625A432D4FE3B9413433B0428871F5E82E.jpg'),
 'FP_E_l':('Elfo Lider','httpssteamusercontentaakamaihdnetugc853845830990123282C94DB18C01D8FCCF1338EC4D60CC973FE1A0F430.obj','httpssteamusercontentaakamaihdnetugc853845830990121700540B3371F6658C1819D6306F2D00F6C01F76A922.jpg'),
 'FP_D_r':('Enano Regular','httpsgistgithubusercontentcomOreyeonf9deb15517c15b66dea10bac76f8bdc6raw0d56237353b6025444071f96e2fdb9e252c34fdbDrawCall0388103txt.obj','httpiimgurcomveX7hWDpng.png'),
 'FP_D_e':('Enano Elite','httpsgistgithubusercontentcomOreyeone0cc79411b30d07b78036b51a367084brawc855a8e0c9783304f70dd047328192ad76452498DrawCall0324063txt.obj','httpiimgurcomBNJvD0jpng.png'),
 'FP_D_l':('Enano Lider','httpsgistgithubusercontentcomOreyeonf46b3c899e3f82ffb94de46ac0e8b335rawef399940dbaa8db109c463d9fb113d7345ca4e26DrawCall0324084txt.obj','httpiimgurcomBNJvD0jpng.png'),
 'FP_G_r':('Gondor Regular','httpssteamusercontentaakamaihdnetugc8538454694574078386C2D4563E40B8EC02CB1C7686FF474936B323D5A.obj','httpssteamusercontentaakamaihdnetugc7761550511640304219EE09BD0DA36C4AFB7677D47679336EE4173620B.jpg'),
 'FP_G_e':('Gondor Elite','httpssteamusercontentaakamaihdnetugc9293113649025676498683C4894589A37BD6CE17F8ED2B8FF46B60173C.obj','httpssteamusercontentaakamaihdnetugc7761550511640304219EE09BD0DA36C4AFB7677D47679336EE4173620B.jpg'),
 'FP_G_l':('Gondor Lider','httpssteamusercontentaakamaihdnetugc929311364903561457AD0D4DED7CAB58B0A382C89D251EF1280A38F50A.obj','httpssteamusercontentaakamaihdnetugc7761550511640304219EE09BD0DA36C4AFB7677D47679336EE4173620B.jpg'),
 'FP_N_r':('Norte Regular','httpssteamusercontentaakamaihdnetugc8538454694574433321421653F3691B5FADCED801ACC350C93F91AFE55.obj','httpssteamusercontentaakamaihdnetugc776155051164681575C6D56B1ADF103201C170665204F099B0E6977B16.jpg'),
 'FP_N_e':('Norte Elite','httpssteamusercontentaakamaihdnetugc9293108336588619188ACAE40496918770E258AD4DD58DB6AC4C63F30F.obj','httpssteamusercontentaakamaihdnetugc7761550511640304219EE09BD0DA36C4AFB7677D47679336EE4173620B.jpg'),
 'FP_N_l':('Norte Lider','httpssteamusercontentaakamaihdnetugc8538454694574083614DB219F1C1B822EA984DC7FDC1E031AA01CD06FB.obj','httpssteamusercontentaakamaihdnetugc7761550511640304219EE09BD0DA36C4AFB7677D47679336EE4173620B.jpg'),
 'FP_R_r':('Rohan Regular','httpssteamusercontentaakamaihdnetugc853845830990151155218F9500FD1F431C94572B7F89737759B07546B9.obj','httpssteamusercontentaakamaihdnetugc8538458309901460880050E9E60B4DCF3995E786F9BFD2DB70CFA3E69C.jpg'),
 'FP_R_e':('Rohan Elite','httpssteamusercontentaakamaihdnetugc85384583099024696291ED102169085CD78ACA63B591BB2515EADC9A5B.obj','httpssteamusercontentaakamaihdnetugc8538458309901460880050E9E60B4DCF3995E786F9BFD2DB70CFA3E69C.jpg'),
 'FP_R_l':('Rohan Lider','httpssteamusercontentaakamaihdnetugc8538458309902639403CC7D1A24E9DC62814C2BCB03E2C6979AD4E2E46.obj','httpssteamusercontentaakamaihdnetugc8538458309901460880050E9E60B4DCF3995E786F9BFD2DB70CFA3E69C.jpg'),
 'SH_S_r':('Sauron Regular','httpssteamusercontentaakamaihdnetugc85384564914617843112FB9E604C08B82F12E00E2CC01E4FBD9804B1DD.obj','httpssteamusercontentaakamaihdnetugc853845649146175020F39468B8D4FBF2A008FCC01EEBBE8085D1172B81.jpg'),
 'SH_S_e':('Sauron Elite','httpssteamusercontentaakamaihdnetugc853845649151135553D597C41E5CEE9F1D968FF98265506CD7D836E055.obj','httpssteamusercontentaakamaihdnetugc8538456491511358351843C07F19D91A5E9E63A486611A767C9EB3E256.png'),
 'SH_I_r':('Isengard Regular','httpssteamusercontentaakamaihdnetugc839209335198508859EFA39239C4050A0E9717AB58454B1384AA9E6BA7.obj','httpssteamusercontentaakamaihdnetugc83920948646776667416B129A6A6CC3C77A1536D8B2976B084AE824687.jpg'),
 'SH_I_e':('Isengard Elite','httpssteamusercontentaakamaihdnetugc83920933519847358080CF545271919D93EE43D37B6E2A1FC7417D297F.obj','httpssteamusercontentaakamaihdnetugc83920933519847418259CBCEEDAA52946E3E040B73A46030E9BBEEA20D.jpg'),
 'SH_H_r':('Sureños Regular','httpssteamusercontentaakamaihdnetugc839209335199438014747D9141B94ABEC668D105F7BE2D31FD03D79F81.obj','httpssteamusercontentaakamaihdnetugc853845093933779713B66478850E87ADDD622F6AB6D943FE09E33B0276.jpg'),
 'SH_H_e':('Sureños Elite','httpssteamusercontentaakamaihdnetugc85384509393387717164DCB339CF46C76427C5031B06AA2959909D84D3.obj','httpssteamusercontentaakamaihdnetugc853845093933853637FDE0ACAB4841B7A32C29011A923DFF5A5D5B543A.jpg'),
 'SH_NZ':('Nazgul','httpssteamusercontentaakamaihdnetugc1013814925699371238D97D9E9A1828BA493D7DBF3E7DAC25B360805A76.obj','httpssteamusercontentaakamaihdnetugc1013814925699400917224E133B12F34CE5543C4FC3167D91C99BA4DD3F.jpg'),
}

MAP.update({
 'C_Gandalf el Gris':('x','httpwwwsoulsdealerscompublicttsbgmeGandalftxt.obj','httpwwwsoulsdealerscompublicttsbgmeGandalfjpg.jpg'),
 'C_Gandalf el Blanco':('x','httpssteamusercontentaakamaihdnetugc85384583099013452607A7972C91A077EA730F9742F1FF2802FBEED5A3.obj','httpssteamusercontentaakamaihdnetugc853845830990130222AD290B9BEEBBC71FFF0BA54D1F9178325001BE96.png'),
 'C_Trancos':('x','httpspasteeerXKX3g0.obj','httpsiimgurcom0TTmbeCjpg.jpg'),
 'C_Aragorn':('x','httpspasteeerXKX3g0.obj','httpsiimgurcom0TTmbeCjpg.jpg'),
 'C_Boromir':('x','httpssteamusercontentaakamaihdnetugc8538454694574060695C730F4F3789097EC9197D2A7AD29090A0DBE280.obj','httpssteamusercontentaakamaihdnetugc7761550511640304219EE09BD0DA36C4AFB7677D47679336EE4173620B.jpg'),
 'C_Legolas':('x','httpspasteeerCLm300.obj','httpsiimgurcom9PNUF4Sjpg.jpg'),
 'C_Gimli':('x','httpspasteeerGqB5a.obj','httpiimgurcom1fULsTwpng.png'),
 'C_Merry':('x','httpssteamusercontentaakamaihdnetugc10194476277831859811C4AD29706E0D9D581792E91A2814C81B923A93F.obj','httpssteamusercontentaakamaihdnetugc1019447627783190905BA823ED2A31621D364ED20B5D37F636D857C2630.jpg'),
 'C_Pippin':('x','httpssteamusercontentaakamaihdnetugc101944762778316752553CFDE12E19B9F2E7647ADC0C9AF2DBB5242788C.obj','httpssteamusercontentaakamaihdnetugc10194476277831699602FCEF1BD57BD8EBEF452DFEF89CCBD7D9F363B5C.jpg'),
 'C_Gollum':('x','httpsdldropboxusercontentcomsdlm3fsk27smv4zvsmeagolobjdl0.obj','httpsdldropboxusercontentcoms44vtza98cxp1969smeagoljpgdl0.jpg'),
 'C_Portadores':('x','httpssteamusercontentaakamaihdnetugc1012689151630916880AA2D3ADA30226FE17FBA472BFE2E05C6B1BC0AA9.obj','httpssteamusercontentaakamaihdnetugc1012689151630917040FD4AD8B393A097D6E05B6194E6E15C0C639F749D.jpg'),
})
def load_obj(p):
    V=[];T=[];F=[]
    for ln in open(p,errors='ignore'):
        s=ln.split()
        if not s: continue
        if s[0]=='v': V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': T.append([float(x) for x in s[1:3]])
        elif s[0]=='f':
            idx=[]
            for t in s[1:]:
                a=t.split('/'); vi=int(a[0]); ti=int(a[1]) if len(a)>1 and a[1] else 0
                vi = vi-1 if vi>0 else len(V)+vi; ti = (ti-1 if ti>0 else len(T)+ti) if ti else -1
                idx.append((vi,ti))
            for k in range(1,len(idx)-1): F.append((idx[0],idx[k],idx[k+1]))
    return np.array(V),np.array(T) if T else np.zeros((1,2)),F
def render(objp,imgp,_c=False,yaw=35,pitch=25,size=192,ss=2):
    V,T,F=load_obj(objp); tex=np.asarray(Image.open(imgp).convert('RGB')).astype(np.float32)/255; th,tw=tex.shape[:2]
    V=V-(V.min(0)+V.max(0))/2; V=V/np.abs(V).max()
    a=np.radians(yaw); b=np.radians(pitch)
    Ry=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); Rx=np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]])
    P=V@Ry.T@Rx.T
    S=size*ss; 
    mn=P[:,:2].min(0); mx=P[:,:2].max(0); sc=0.92*S/max(mx-mn); off=(S-(mx-mn)*sc)/2
    X=(P[:,0]-mn[0])*sc+off[0]; Y=S-((P[:,1]-mn[1])*sc+off[1]); Z=P[:,2]
    img=np.zeros((S,S,4),np.float32); zb=np.full((S,S),-1e9,np.float32)
    L=np.array([0.4,0.7,0.6]); L/=np.linalg.norm(L)
    for (i0,t0),(i1,t1),(i2,t2) in F:
        x=np.array([X[i0],X[i1],X[i2]]); y=np.array([Y[i0],Y[i1],Y[i2]]); z=np.array([Z[i0],Z[i1],Z[i2]])
        n=np.cross(P[i1]-P[i0],P[i2]-P[i0]); ln=np.linalg.norm(n)
        if ln<1e-12: continue
        n/=ln; sh=0.75+0.35*abs(n@L)
        x0,x1=int(max(0,np.floor(x.min()))),int(min(S-1,np.ceil(x.max()))); y0,y1=int(max(0,np.floor(y.min()))),int(min(S-1,np.ceil(y.max())))
        if x1<x0 or y1<y0: continue
        d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
        if abs(d)<1e-9: continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        w0=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d; w1=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d; w2=1-w0-w1
        m=(w0>=0)&(w1>=0)&(w2>=0)
        if not m.any(): continue
        zz=w0*z[0]+w1*z[1]+w2*z[2]
        sub=zb[y0:y1+1,x0:x1+1]; m&=zz>sub
        if not m.any(): continue
        if t0>=0 and t1>=0 and t2>=0:
            u=w0*T[t0][0]+w1*T[t1][0]+w2*T[t2][0]; v=w0*T[t0][1]+w1*T[t1][1]+w2*T[t2][1]
            px=np.clip((u%1.0)*(tw-1),0,tw-1).astype(int); py=np.clip((1-(v%1.0))*(th-1),0,th-1).astype(int)
            col=tex[py,px]
        else: col=np.full(gx.shape+(3,),0.6,np.float32)
        sub[m]=zz[m]; zb[y0:y1+1,x0:x1+1]=sub
        blk=img[y0:y1+1,x0:x1+1]; blk[m,:3]=col[m]*sh; blk[m,3]=1
    im=Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8),'RGBA').resize((size,size),Image.LANCZOS)
    return im
if __name__=='__main__':
    only=sys.argv[1:] 
    for k,(n,o,t) in MAP.items():
        if only and k not in only: continue
        po=f'{G}/models/{o}'; pt=None
        for d in ('images1','images2'):
            if os.path.exists(f'{G}/{d}/{t}'): pt=f'{G}/{d}/{t}'
        if not os.path.exists(po) or not pt: print('FALTA',k); continue
        render(po,pt,(k.startswith('C_')),yaw=float(os.environ.get('YAW',0)),pitch=float(os.environ.get('PITCH',20))).save(f'/home/claude/wotr/assets/units/{k.replace(" ","_")}.png'); print('ok',k)
