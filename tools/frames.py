import json, numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
s=new_session('isnet-general-use')
sheet=Image.open('art/source/frog-sheet.webp').convert('RGB')
anims={
 'idle':[(20,85,205,300),(195,85,360,300),(355,85,510,300),(510,85,665,300)],
 'jump':[(672,140,845,300),(835,95,1015,300),(995,80,1195,290),(1165,55,1375,280),(1315,125,1525,300)],
 'land':[(10,395,215,590),(225,425,425,590),(445,420,665,590)],
 'fall':[(745,385,940,600),(935,425,1110,600),(1120,465,1305,620),(1325,480,1515,620)],
 'win':[(10,755,165,965),(160,725,340,940),(330,710,495,945),(640,710,800,955),(790,735,960,960)],
 'die':[(965,760,1110,950),(1105,775,1240,940),(1240,840,1395,935),(1385,860,1525,940)],
}
frames={}
for name,boxes in anims.items():
  out=[]
  for b in boxes:
    c=sheet.crop(b)
    r=np.array(remove(c,session=s))
    a=r[:,:,3]
    m=(a>40).astype(np.uint8)
    # keep largest component
    n,lab,st,_=cv2.connectedComponentsWithStats(m,8)
    if n>1:
      k=1+np.argmax(st[1:,cv2.CC_STAT_AREA]); m=(lab==k).astype(np.uint8)
    # fill holes
    h,w=m.shape; ff=np.pad(m.copy()*255,1); pad=np.zeros((h+4,w+4),np.uint8)
    cv2.floodFill(ff,pad,(0,0),128)
    holes=(ff[1:-1,1:-1]==0)
    solid=cv2.erode(((m>0)|holes).astype(np.uint8),np.ones((3,3),np.uint8))
    a2=np.where(solid>0,255,a).astype(np.uint8)
    a2=np.where(cv2.dilate(m,np.ones((5,5),np.uint8))>0,a2,0)
    r[:,:,3]=a2
    out.append((b,r))
  frames[name]=out
CW,CH=220,260
names=list(anims)
cols=max(len(v) for v in frames.values())
atlas=np.zeros((CH*len(names),CW*cols,4),np.uint8)
meta={'cell':[CW,CH],'anims':{}}
for ri,name in enumerate(names):
  # baseline per row: max bottom of boxes
  base=max(b[3] for b,_ in frames[name])
  for ci,(b,r) in enumerate(frames[name]):
    ys,xs=np.nonzero(r[:,:,3]>20)
    x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    cr=r[y0:y1,x0:x1]
    hh,ww=cr.shape[:2]
    # bottom offset relative to row baseline
    bot=(b[1]+y1)
    oy=CH-8-(base-bot)-hh
    ox=(CW-ww)//2
    oy=max(0,oy); 
    atlas[ri*CH+oy:ri*CH+oy+hh, ci*CW+ox:ci*CW+ox+ww]=cr[:CH-oy,:CW-ox]
  meta['anims'][name]={'row':ri,'frames':len(frames[name])}
Image.fromarray(atlas).save('art/build/frog_atlas.png')
json.dump(meta,open('art/build/frog_atlas.json','w'))
prev=Image.new('RGBA',(atlas.shape[1],atlas.shape[0]),(255,0,255,255)); prev.alpha_composite(Image.fromarray(atlas)); prev.convert('RGB').save('art/build/atlas_prev.jpg')
print(atlas.shape)
