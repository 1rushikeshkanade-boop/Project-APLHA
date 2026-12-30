"""Turns the renders in out/ into the .webp files in web/art/."""
from PIL import Image
import numpy as np,glob,os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../web/art/')
for f in sorted(glob.glob('out/*.png')):
    k=os.path.basename(f)[:-4];im=Image.open(f).convert('RGBA');to=k
    if k.startswith('is'):to='island'+k[2:]
    elif k.startswith('i-'):im=im.resize((192,192),1)
    elif k.startswith('g-'):to='glim-'+k[2:]
    else: # flowers: clean the faint haze around the shadow and fade it before the picture's edge
        a=np.array(im).astype(float);al=np.clip((a[...,3]/255-.09)/.91,0,1);x=np.arange(al.shape[1])
        edge=np.clip((al.shape[1]-1-x)/45,0,1)*np.clip(x/12,0,1);a[...,3]=np.where(a[...,:3].max(-1)<40,al*edge*.8,al)*255;im=Image.fromarray(a.astype('uint8'))
    im.save(D+to+'.webp',quality=82 if k.startswith('is') else 86,method=6)
