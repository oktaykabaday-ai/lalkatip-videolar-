# -*- coding: utf-8 -*-
import math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

S = os.path.dirname(os.path.abspath(__file__))
REPO = "/home/claude/lalkatip-videolar-"
W, H, FPS, SR = 1080, 1920, 30, 44100
CX = 470
RED = (205, 28, 38); GOLD = (240, 190, 60); WHITE = (244, 240, 232); ICE = (150, 200, 235)
FD = "/usr/share/fonts/opentype/inter/"
F_CAP = lambda s: ImageFont.truetype(FD + "Inter-Black.otf", s)
F_BOLD = lambda s: ImageFont.truetype(FD + "Inter-ExtraBold.otf", s)
F_SYM = lambda s: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", s)
SONG = "kaybedenin-sesini"; SONG_AD = "Kaybedenin Sesini"
TEMPO = 1.03
SENT = [
 "Mısırlılar piramitleri yaparken, dünyada hâlâ mamutlar yaşıyordu.",
 "Evet, yanlış duymadın. Tüylü mamutlar buzul çağıyla birlikte yok olmadı.",
 "Sibirya'nın kuzeyindeki Wrangel Adası'nda, son bir mamut sürüsü hayatta kaldı.",
 "Deniz yükselince ada anakaradan koptu. Ve bu sürü, tam altı bin yıl boyunca orada yaşadı.",
 "Keops Piramidi yaklaşık 4.500 yıl önce yapıldı. Son mamutlar ise yaklaşık 4.000 yıl önce öldü.",
 "Yani piramit bittiğinde, mamutların önünde daha 500 yıl kadar vardı.",
 "Ama asıl ilginç olan şu: Bu sürü, sekiz ya da daha az mamuttan başladı. Ve birkaç yüz mamuta kadar çoğaldı.",
 "Bilim insanları yıllarca, akraba çiftleşmesi yüzünden yok olduklarını düşündü. Ama 2024'teki genetik araştırma, asıl sebebin bu olmadığını gösterdi.",
 "Sonları aniden geldi. Bir salgın mı? Bir kasırga mı? Bir yangın mı? Hâlâ kimse bilmiyor.",
 "Sence son mamutları ne yok etti? Yorumlara yaz. Beğenmeyi ve abone olmayı unutma.",
]
rng = np.random.default_rng(3)

def ease(x):
    x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)

def tc(d, xy, s, font, fill, stroke=0, sfill=(0, 0, 0)):
    b = d.textbbox((0, 0), s, font=font, stroke_width=stroke)
    w, h = b[2] - b[0], b[3] - b[1]
    d.text((xy[0] - w / 2 - b[0], xy[1] - h / 2 - b[1]), s, font=font, fill=fill, stroke_width=stroke, stroke_fill=sfill)
    return w, h

def fit(mk, s, maxw, start):
    sz = start
    while sz > 20:
        f = mk(sz)
        if f.getbbox(s)[2] <= maxw: return f
        sz -= 4
    return mk(sz)

def grad(top, bot):
    a = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    g = np.array(top, np.float32) * (1 - a) + np.array(bot, np.float32) * a
    return np.repeat(g, W, axis=1)

BG_NIGHT = grad((6, 10, 22), (14, 22, 40))
BG_DESERT = grad((40, 18, 10), (12, 6, 4))
BG_ICE = grad((8, 20, 34), (30, 52, 70))
BG_DARK = grad((10, 6, 8), (4, 3, 5))
def bgimg(arr): return Image.fromarray(arr.astype(np.uint8))

sm = rng.random((H // 16, W // 16)).astype(np.float32)
SMOKE = np.asarray(Image.fromarray((sm * 255).astype(np.uint8)).resize((W, H * 2), Image.BICUBIC).filter(ImageFilter.GaussianBlur(40))).astype(np.float32) / 255
GRAIN = [np.kron((rng.standard_normal((H // 2, W // 2)) * 4).astype(np.float32), np.ones((2, 2), np.float32)) for _ in range(6)]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
VIG = (1 - 0.55 * (((xx - W / 2) / (W * 0.7)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2)).clip(0.25, 1)[..., None]
SNOW = rng.random((140, 3))

def finish(im, t, smoke=22):
    a = np.asarray(im).astype(np.float32)
    o = int((t * 40) % H); s = SMOKE[o:o + H]
    a += s[..., None] * smoke
    a += GRAIN[(int(t * FPS) // 4) % 6][..., None]
    a *= VIG
    return np.clip(a, 0, 255).astype(np.uint8)

# ---------- çizimler ----------
def mammoth(d, x, y, s, col=(70, 46, 30), tusk=(235, 225, 200), face=1, step=0.0):
    """x,y = ayak tabanı ortası; s ölçek (1 ~ 300px geniş)"""
    f = face
    def P(px, py): return (x + f * px * s, y + py * s)
    # bacaklar
    for i, lx in enumerate([-95, -50, 45, 85]):
        sw = math.sin(step * 6 + i * 1.7) * 8
        d.rounded_rectangle([min(P(lx - 18 + sw, -110)[0], P(lx + 18 + sw, 0)[0]), P(0, -110)[1], max(P(lx - 18 + sw, -110)[0], P(lx + 18 + sw, 0)[0]), y], radius=int(10 * s), fill=tuple(int(c * 0.8) for c in col))
    # gövde
    d.ellipse([min(P(-150, -250)[0], P(110, -80)[0]), P(0, -250)[1], max(P(-150, -250)[0], P(110, -80)[0]), P(0, -80)[1]], fill=col)
    # hörgüç + kafa
    hx, hy = P(95, -235)
    r = 78 * s
    d.ellipse([hx - r, hy - r, hx + r, hy + r], fill=col)
    d.ellipse([P(20, -300)[0] - 70 * s, P(0, -300)[1] - 40 * s, P(20, -300)[0] + 70 * s, P(0, -300)[1] + 50 * s], fill=col)
    # kıllar
    for k in range(-140, 110, 14):
        px, py = P(k, -95)
        d.line([px, py, px + f * 3 * s, py + (28 + (k % 3) * 8) * s], fill=tuple(int(c * 0.7) for c in col), width=max(2, int(5 * s)))
    # hortum
    pts = [P(150, -230), P(175, -170), P(178, -110), P(165, -60), P(185, -40)]
    d.line(pts, fill=col, width=int(36 * s), joint="curve")
    # dişler
    tp = [P(140, -185), P(200, -150), P(240, -175), P(250, -215)]
    d.line(tp, fill=tusk, width=max(3, int(14 * s)), joint="curve")
    # göz
    ex, ey = P(120, -255)
    d.ellipse([ex - 6 * s, ey - 6 * s, ex + 6 * s, ey + 6 * s], fill=(15, 10, 8))

def pyramid(d, cx, by, w, h, light=(225, 170, 90), dark=(150, 100, 50)):
    d.polygon([(cx - w / 2, by), (cx, by - h), (cx + w * 0.12, by)], fill=light)
    d.polygon([(cx + w * 0.12, by), (cx, by - h), (cx + w / 2, by)], fill=dark)
    for k in range(1, 12):
        yk = by - h * k / 12; wk = w / 2 * (1 - k / 12)
        d.line([(cx - wk, yk), (cx + w * 0.12 * (1 - k / 12), yk)], fill=tuple(int(c * 0.85) for c in light), width=2)

def snow(d, t, n=90, col=(230, 240, 255)):
    for i in range(n):
        x0, y0, sp = SNOW[i]
        x = (x0 * W + math.sin(t * 1.3 + i) * 20) % W
        y = (y0 * H + t * (60 + sp * 120)) % H
        r = 2 + sp * 3
        d.ellipse([x - r, y - r, x + r, y + r], fill=col)

def stars(d, t):
    for i in range(70):
        x0, y0, sp = SNOW[i]
        b = int(120 + 100 * math.sin(t * 2 + i))
        d.point((x0 * W, y0 * 900), fill=(b, b, b))

def sun(img, cx, cy, r, col):
    a = np.asarray(img).astype(np.float32)
    m = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (r * r)))[..., None]
    a = a + m * np.array(col, np.float32) * 0.9
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

GLOW_D = sun(bgimg(BG_DESERT), 300, 650, 380, (255, 140, 50))
GLOW_I = sun(bgimg(BG_ICE), 640, 600, 420, (90, 140, 200))

def box(d, cx, cy, txt, font, fill=(0, 0, 0), col=WHITE, pad=26, outline=None):
    b = d.textbbox((0, 0), txt, font=font); w, h = b[2] - b[0], b[3] - b[1]
    d.rounded_rectangle([cx - w / 2 - pad, cy - h / 2 - pad * 0.6, cx + w / 2 + pad, cy + h / 2 + pad * 0.6], radius=16, fill=fill, outline=outline, width=4)
    tc(d, (cx, cy), txt, font, col)

# ---------- sahneler ----------
def sc0(t, dur):
    im = GLOW_D.copy(); d = ImageDraw.Draw(im)
    # sol: piramit, sağ: buzlu mamut paneli kayar
    z = 1 + 0.04 * t
    pyramid(d, 260, 1200, 520 * z, 380 * z)
    pyramid(d, 560, 1210, 300, 210, (200, 150, 80), (130, 85, 45))
    d.rectangle([0, 1200, W, 1300], fill=(120, 80, 40))
    # buz paneli
    p = ease((t - 0.3) / 0.8)
    x0 = int(W - 520 * p)
    ice = Image.fromarray(np.clip(BG_ICE[:, :520] * 1.2, 0, 255).astype(np.uint8))
    di = ImageDraw.Draw(ice)
    snow(di, t, 40)
    di.rectangle([0, 1180, 520, 1300], fill=(210, 225, 240))
    mammoth(di, 210, 1190, 0.95, face=-1, step=t)
    mask = Image.new("L", (520, H), 0); ImageDraw.Draw(mask).polygon([(80, 0), (520, 0), (520, H), (0, H)], fill=255)
    im.paste(ice, (x0, 0), mask)
    return im

def sc1(t, dur):
    im = GLOW_I.copy(); d = ImageDraw.Draw(im)
    d.polygon([(0, 1150), (250, 1000), (520, 1110), (780, 980), (W, 1090), (W, 1300), (0, 1300)], fill=(200, 220, 238))
    mx = 120 + t * 70
    mammoth(d, mx, 1180, 1.1, step=t)
    snow(d, t)
    a = ease((t - 0.6) / 0.4)
    if a > 0:
        f = F_CAP(96)
        tc(d, (CX, 520), "YOK OLDU?", f, (255, 255, 255), stroke=6)
    b = ease((t - 2.0) / 0.25)
    if b > 0:
        d.line([(CX - 300, 560), (CX + 300, 480)], fill=RED, width=18)
        box(d, CX, 700, "YANLIŞ!", F_CAP(110), fill=RED)
    return im

def map_base(d, t):
    # stilize Sibirya kıyısı
    pts = [(-20, 1250), (60, 1100), (150, 1060), (240, 1100), (330, 1010), (430, 1040), (540, 960), (640, 1000), (760, 930), (880, 970), (1000, 900), (1100, 920), (1100, 1400), (-20, 1400)]
    d.polygon(pts, fill=(52, 66, 60))
    d.line(pts[:-2], fill=(120, 150, 130), width=4)
    tc(d, (300, 1200), "SİBİRYA", F_BOLD(54), (150, 170, 150))
    tc(d, (300, 380), "ARKTİK OKYANUSU", F_BOLD(40), (90, 130, 170))

def sc2(t, dur):
    im = bgimg(BG_NIGHT); d = ImageDraw.Draw(im)
    # okyanus dalga çizgileri
    for k in range(10):
        y = 300 + k * 70
        d.line([(x, y + 8 * math.sin(x / 60 + t * 2 + k)) for x in range(0, W, 20)], fill=(25, 45, 75), width=2)
    map_base(d, t)
    ix, iy = 640, 720
    d.ellipse([ix - 110, iy - 50, ix + 110, iy + 50], fill=(70, 86, 78), outline=(140, 170, 150), width=4)
    # konum pini nabız
    for k in range(3):
        r = ((t * 120 + k * 60) % 180)
        al = max(0, 1 - r / 180)
        d.ellipse([ix - r, iy - r * 0.6, ix + r, iy + r * 0.6], outline=(int(240 * al), int(190 * al), int(60 * al)), width=5)
    a = ease((t - 0.8) / 0.4)
    if a > 0:
        box(d, CX, 560, "WRANGEL ADASI", F_CAP(70), fill=(20, 20, 20), col=GOLD, outline=GOLD)
        mammoth(d, ix - 30, iy + 15, 0.22, col=(110, 75, 45))
    return im

def sc3(t, dur):
    im = bgimg(BG_NIGHT); d = ImageDraw.Draw(im)
    map_base(d, t)
    # deniz yükselir: köprü kara kaybolur
    p = ease(t / (dur * 0.5))
    bridge = [(560, 960), (600, 760), (700, 760), (720, 960)]
    if p < 1:
        c = tuple(int(52 + (20 - 52) * p) for _ in range(1)) * 0 + (int(52 * (1 - p) + 18 * p), int(66 * (1 - p) + 34 * p), int(60 * (1 - p) + 60 * p))
        d.polygon(bridge, fill=c)
    ix, iy = 640, 720
    d.ellipse([ix - 110, iy - 50, ix + 110, iy + 50], fill=(70, 86, 78), outline=(140, 170, 150), width=4)
    for k in range(6):
        y = 900 - p * 140 + k * 18
        d.line([(x, y + 6 * math.sin(x / 40 + t * 4 + k)) for x in range(420, 900, 16)], fill=(60, 120, 190), width=3)
    q = ease((t - dur * 0.45) / (dur * 0.4))
    n = int(6000 * q)
    if t > dur * 0.4:
        tc(d, (CX, 470), f"{n:,}".replace(",", ".") + " YIL", F_CAP(130), GOLD, stroke=6)
        tc(d, (CX, 590), "TEK BAŞLARINA", F_BOLD(52), WHITE, stroke=4)
    if t < dur * 0.5:
        tc(d, (CX, 470), "DENİZ YÜKSELİYOR", F_CAP(76), ICE, stroke=5)
    return im

def timeline(d, t, dur, zoom=False):
    y = 860
    x0, x1 = 90, 850
    # MÖ 3000 .. MS 2000 -> x
    def X(yr): return x0 + (yr + 3000) / 5000 * (x1 - x0)
    d.line([(x0, y), (x1, y)], fill=WHITE, width=6)
    for yr in range(-3000, 2001, 1000):
        d.line([(X(yr), y - 14), (X(yr), y + 14)], fill=WHITE, width=4)
        lab = f"MÖ {-yr}" if yr < 0 else ("MS " + str(yr) if yr > 0 else "0")
        tc(d, (X(yr), y + 50), lab, F_BOLD(28), (190, 190, 190))
    return X, y

def sc4(t, dur):
    im = bgimg(BG_DARK); d = ImageDraw.Draw(im)
    X, y = timeline(d, t, dur)
    a = ease((t - 0.2) / 0.6)
    px = X(-2560)
    if a > 0:
        pyramid(d, px, y - 30, 170 * a, 130 * a)
        d.line([(px, y - 20), (px, y + 10)], fill=GOLD, width=6)
        box(d, px + 60, y - 290, "KEOPS · MÖ ~2560", F_BOLD(38), fill=(60, 40, 10), col=GOLD)
    b = ease((t - dur * 0.5) / 0.6)
    mx = X(-2000)
    if b > 0:
        mammoth(d, mx + 30, y + 250, 0.38 * b, col=(120, 80, 50))
        d.line([(mx, y - 10), (mx, y + 110)], fill=RED, width=6)
        box(d, mx + 150, y + 330, "SON MAMUT · MÖ ~2000", F_BOLD(38), fill=(90, 12, 18), col=WHITE)
    tc(d, (CX, 420), "ZAMAN ÇİZELGESİ", F_CAP(62), WHITE, stroke=4)
    return im

def sc5(t, dur):
    im = bgimg(BG_DARK); d = ImageDraw.Draw(im)
    # yakınlaştırılmış çizelge: MÖ 2700 .. MÖ 1800
    y = 900; x0, x1 = 80, 900
    def X(yr): return x0 + (yr + 2700) / 900 * (x1 - x0)
    d.line([(x0, y), (x1, y)], fill=WHITE, width=6)
    for yr in range(-2700, -1799, 100):
        d.line([(X(yr), y - 10), (X(yr), y + 10)], fill=(160, 160, 160), width=3)
    pa, ma = X(-2560), X(-2000)
    pyramid(d, pa, y - 20, 160, 120)
    mammoth(d, ma + 20, y - 15, 0.34, col=(120, 80, 50), step=t)
    p = ease((t - 0.3) / 1.2)
    xe = pa + (ma - pa) * p
    d.line([(pa, y + 70), (xe, y + 70)], fill=GOLD, width=10)
    d.line([(pa, y + 50), (pa, y + 90)], fill=GOLD, width=6)
    if p > 0.98: d.line([(ma, y + 50), (ma, y + 90)], fill=GOLD, width=6)
    if p > 0.3:
        tc(d, ((pa + ma) / 2, y + 160), f"~{int(500 * p)} YIL", F_CAP(110), GOLD, stroke=6)
    tc(d, (CX, 480), "PİRAMİT BİTTİ…", F_CAP(70), WHITE, stroke=4)
    if t > 1.2: tc(d, (CX, 580), "MAMUTLAR HÂLÂ ORADAYDI", F_CAP(58), ICE, stroke=4)
    return im

HERD = [(rng.uniform(80, 880), rng.uniform(700, 1240)) for _ in range(60)]
HERD.sort(key=lambda p: p[1])
def sc6(t, dur):
    im = GLOW_I.copy(); d = ImageDraw.Draw(im)
    d.rectangle([0, 680, W, 1300], fill=(170, 190, 205))
    half = dur * 0.45
    n = 8 if t < half else int(8 + 52 * ease((t - half) / (dur * 0.45)))
    pos = HERD[:n] if t >= half else [(140 + i * 100, 1000 + (i % 2) * 60) for i in range(8)]
    pos = sorted(pos, key=lambda p: p[1])
    for i, (x, y) in enumerate(pos):
        sc = 0.18 + (y - 680) / 620 * 0.16
        mammoth(d, x, y, sc, col=(85 + i % 3 * 10, 56, 36), step=t + i)
    snow(d, t, 50)
    cnt = "8" if t < half else ("8  →  " + str(int(8 + 292 * ease((t - half) / (dur * 0.45)))))
    tc(d, (CX, 470), cnt, F_CAP(110), GOLD, stroke=6)
    tc(d, (CX, 590), "MAMUTLA BAŞLADI" if t < half else "YÜZLERCE MAMUT!", F_BOLD(54), WHITE, stroke=4)
    return im

def sc7(t, dur):
    im = bgimg(BG_NIGHT); d = ImageDraw.Draw(im)
    # DNA sarmalı
    for i in range(40):
        y = 660 + i * 16
        ph = t * 2.2 + i * 0.35
        xa = CX + math.sin(ph) * 170; xb = CX - math.sin(ph) * 170
        z = math.cos(ph)
        if i % 2 == 0: d.line([(xa, y), (xb, y)], fill=(70, 90, 130), width=4)
        ca = (80, 200, 255) if z > 0 else (40, 100, 140); cb = (255, 90, 110) if z < 0 else (130, 45, 60)
        d.ellipse([xa - 11, y - 11, xa + 11, y + 11], fill=ca); d.ellipse([xb - 11, y - 11, xb + 11, y + 11], fill=cb)
    tc(d, (CX, 430), "AKRABA ÇİFTLEŞMESİ?", F_CAP(70), WHITE, stroke=5)
    b = ease((t - dur * 0.5) / 0.3)
    if b > 0:
        d.line([(CX - 360, 455), (CX + 360, 405)], fill=RED, width=14)
        box(d, CX, 560, "ASIL SEBEP DEĞİL", F_CAP(72), fill=RED)
        box(d, CX, 1180, "Cell dergisi · 2024", F_BOLD(40), fill=(15, 15, 20), col=GOLD, outline=GOLD)
    return im

def sc8(t, dur):
    im = bgimg(BG_DARK); d = ImageDraw.Draw(im)
    labels = ["SALGIN?", "KASIRGA?", "YANGIN?"]
    cols = [(60, 140, 70), (70, 110, 180), (210, 90, 30)]
    for i, (lb, c) in enumerate(zip(labels, cols)):
        a = ease((t - 1.2 - i * 0.9) / 0.35)
        if a <= 0: continue
        y = 640 + i * 200
        d.rounded_rectangle([CX - 330, y - 75, CX + 330, y + 75], radius=24, fill=tuple(int(v * 0.35) for v in c), outline=c, width=6)
        tc(d, (CX, y), lb, F_CAP(int(84 * (0.8 + 0.2 * a))), WHITE, stroke=4)
    tc(d, (CX, 450), "ANİ BİR SON", F_CAP(92), RED, stroke=6)
    if t > dur * 0.8:
        tc(d, (CX, 1260), "HÂLÂ BİLİNMİYOR", F_CAP(66), GOLD, stroke=5)
    # şimşek flaşı
    if int(t * 10) in (14, 15, 33):
        return Image.fromarray(np.clip(np.asarray(im).astype(np.int16) + 70, 0, 255).astype(np.uint8))
    return im

def sc9(t, dur):
    im = GLOW_I.copy(); d = ImageDraw.Draw(im)
    d.rectangle([0, 1150, W, 1300], fill=(170, 190, 205))
    mammoth(d, 300, 1200, 0.55, col=(40, 28, 20), step=0)
    snow(d, t, 60)
    a = np.asarray(im).astype(np.float32) * 0.55; im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im)
    tc(d, (CX, 460), "SON MAMUTLARI", F_CAP(96), WHITE, stroke=6)
    tc(d, (CX, 580), "NE YOK ETTİ?", F_CAP(110), GOLD, stroke=6)
    tc(d, (CX, 720), "Yorumlara yaz 👇".replace(" 👇", ""), F_BOLD(64), WHITE, stroke=4)
    pul = 1 + 0.06 * math.sin(t * 7)
    bw, bh = 820 * pul, 170 * pul
    d.rounded_rectangle([CX - bw / 2, 950 - bh / 2, CX + bw / 2, 950 + bh / 2], radius=30, fill=RED, outline=(255, 255, 255), width=5)
    tc(d, (CX, 915), "BEĞENİN VE ABONE", F_CAP(int(62 * pul)), WHITE)
    tc(d, (CX, 985), "OLMAYI UNUTMAYIN", F_CAP(int(62 * pul)), WHITE)
    return im

SC = [sc0, sc1, sc2, sc3, sc4, sc5, sc6, sc7, sc8, sc9]

def overlay(im, cap, src, hook_a=0.0):
    d = ImageDraw.Draw(im)
    d.text((40, 54), "♪", font=F_SYM(30), fill=GOLD)
    d.text((72, 58), "Müzik: Lâl Kâtip – " + SONG_AD, font=F_BOLD(27), fill=(210, 200, 180))
    tc(d, (CX, 150), "LÂL KÂTİP", F_CAP(54), WHITE, stroke=2)
    tag = "BUNU BİLİYOR MUYDUN?"; f = F_BOLD(36); bb = d.textbbox((0, 0), tag, font=f); w = bb[2] - bb[0] + 44
    d.rounded_rectangle((CX - w / 2, 192, CX + w / 2, 246), radius=10, fill=RED)
    tc(d, (CX, 219), tag, f, WHITE)
    if hook_a > 0:
        a = np.asarray(im).astype(np.float32) * (1 - 0.45 * hook_a); im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im)
        c1 = tuple(int(v * hook_a) for v in WHITE); c2 = tuple(int(v * hook_a) for v in GOLD)
        tc(d, (CX, 560), "PİRAMİTLER YAPILIRKEN", fit(F_CAP, "PİRAMİTLER YAPILIRKEN", 860, 96), c1, stroke=7)
        tc(d, (CX, 700), "MAMUTLAR HÂLÂ", fit(F_CAP, "MAMUTLAR HÂLÂ", 860, 120), c2, stroke=7)
        tc(d, (CX, 840), "YAŞIYORDU!", fit(F_CAP, "YAŞIYORDU!", 860, 120), c2, stroke=7)
    if cap:
        fc = fit(F_CAP, cap, 840, 70)
        tc(d, (CX, 1335), cap, fc, WHITE, stroke=7)
    if src:
        tc(d, (CX, 1402), src, F_BOLD(24), (170, 170, 170))
    return im

def load(path, tempo=1.0):
    af = ["-af", f"atempo={tempo}"] if abs(tempo - 1) > 1e-3 else []
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path] + af + ["-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def best_start(song, win):
    m = song.mean(1); hop = SR // 2
    e = np.array([np.sqrt(np.mean(m[i:i + hop] ** 2)) for i in range(0, len(m) - hop, hop)])
    n = int(win * 2); best, bi = -1, 0
    for i in range(30, len(e) - n):
        v = e[i:i + n].mean()
        if v > best: best, bi = v, i
    return max(0, bi * hop - 3 * SR)

def chunks(s, n=3):
    out, cur = [], []
    for x in s.split():
        cur.append(x)
        if len(cur) >= n or x.endswith((".", "?", "!", ",", ":")):
            out.append(" ".join(cur)); cur = []
    if cur: out.append(" ".join(cur))
    return out

def main(out):
    GAP, START, TAIL = 0.18, 0.12, 2.8
    voices = [load(f"{S}/vo/s{i}.wav", TEMPO) for i in range(10)]
    starts = []; t = START
    for v in voices:
        starts.append(t); t += len(v) / SR + GAP
    total = starts[-1] + len(voices[-1]) / SR + TAIL
    print("total", total)
    N = int(total * SR)
    vo = np.zeros((N, 2), np.float32)
    for v, s in zip(voices, starts):
        a = int(s * SR); vo[a:a + len(v)] += v[: N - a]
    song = load(f"{REPO}/songs/{SONG}.mp3")
    st = best_start(song, total)
    print("song start", st / SR)
    mu = song[st:st + N]
    if len(mu) < N: mu = np.vstack([mu, np.zeros((N - len(mu), 2), np.float32)])
    env = np.abs(vo).mean(1); k = int(0.25 * SR)
    env = np.convolve(env, np.ones(k) / k, mode="same")
    duck = np.where(env > 0.004, 0.125, 0.4).astype(np.float32)
    duck[int((total - 3) * SR):] = 0.6
    kk = int(0.3 * SR); duck = np.convolve(duck, np.ones(kk) / kk, mode="same")
    mix = vo * 1.0 + mu * duck[:, None]
    fi = int(0.4 * SR); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
    fo = int(1.5 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
    mix = (mix / max(1e-6, np.abs(mix).max()) * 0.9).astype(np.float32)
    wav = out + ".wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_f32le", wav], input=mix.tobytes(), check=True)
    caps = []
    for i, (s, v, sent) in enumerate(zip(starts, voices, SENT)):
        cs = chunks(sent); vd = len(v) / SR; tot = sum(len(c) for c in cs); acc = 0
        for c in cs:
            caps.append((s + vd * acc / tot, s + vd * (acc + len(c)) / tot, c, i)); acc += len(c)
    SRC = {2: "Kaynak: Dalén vd., Cell (2024)", 3: "Kaynak: Dalén vd., Cell (2024)", 4: "Kaynak: Britannica · Cell (2024)", 5: "Kaynak: Britannica · Cell (2024)",
           6: "Kaynak: Dalén vd., Cell (2024)", 7: "Kaynak: Dalén vd., Cell (2024)", 8: "Kaynak: Dalén vd., Cell (2024)"}
    only = os.environ.get("ONLY")
    proc = None
    if not only:
        proc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", wav,
                                 "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-maxrate", "5M", "-bufsize", "10M", "-pix_fmt", "yuv420p",
                                 "-af", "loudnorm=I=-14:TP=-1.0:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    frames = range(int(total * FPS)) if not only else [int(float(x) * FPS) for x in only.split(",")]
    for fi in frames:
        t = fi / FPS
        idx = max(i for i, s in enumerate(starts) if s <= t + 1e-6) if t >= starts[0] else 0
        lt = t - starts[idx]
        dur = (starts[idx + 1] if idx + 1 < len(starts) else total) - starts[idx]
        im = SC[idx](lt, dur)
        cap = None
        for c0, c1, c, ci in caps:
            if c0 <= t < c1 + 0.1: cap = c
        hook_a = 0.0
        if idx == 0:
            hook_a = ease(t / 0.25) * (1 - ease((t - 3.3) / 0.4)); cap = None
        if idx == 9: cap = None if lt > 0.1 else cap
        im = overlay(im, cap if idx not in (9,) else None, SRC.get(idx), hook_a)
        if idx > 0 and lt < 0.15:
            im = Image.fromarray(np.clip(np.asarray(im).astype(np.float32) * (0.3 + 0.7 * lt / 0.15) + (1 - lt / 0.15) * 90, 0, 255).astype(np.uint8))
        fr = finish(im, t)
        if only:
            Image.fromarray(fr).save(f"{S}/frame_{t:.1f}.png")
        else:
            proc.stdin.write(fr.tobytes())
    if proc:
        proc.stdin.close(); proc.wait()
    print("ok")

if __name__ == "__main__":
    main(sys.argv[1])
