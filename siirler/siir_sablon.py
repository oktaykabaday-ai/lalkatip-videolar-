from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
W,H=1080,1920
# koyu bordo arka plan + vinyet + hafif doku
y,x=np.mgrid[0:H,0:W].astype(np.float32)
cx,cy=W/2,H*0.42
d=np.sqrt(((x-cx)/W)**2+((y-cy)/H)**2)
base=np.array([48,6,10],np.float32); edge=np.array([14,1,3],np.float32)
t=np.clip(d/0.75,0,1)[...,None]
img=base*(1-t)+edge*t
rng=np.random.default_rng(7)
img+=rng.normal(0,3.0,(H,W,1))
im=Image.fromarray(np.clip(img,0,255).astype(np.uint8))
# hafif bulanık lekeler (derinlik)
glow=Image.new("L",(W//4,H//4),0); g=ImageDraw.Draw(glow)
for (a,b,r) in [(60,120,90),(200,300,110),(80,380,70)]:
    g.ellipse([a-r,b-r,a+r,b+r],fill=40)
glow=glow.filter(ImageFilter.GaussianBlur(30)).resize((W,H))
red=Image.new("RGB",(W,H),(90,14,20))
im=Image.composite(red,im,glow.point(lambda v:v//2))
dr=ImageDraw.Draw(im)
F="/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"
FI="/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf"
FB="/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf"
body=ImageFont.truetype(F,52); ref=ImageFont.truetype(FI,52); sig=ImageFont.truetype(FB,50)
title=ImageFont.truetype(FI,40)
stanzas=[
["Ey gönlümün sabah açan güneşi","Gölgende üşüdüm, söndü ateşi","Bilmem kimden aldın bu cefa işi","Gülü ele, dikeni bana yazdın"],
["Kapına bıraktım bütün gururu","Sensiz kalbimin her bahçesi kuru","Kimlere dağıttın benim huzuru","Sevinci ele, hüznü bana yazdın"],
["Her gece adını andım duada","Bir umut aradım bitmez rüyada","Sana yandım ben bu sessiz sevdada","Sözleri ele, sükûtu bana yazdın"],
["Taş olsa erirdi bu bekleyişle","Viran oldum ben her bir gidişle","Ben seni süsledim bin bir gülüşle","Visali ele, hicranı bana yazdın"],
]
X=88; LH=60; GAP=36
y0=210
def txt(xy,s,f,fill=(246,238,232)):
    dr.text((xy[0]+2,xy[1]+3),s,font=f,fill=(0,0,0))
    dr.text(xy,s,font=f,fill=fill)
txt((X,y0),"— Bana Yazdın —",title,(225,190,180))
yy=y0+90
mx=0
for st in stanzas:
    for i,l in enumerate(st):
        f=ref if i==3 else body
        col=(240,200,190) if i==3 else (246,238,232)
        txt((X,yy),l,f,col); mx=max(mx,dr.textlength(l,font=f)+X)
        yy+=LH
    yy+=GAP
print("son y",yy,"max x",mx)
# imza + süs
s="Lâl Kâtip"; sw=dr.textlength(s,font=sig)
sy=yy+10
txt(((W-sw)/2,sy),s,sig,(250,244,238))
oy=sy+80; c=W/2
dr.line([(c-170,oy),(c-30,oy)],fill=(220,200,195),width=2)
dr.line([(c+30,oy),(c+170,oy)],fill=(220,200,195),width=2)
for k,(dx,r) in enumerate([(0,14),(-22,8),(22,8)]):
    for a in range(5):
        import math
        ang=a*2*math.pi/5-math.pi/2
        px=c+dx+math.cos(ang)*r; py=oy+math.sin(ang)*r
        dr.ellipse([px-r*0.55,py-r*0.55,px+r*0.55,py+r*0.55],fill=(240,232,228))
    dr.ellipse([c+dx-3,oy-3,c+dx+3,oy+3],fill=(180,150,60))
im.save("Bana Yazdın.jpg",quality=93)
print("ok",oy)
