import numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
s=new_session('isnet-general-use')
im=Image.open('art/source/mockup.webp').convert('RGB')
crops={'padA':(25,570,365,690),'padB':(905,525,1200,640),'padC':(1245,500,1530,610),'crown':(1325,405,1470,520),'pad125':(480,555,795,670)}
for k,b in crops.items():
  c=im.crop(b); r=remove(c,session=s); r.save(f'art/build/{k}.png')
  bg=Image.new('RGBA',r.size,(255,0,255,255)); bg.alpha_composite(r); bg.convert('RGB').save(f'art/build/{k}_prev.jpg')
