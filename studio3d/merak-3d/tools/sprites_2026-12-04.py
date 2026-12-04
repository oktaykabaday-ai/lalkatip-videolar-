# Merak 4 Ara 2026 (ilişki: ayrılık) sprite'ları: PIL, kalın koyu kontur, düz renk
from PIL import Image, ImageDraw
import math, os
O=(25,20,18,255); os.makedirs('/tmp/mk_img',exist_ok=True)
def save(im,n): im.save('/tmp/mk_img/'+n)
def kalp_pts(cx,cy,s):
    p=[]
    for i in range(200):
        t=i/200*2*math.pi
        x=16*math.sin(t)**3; y=13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t)
        p.append((cx+x*s,cy-y*s))
    return p
# kırık kalp
im=Image.new('RGBA',(560,480),(0,0,0,0)); d=ImageDraw.Draw(im)
L=Image.new('RGBA',im.size,(0,0,0,0)); dl=ImageDraw.Draw(L); dl.polygon(kalp_pts(280,215,14),fill=(225,40,70,255),outline=O,width=14)
crack=[(280,60),(250,150),(300,220),(255,300),(280,430)]
mask=Image.new('L',im.size,0); dm=ImageDraw.Draw(mask); dm.polygon(crack+[(0,480),(0,0)],fill=255)
left=Image.composite(L,Image.new('RGBA',im.size,(0,0,0,0)),mask)
right=Image.composite(Image.new('RGBA',im.size,(0,0,0,0)),L,mask)
im.alpha_composite(left.rotate(6,center=(280,430),translate=(-22,0)))
im.alpha_composite(right.rotate(-6,center=(280,430),translate=(22,0)))
d=ImageDraw.Draw(im); d.ellipse((120,130,175,185),fill=(255,150,170,255))
save(im,'kirik_kalp.png')
# beyin (yandan, kıvrımlı; ödül merkezi parlıyor)
im=Image.new('RGBA',(600,500),(0,0,0,0))
P=(240,160,180,255); D=(170,80,110,255)
blobs=[(120,170,110),(220,120,110),(340,115,110),(450,160,100),(480,260,85),(150,280,105),(270,250,130),(390,280,100),(300,330,90)]
sil=Image.new('RGBA',im.size,(0,0,0,0)); ds=ImageDraw.Draw(sil)
for x,y,r in blobs: ds.ellipse((x-r-12,y-r-12,x+r+12,y+r+12),fill=O)
ds.polygon([(330,340),(380,340),(420,470),(360,470)],fill=O)
for x,y,r in blobs: ds.ellipse((x-r,y-r,x+r,y+r),fill=P)
ds.polygon([(340,350),(372,350),(405,458),(372,458)],fill=(220,140,160,255))
d=ImageDraw.Draw(sil)
for x,y,r in [(150,150,50),(250,110,45),(360,110,50),(440,180,45),(180,270,55),(420,280,45),(280,180,40)]:
    d.arc((x-r,y-r,x+r,y+r),20,250,fill=D,width=9)
d.arc((60,230,520,330),190,350,fill=D,width=9)
for r,a in ((80,90),(55,170),(32,255)): d.ellipse((300-r,240-r,300+r,240+r),fill=(255,220,60,a))
im.alpha_composite(sil); save(im,'beyin.png')
# fotoğraf çerçevesi (iki siluet)
im=Image.new('RGBA',(480,560),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rectangle((20,20,460,540),fill=(150,100,60,255),outline=O,width=12)
d.rectangle((70,70,410,490),fill=(170,210,240,255),outline=O,width=8)
for cx,c in ((170,(60,80,140,255)),(310,(190,70,90,255))):
    d.ellipse((cx-45,180,cx+45,270),fill=c,outline=O,width=8)
    d.rounded_rectangle((cx-70,280,cx+70,490),40,fill=c,outline=O,width=8)
d.line([(70,70),(410,490)],fill=(255,255,255,200),width=10)
save(im,'cerceve.png')
# telefon (profil ekranı)
im=Image.new('RGBA',(300,560),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((20,20,280,540),40,fill=(40,44,56,255),outline=O,width=12)
d.rounded_rectangle((44,70,256,470),16,fill=(120,190,255,255))
d.ellipse((105,95,195,185),fill=(230,245,255,255),outline=O,width=6)
for k in range(3): d.rounded_rectangle((64,210+k*85,236,270+k*85),12,fill=(230,245,255,255))
d.ellipse((130,485,170,525),fill=(90,95,110,255))
save(im,'telefon.png')
# yara bantlı kalp (iyileşiyor)
im=Image.new('RGBA',(560,480),(0,0,0,0)); d=ImageDraw.Draw(im)
d.polygon(kalp_pts(280,215,14),fill=(235,70,95,255),outline=O,width=14)
B=Image.new('RGBA',(300,100),(0,0,0,0)); db=ImageDraw.Draw(B)
db.rounded_rectangle((4,4,296,96),40,fill=(245,205,150,255),outline=O,width=8); db.rectangle((110,14,190,86),fill=(230,180,130,255))
for x in (130,150,170):
    for y in (35,65): db.ellipse((x-5,y-5,x+5,y+5),fill=(190,140,100,255))
im.alpha_composite(B.rotate(35,expand=True),(130,90))
save(im,'bantli_kalp.png')
print('ok')
