import numpy as np, cv2
im=cv2.imread('art/source/mockup.webp')
# --- scene inpaint (frog, arc, pads) at half-res then paste back
mask=np.zeros(im.shape[:2],np.uint8)
cv2.ellipse(mask,(458,402),(138,92),-15,0,360,255,-1)
cv2.fillPoly(mask,[np.array([(95,630),(120,520),(210,450),(330,395),(390,430),(300,480),(240,560),(235,630)])],255)
for (cx,cy,ax,ay) in [(192,632,170,52),(636,610,160,55),(1053,580,145,52),(1388,548,145,55)]:
  cv2.ellipse(mask,(cx,cy),(ax,ay),0,0,360,255,-1)
cv2.ellipse(mask,(1398,470),(95,80),0,0,360,255,-1)  # crown+glow
cv2.rectangle(mask,(575,590),(725,660),255,-1); cv2.rectangle(mask,(985,560),(1130,620),255,-1)
mask=cv2.dilate(mask,np.ones((9,9),np.uint8))
s=cv2.resize(im,(768,512),interpolation=cv2.INTER_AREA); ms=cv2.resize(mask,(768,512))
inp=cv2.inpaint(s,ms,9,cv2.INPAINT_TELEA)
up=cv2.resize(inp,(1536,1024),interpolation=cv2.INTER_CUBIC)
mf=cv2.GaussianBlur(mask,(21,21),0)[...,None]/255.0
im=(im*(1-mf)+up*mf).astype(np.uint8)
cv2.imwrite('art/build/inpaint_mask.png',mask)

def erase(img,x0,y0,x1,y1,mode='lr'):
  r=img.astype(np.float32)
  for y in range(y0,y1):
    L=r[y,x0-4:x0-1].mean(0); R=r[y,x1+1:x1+4].mean(0)
    if mode=='r': L=R
    t=np.linspace(0,1,x1-x0)[:,None]
    r[y,x0:x1]=L*(1-t)+R*t
  # vertical smoothing inside
  reg=r[y0:y1,x0:x1]; reg=cv2.GaussianBlur(reg,(1,9),0); r[y0+3:y1-3,x0:x1]=reg[3:-3]
  img[:]=np.clip(r,0,255).astype(np.uint8)

# chip 100 -> copy of chip 50
im[852:926,487:627]=im[852:926,347:487]
for rect in [(662,48,905,88),(120,197,505,272),(610,172,935,243),(1065,190,1405,245),(222,800,472,852),
             (115,872,170,908),(245,872,315,908),(383,872,452,908),(523,872,592,908)]:
  erase(im,*rect)
r=im.astype(np.float32)
for y in range(803,900):
  F=r[y,1063:1067].mean(0)
  x0=774 if y<846 else 802
  for x in range(x0,1063):
    a=min(1,(x-x0)/5) if x0==774 else min(1,(x-x0)/4)
    r[y,x]=r[y,x]*(1-a)+F*a
im[:]=np.clip(r,0,255).astype(np.uint8)
cv2.imwrite('art/build/bg_clean.png',im)
cv2.imwrite('art/build/bg_prev.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,85])
