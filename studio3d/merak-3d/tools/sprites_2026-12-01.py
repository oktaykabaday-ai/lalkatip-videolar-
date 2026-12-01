from PIL import Image, ImageDraw
import math
O=(25,20,18,255)
def save(im,n): im.save('/tmp/mk_img/'+n)
# tea glass (ince belli) with red tea
im=Image.new('RGBA',(400,560),(0,0,0,0)); d=ImageDraw.Draw(im)
d.ellipse((60,470,340,540),fill=(200,160,60,255),outline=O,width=10)  # saucer
pts=[(110,80),(290,80),(250,260),(290,460),(110,460),(150,260)]
d.polygon(pts,fill=(235,240,245,200),outline=O,width=12)
d.polygon([(125,140),(275,140),(245,260),(280,450),(120,450),(155,260)],fill=(170,40,20,255))
d.line([(110,80),(290,80)],fill=O,width=12)
save(im,'cay.png')
# sugar lumps (kıtlama)
im=Image.new('RGBA',(420,300),(0,0,0,0)); d=ImageDraw.Draw(im)
for (x,y,s,a) in [(40,120,130,0),(170,90,150,1),(280,150,110,0)]:
    d.polygon([(x,y+s*0.3),(x+s*0.6,y),(x+s,y+s*0.4),(x+s*0.9,y+s),(x+s*0.2,y+s*1.0)],fill=(250,248,240,255),outline=O,width=10)
save(im,'seker.png')
# gavut bowl
im=Image.new('RGBA',(480,330),(0,0,0,0)); d=ImageDraw.Draw(im)
d.ellipse((60,40,420,170),fill=(190,130,60,255),outline=O,width=10)
for i in range(40):
    x=90+(i*53)%300; y=70+(i*31)%70; d.ellipse((x,y,x+16,y+12),fill=(130,80,30,255))
d.chord((40,0,440,300),0,180,fill=(40,90,160,255),outline=O,width=12)
d.rectangle((40,148,440,152),fill=O)
for k in range(5): d.ellipse((90+k*70,200,120+k*70,230),fill=(240,200,70,255))
save(im,'gavut.png')
# black prayer beads (tespih) - Oltu taşı
im=Image.new('RGBA',(460,620),(0,0,0,0)); d=ImageDraw.Draw(im)
cx,cy,r=230,250,170
for i in range(33):
    a=math.pi/2+ (i/33)*2*math.pi*0.92+0.25
    x=cx+r*math.cos(a)*0.8; y=cy+r*math.sin(a)
    d.ellipse((x-24,y-24,x+24,y+24),fill=(30,30,36,255),outline=(10,10,10,255),width=4)
    d.ellipse((x-12,y-14,x-2,y-6),fill=(160,160,175,255))
d.rectangle((215,420,245,500),fill=(30,30,36,255),outline=(10,10,10,255),width=4)
for k in range(6): d.line([(230,500),(200+k*12,600)],fill=(200,40,40,255),width=6)
save(im,'tespih.png')
# wooden door (atasözü)
im=Image.new('RGBA',(360,560),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((20,20,340,540),40,fill=(120,70,35,255),outline=O,width=14)
for x in (110,180,250): d.line([(x,40),(x,520)],fill=(90,50,25,255),width=6)
d.ellipse((270,280,300,310),fill=(230,190,60,255),outline=O,width=5)
save(im,'kapi.png')
# yastık + yorgan (garagura)
im=Image.new('RGBA',(560,320),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((20,120,540,300),40,fill=(170,40,60,255),outline=O,width=12)
for k in range(6): d.ellipse((60+k*80,170,100+k*80,210),fill=(240,200,80,255))
d.rounded_rectangle((40,40,220,150),40,fill=(245,240,230,255),outline=O,width=12)
save(im,'yatak.png')
