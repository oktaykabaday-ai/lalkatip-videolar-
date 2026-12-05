# Trabzon (5 Ara 2026) sprite'ları — PIL, kalın koyu kontur, düz renk
from PIL import Image, ImageDraw
O=(25,20,18,255)
def save(im,n): im.save('/tmp/mk_img/'+n)
# Trabzon hurması (cennet hurması): turuncu, dört yapraklı çanak
im=Image.new('RGBA',(420,440),(0,0,0,0)); d=ImageDraw.Draw(im)
d.ellipse((30,90,390,420),fill=(240,120,30,255),outline=O,width=14)
d.ellipse((90,150,170,230),fill=(255,175,90,255))
for p in [[(210,110),(110,60),(150,120)],[(210,110),(310,60),(270,120)],[(210,110),(170,30),(200,95)],[(210,110),(250,30),(220,95)]]:
    d.polygon(p,fill=(70,120,50,255),outline=O,width=8)
d.rectangle((198,40,222,100),fill=(90,60,30,255),outline=O,width=6)
save(im,'hurma.png')
# Karadeniz kemençesi: dar uzun gövde, 3 tel, yay
im=Image.new('RGBA',(360,900),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((150,20,210,170),20,fill=(120,70,35,255),outline=O,width=10)   # burgu yeri
for y in (60,100,140): d.line([(120,y),(240,y)],fill=O,width=12)
d.polygon([(130,170),(230,170),(250,820),(110,820)],fill=(150,90,45,255),outline=O)
d.rounded_rectangle((110,170,250,860),40,fill=(160,95,48,255),outline=O,width=12)
d.ellipse((140,560,175,600),fill=O); d.ellipse((185,560,220,600),fill=O)           # ses delikleri
d.rectangle((150,700,210,716),fill=(230,200,140,255),outline=O,width=5)             # köprü
for x in (165,180,195): d.line([(x,170),(x,840)],fill=(235,235,235,255),width=4)
d.line([(20,520),(340,330)],fill=(90,55,25,255),width=12); d.line([(30,535),(330,355)],fill=(245,235,210,255),width=5)  # yay
save(im,'kemence.png')
