import sys,json,numpy as np,cv2
sys.path.insert(0,'/home/claude/wotr/tools'); from seeds import *
from skimage.segmentation import watershed
im=cv2.imread('/home/claude/gda/images1/httpiimgurcomNZKUDvkjpg.jpg')
sc=0.5; sm=cv2.resize(im,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA)
g=cv2.cvtColor(sm,cv2.COLOR_BGR2GRAY)
k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))
wt=cv2.morphologyEx(g,cv2.MORPH_TOPHAT,k).astype(np.float32)   # bright thin lines
bt=cv2.morphologyEx(g,cv2.MORPH_BLACKHAT,k).astype(np.float32) # dark thin lines
hsv=cv2.cvtColor(sm,cv2.COLOR_BGR2HSV); sat=hsv[...,1].astype(np.float32)
sk=cv2.morphologyEx(sat,cv2.MORPH_TOPHAT,k)
elev=np.maximum(np.maximum(wt,bt*0.8),sk*0.6)
elev=cv2.GaussianBlur(elev,(0,0),1.0)
elev=np.minimum(elev,60)
m=np.zeros(g.shape,np.int32); names=list(S)
for i,n in enumerate(names):
    for (t,px,py) in S[n]:
        x,y=native(t,px,py); cv2.circle(m,(int(x*sc),int(y*sc)),7,i+1,-1)
for (x,y) in V: cv2.circle(m,(int(x*sc),int(y*sc)),12,len(names)+1,-1)
lab=watershed(elev,m)
np.save('data/labels_half.npy',lab.astype(np.int16))
cv2.imwrite('assets/_elev.jpg',cv2.resize((elev/60*255).astype(np.uint8),(1800,int(1800*elev.shape[0]/elev.shape[1]))))
rng=np.random.RandomState(3); col=rng.randint(40,255,(len(names)+2,3)).astype(np.uint8); col[len(names)+1]=(30,30,30)
ov=(sm*0.4+col[lab]*0.6).astype(np.uint8)
b=(np.abs(np.diff(lab,axis=0,prepend=0))+np.abs(np.diff(lab,axis=1,prepend=0)))>0
ov[b]=(0,0,0)
cv2.imwrite('assets/_seg2.jpg',cv2.resize(ov,(1800,int(1800*ov.shape[0]/ov.shape[1]))),[cv2.IMWRITE_JPEG_QUALITY,85])
