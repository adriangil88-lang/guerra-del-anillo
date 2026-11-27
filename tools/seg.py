import sys,json,numpy as np,cv2
sys.path.insert(0,'/home/claude/wotr/tools'); from seeds import *
im=cv2.imread('/home/claude/gda/images1/httpiimgurcomNZKUDvkjpg.jpg')
sc=0.5; sm=cv2.resize(im,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA)
g=cv2.GaussianBlur(cv2.cvtColor(sm,cv2.COLOR_BGR2GRAY),(0,0),1.2).astype(np.float32)
gx=cv2.Sobel(g,cv2.CV_32F,1,0); gy=cv2.Sobel(g,cv2.CV_32F,0,1); grad=np.hypot(gx,gy)
from skimage.segmentation import watershed
m=np.zeros(g.shape,np.int32); names=list(S)
for i,n in enumerate(names):
    for (t,px,py) in S[n]:
        x,y=native(t,px,py); cv2.circle(m,(int(x*sc),int(y*sc)),9,i+1,-1)
for (x,y) in V: cv2.circle(m,(int(x*sc),int(y*sc)),12,len(names)+1,-1)
lab=watershed(grad,m)
np.save('/home/claude/wotr/data/labels_half.npy',lab.astype(np.int16)); json.dump(names,open('/home/claude/wotr/data/names.json','w'),ensure_ascii=False)
rng=np.random.RandomState(3); col=rng.randint(40,255,(len(names)+2,3)).astype(np.uint8); col[len(names)+1]=(30,30,30)
ov=(sm*0.45+col[lab]*0.55).astype(np.uint8)
b=(np.abs(np.diff(lab,axis=0,prepend=0))+np.abs(np.diff(lab,axis=1,prepend=0)))>0
ov[b]=(0,0,0)
cv2.imwrite('/home/claude/wotr/assets/_seg.jpg',cv2.resize(ov,(1800,int(1800*ov.shape[0]/ov.shape[1]))),[cv2.IMWRITE_JPEG_QUALITY,85])
print(len(names),'regions')
