# Tekstur tokoh dunia: tulisan DCKPKP di rompi, seragam dongker, rambut gelap.
# Pakai: python3 tools/bake_seragam.py <font.ttf> <folder berisi m108_body_color.webp dan m108_head_color.webp>, lalu tools/bake_orang.mjs dengan folder yang sama.
from PIL import Image, ImageDraw, ImageFont
import numpy as np, sys
D=sys.argv[2].rstrip('/')+'/'; im=Image.open(D+'m108_body_color.webp').convert('RGB'); S=1024/900
F=sys.argv[1]
def text(im,s,cx,cy,w,rot,col,stretch=1.):
    f=ImageFont.truetype(F,200); b=f.getbbox(s); t=Image.new('L',(b[2]-b[0]+8,b[3]-b[1]+8),0); ImageDraw.Draw(t).text((4-b[0],4-b[1]),s,font=f,fill=255)
    h=int(w*t.height/t.width*stretch); t=t.resize((int(w),h),Image.LANCZOS).rotate(rot,expand=True)
    px,py=int(cx-t.width/2),int(cy-t.height/2); base=np.asarray(im.crop((px,py,px+t.width,py+t.height))).astype(float)
    k=np.asarray(t).astype(float)[...,None]/255*.93; lum=base.mean(2,keepdims=True)/170 # lipatan kain tetap tampak di atas tulisan
    im.paste(Image.fromarray((base*(1-k)+np.array(col)*np.clip(lum,.6,1.2)*k).clip(0,255).astype('uint8')),(px,py))
b=np.asarray(im).astype(float); blue=np.clip((b[...,2]-b[...,0]-40)/50,0,1)[...,None]; g=b.mean(2,keepdims=True); im=Image.fromarray((b*(1-blue)+((b*.62+g*.38)*np.array([.72,.74,.76]))*blue).clip(0,255).astype('uint8')) # biru dongker, tidak menyala
text(im,'DCKPKP',450*S,236*S,146*S,180,(16,34,84),1.25)
text(im,'DCKPKP',540*S,487*S,64*S,0,(16,34,84),1.2)
r=im.crop((int(445*S),int(790*S),int(478*S),int(812*S))).resize((3,2)).resize((int(478*S)-int(445*S),int(812*S)-int(790*S))); im.paste(r,(int(445*S),int(790*S))) # hapus merek radio
im.save(D+'m108_body_color.new.webp',quality=86,method=6)
h=Image.open(D+'m108_head_color.webp').convert('RGB'); a=np.asarray(h).astype(float); H=a.shape[0]
y,x=np.mgrid[0:H,0:H]/H*900
from PIL import ImageFilter
m=Image.new('L',(900,900),0); d=ImageDraw.Draw(m)
L=[(0,0),(450,0),(450,92),(424,104),(385,120),(325,140),(300,175),(288,235),(272,262),(165,262),(152,340),(140,400),(60,410),(0,400)]
for P in (L,[(900-a,b) for a,b in L]): d.polygon(P,fill=255)
hair=np.asarray(m.filter(ImageFilter.GaussianBlur(9)).resize((H,H)))/255.
a=a*(1-hair[...,None]*np.array([.52,.5,.46]))*np.where((y<700)[...,None],np.array([1.,.965,.92]),1)
Image.fromarray(a.clip(0,255).astype('uint8')).save(D+'m108_head_color.new.webp',quality=86,method=6)
