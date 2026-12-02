# Merak 2 Ara 2026 (ilişki) sprite'ları: PIL, kalın koyu kontur, düz renk
from PIL import Image, ImageDraw
import math
O=(25,20,18,255)
def save(im,n): im.save('/tmp/mk_img/'+n)
# telefon (ekran ışıklı)
im=Image.new('RGBA',(300,560),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((20,20,280,540),40,fill=(40,44,56,255),outline=O,width=12)
d.rounded_rectangle((44,70,256,470),16,fill=(120,190,255,255))
for k in range(4): d.rounded_rectangle((64,100+k*85,236,160+k*85),12,fill=(230,245,255,255))
d.ellipse((130,485,170,525),fill=(90,95,110,255))
save(im,'telefon.png')
# kalp
im=Image.new('RGBA',(500,460),(0,0,0,0)); d=ImageDraw.Draw(im)
pts=[]
for i in range(200):
    t=i/200*2*math.pi
    x=16*math.sin(t)**3; y=13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t)
    pts.append((250+x*14,210-y*14))
d.polygon(pts,fill=(225,40,70,255),outline=O,width=14)
d.ellipse((140,120,200,180),fill=(255,150,170,255))
save(im,'kalp.png')
# kuş (şuna bak!)
im=Image.new('RGBA',(520,380),(0,0,0,0)); d=ImageDraw.Draw(im)
d.polygon([(200,170),(330,40),(360,170)],fill=(60,150,220,255),outline=O,width=10)  # kanat
d.ellipse((120,140,400,320),fill=(80,170,240,255),outline=O,width=12)
d.ellipse((330,110,470,240),fill=(80,170,240,255),outline=O,width=12)
d.polygon([(460,160),(515,185),(458,205)],fill=(250,190,40,255),outline=O,width=8)
d.ellipse((400,150,430,180),fill=O)
d.polygon([(130,220),(20,180),(40,260)],fill=(60,150,220,255),outline=O,width=10)
for x in (230,290): d.line([(x,315),(x,370)],fill=(250,190,40,255),width=10)
save(im,'kus.png')
# kutlama (konfeti + yıldız)
im=Image.new('RGBA',(520,520),(0,0,0,0)); d=ImageDraw.Draw(im)
cx,cy=260,260
st=[(cx+(150 if i%2==0 else 65)*math.cos(-math.pi/2+i*math.pi/5),cy+(150 if i%2==0 else 65)*math.sin(-math.pi/2+i*math.pi/5)) for i in range(10)]
d.polygon(st,fill=(250,200,40,255),outline=O,width=12)
cols=[(230,60,90),(60,170,230),(90,200,110),(250,140,40),(170,90,220)]
for i in range(26):
    a=i*2.4; r=190+(i*37)%60; x=cx+r*math.cos(a); y=cy+r*math.sin(a)
    d.rounded_rectangle((x-14,y-7,x+14,y+7),4,fill=cols[i%5]+(255,),outline=O,width=3)
save(im,'kutlama.png')
# göz deviren yüz + yasak işareti
im=Image.new('RGBA',(520,520),(0,0,0,0)); d=ImageDraw.Draw(im)
d.ellipse((70,70,450,450),fill=(250,205,90,255),outline=O,width=12)
for x in (190,330):
    d.ellipse((x-50,160,x+50,250),fill=(255,255,255,255),outline=O,width=8)
    d.ellipse((x-22,160,x+22,196),fill=O)
d.arc((180,300,340,360),200,340,fill=O,width=12)
d.ellipse((30,30,490,490),outline=(220,30,40,255),width=34)
d.line([(110,110),(410,410)],fill=(220,30,40,255),width=34)
save(im,'gozdevir.png')
# konuşma balonu "!"
im=Image.new('RGBA',(460,400),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((20,20,440,300),70,fill=(255,255,255,255),outline=O,width=12)
d.polygon([(120,290),(90,385),(200,295)],fill=(255,255,255,255),outline=O,width=12)
d.rectangle((110,280,205,300),fill=(255,255,255,255))
for k,x in enumerate((140,230,320)): d.ellipse((x-30,130,x+30,190),fill=[(225,40,70,255),(250,190,40,255),(60,150,220,255)][k])
save(im,'balon.png')
print('ok')
