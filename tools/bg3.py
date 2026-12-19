import numpy as np, cv2
rng=np.random.default_rng(3)
orig=cv2.imread('art/source/mockup.webp').astype(np.float32)
base=cv2.imread('art/build/bg_clean.png').astype(np.float32)
mask=cv2.imread('art/build/inpaint_mask.png',0)
H,W=mask.shape
def hf(a,k=31): return a-cv2.GaussianBlur(a,(k,k),0)
# quilted water texture
P=orig[565:675,795:905]; ph,pw=P.shape[:2]
acc=np.zeros((H,W,3),np.float32); wsum=np.zeros((H,W,1),np.float32)
win=np.outer(np.hanning(ph),np.hanning(pw))[...,None].astype(np.float32)+1e-3
step=50
for y in range(-ph,H,step):
  for x in range(-pw,W,step):
    t=P if rng.random()<.5 else P[:,::-1]
    y0,x0=max(y,0),max(x,0); y1,x1=min(y+ph,H),min(x+pw,W)
    if y1<=y0 or x1<=x0: continue
    acc[y0:y1,x0:x1]+=t[y0-y:y1-y,x0-x:x1-x]*win[y0-y:y1-y,x0-x:x1-x]; wsum[y0:y1,x0:x1]+=win[y0-y:y1-y,x0-x:x1-x]
tex=acc/wsum
# per-row low freq from unmasked water pixels
hsv=cv2.cvtColor(orig.astype(np.uint8),cv2.COLOR_BGR2HSV)
waterish=(hsv[...,0]>90)&(hsv[...,0]<115)&(hsv[...,1]>90)&(mask==0)
lfrow=np.zeros((H,3),np.float32); prev=None
for y in range(H):
  xs=np.nonzero(waterish[y])[0]
  if len(xs)>30: prev=np.median(orig[y,xs],0)
  if prev is not None: lfrow[y]=prev
lfrow=cv2.GaussianBlur(lfrow[:,None,:],(1,41),0)[:,0,:]
lf=np.repeat(lfrow[:,None,:],W,1)
water=lf+hf(tex)*1.15
out=orig.copy()
m=cv2.GaussianBlur(mask,(17,17),0)[...,None]/255.
out=out*(1-m)+water*m
# frog area & crown-top: direct copies
def patch(cx,cy,ax,ay,ang,dx,dy):
  global out
  pm=np.zeros((H,W),np.uint8); cv2.ellipse(pm,(cx,cy),(ax,ay),ang,0,360,255,-1)
  pm=cv2.GaussianBlur(pm,(31,31),0)[...,None]/255.
  M=np.float32([[1,0,dx],[0,1,dy]])
  src=cv2.warpAffine(orig,M,(W,H),borderMode=cv2.BORDER_REFLECT)
  out=out*(1-pm)+src*pm
patch(455,400,150,88,-15,250,0)
patch(300,470,110,60,-30,180,-40)
patch(1400,445,125,72,0,0,125)
uim=np.zeros((H,W),np.uint8); uim[:300]=255; uim[760:]=255
out=np.where(uim[...,None]>0,base,out)
out=np.clip(out,0,255).astype(np.uint8)
cv2.imwrite('art/build/bg_final.png',out)
cv2.imwrite('art/build/bg2_prev.jpg',out[280:780],[cv2.IMWRITE_JPEG_QUALITY,85])
