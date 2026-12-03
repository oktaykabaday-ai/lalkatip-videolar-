# Gaziantep (3 Ara 2026) sprite'ları — PIL, kalın koyu kontur, düz renk
from PIL import Image, ImageDraw, ImageFont
import math
O=(25,20,18,255)
F='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def save(im,n): im.save('/tmp/mk_img/'+n)
# yemeni (kırmızı deri, yassı, burnu hafif kalkık), yandan
im=Image.new('RGBA',(640,300),(0,0,0,0)); d=ImageDraw.Draw(im)
d.polygon([(40,230),(600,230),(610,250),(30,255)],fill=(90,55,30,255),outline=O)          # gön taban
d.line([(30,252),(610,248)],fill=O,width=10)
d.polygon([(60,228),(90,130),(220,95),(420,110),(560,170),(605,228)],fill=(190,40,40,255),outline=O,width=10)
d.polygon([(90,130),(160,105),(190,170),(110,200)],fill=(60,25,20,255),outline=O,width=8)  # ağız (ayak girişi)
for x in range(240,560,36): d.line([(x,130+ (x-240)*0.2),(x+10,224)],fill=(150,25,25,255),width=5)  # dikiş
d.line([(200,215),(590,215)],fill=(240,200,90,255),width=6)
save(im,'yemeni.png')
# sevimli pire
im=Image.new('RGBA',(420,380),(0,0,0,0)); d=ImageDraw.Draw(im)
for k in range(3):
    d.line([(150+k*50,250),(110+k*60,345)],fill=O,width=12); d.line([(110+k*60,345),(80+k*60,350)],fill=O,width=12)
d.ellipse((90,110,330,280),fill=(150,90,50,255),outline=O,width=12)
d.ellipse((260,90,370,190),fill=(170,105,60,255),outline=O,width=12)
d.ellipse((305,115,340,150),fill=(255,255,255,255),outline=O,width=6); d.ellipse((318,125,334,142),fill=O)
d.line([(340,100),(390,40)],fill=O,width=8); d.line([(320,95),(330,30)],fill=O,width=8)
save(im,'pire.png')
# takvim yaprağı: ŞUBAT = BEŞE
im=Image.new('RGBA',(420,480),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((20,40,400,460),30,fill=(248,244,232,255),outline=O,width=12)
d.rounded_rectangle((20,40,400,150),30,fill=(205,40,45,255),outline=O,width=12)
for x in (110,310): d.rounded_rectangle((x-14,10,x+14,80),10,fill=(90,90,100,255),outline=O,width=6)
f=ImageFont.truetype(F,64); d.text((210,100),"ŞUBAT",font=f,fill=(255,255,255,255),anchor="mm")
f=ImageFont.truetype(F,120); d.text((210,300),"BEŞE",font=f,fill=(30,30,30,255),anchor="mm")
save(im,'takvim.png')
# kitap kapağı (özgün çizim): GÜCCÜK PİRENS
im=Image.new('RGBA',(460,600),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((30,20,440,580),20,fill=(40,70,140,255),outline=O,width=14)
d.rectangle((30,20,70,580),fill=(25,45,95,255)); d.line([(70,20),(70,580)],fill=O,width=8)
f=ImageFont.truetype(F,58); d.text((255,110),"GÜCCÜK",font=f,fill=(250,215,90,255),anchor="mm"); d.text((255,180),"PİRENS",font=f,fill=(250,215,90,255),anchor="mm")
def star(cx,cy,r,c):
    p=[(cx+(r if i%2==0 else r*0.45)*math.cos(-math.pi/2+i*math.pi/5),cy+(r if i%2==0 else r*0.45)*math.sin(-math.pi/2+i*math.pi/5)) for i in range(10)]
    d.polygon(p,fill=c,outline=O)
star(255,380,110,(250,215,90,255)); star(130,280,26,(255,255,255,255)); star(380,500,22,(255,255,255,255))
save(im,'kitap.png')
# eski sicil defteri / tomar: 1769
im=Image.new('RGBA',(520,420),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((40,60,480,380),16,fill=(232,214,170,255),outline=O,width=12)
d.ellipse((10,40,80,400),fill=(210,185,135,255),outline=O,width=10); d.ellipse((440,40,510,400),fill=(210,185,135,255),outline=O,width=10)
for y in range(110,330,34): d.line([(110,y),(410,y)],fill=(120,90,60,255),width=6)
f=ImageFont.truetype(F,84); d.text((260,215),"1769",font=f,fill=(140,30,25,255),anchor="mm")
save(im,'sicil.png')
# kalp (final)
im=Image.new('RGBA',(400,360),(0,0,0,0)); d=ImageDraw.Draw(im)
d.ellipse((30,30,210,210),fill=(220,40,60,255),outline=O,width=12); d.ellipse((190,30,370,210),fill=(220,40,60,255),outline=O,width=12)
d.polygon([(40,150),(360,150),(200,340)],fill=(220,40,60,255)); d.line([(40,150),(200,340),(360,150)],fill=O,width=12)
save(im,'kalp.png')
print("ok")
