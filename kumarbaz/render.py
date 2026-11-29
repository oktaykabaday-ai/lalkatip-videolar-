# -*- coding: utf-8 -*-
"""KUMARBAZ bölüm render'ı.
Kullanım:
  python3 kumarbaz/render.py --bolum 1 --ses <klasör> --out out.mp4 [--songs songs]
<klasör> içinde s00.wav, s01.wav ... (her sahnenin anlatım cümlesi, bolumler.py sırası; Kaan sesi).
Ses yoksa (Speko yoksa) --sessiz verilir; sahneler cümle uzunluğuna göre zamanlanır, sadece altyazı.
"""
import argparse, math, os, random, subprocess, sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bolumler import BOLUMLER, SERI

W, H, FPS = 1080, 1920, 30
SAFE_B = 1420      # alt %25 boş
SAFE_R = 930       # sağ 150px boş
CX = 470           # yazı merkezi (sağ şeride kaymasın)
SR = 44100

RED = (190, 22, 32); GOLD = (222, 176, 70); WHITE = (242, 238, 230)
FELT = (18, 52, 38); BG = (8, 7, 11)

FD = "/usr/share/fonts/opentype/inter/"
FS = "/usr/share/fonts/truetype/dejavu/"
def F(name, size):
    return ImageFont.truetype(name, size)
F_CAP = lambda s: F(FD + "Inter-Black.otf", s)
F_BOLD = lambda s: F(FD + "Inter-ExtraBold.otf", s)
F_SER = lambda s: F(FS + "DejaVuSerif-Bold.ttf", s)
F_SYM = lambda s: F(FS + "DejaVuSans-Bold.ttf", s) if os.path.exists(FS + "DejaVuSans-Bold.ttf") else F(FS + "DejaVuSerif-Bold.ttf", s)

rng = np.random.default_rng(7)

# ---------- ortak dokular ----------
def make_smoke():
    a = rng.random((H // 16, W // 16)).astype(np.float32)
    img = Image.fromarray((a * 255).astype(np.uint8)).resize((W, H * 2), Image.BICUBIC).filter(ImageFilter.GaussianBlur(40))
    return np.asarray(img).astype(np.float32) / 255.0
SMOKE = make_smoke()
GRAIN = [(rng.standard_normal((H // 2, W // 2)) * 4).astype(np.float32) for _ in range(6)]

def ease(x):
    x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)

def text_center(d, xy, s, font, fill, stroke=0, sfill=(0, 0, 0)):
    b = d.textbbox((0, 0), s, font=font, stroke_width=stroke)
    w, h = b[2] - b[0], b[3] - b[1]
    d.text((xy[0] - w / 2 - b[0], xy[1] - h / 2 - b[1]), s, font=font, fill=fill, stroke_width=stroke, stroke_fill=sfill)
    return w, h

def fit_font(mk, s, maxw, start):
    sz = start
    while sz > 20:
        f = mk(sz)
        if f.getbbox(s)[2] <= maxw: return f
        sz -= 4
    return mk(sz)

def spotlight(img, cx, cy, r, strength=0.85):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    m = np.exp(-(((xx - cx) / r) ** 2 + ((yy - cy) / (r * 1.25)) ** 2))
    a = np.asarray(img).astype(np.float32)
    a = a * (1 - strength + strength * m[..., None])
    return a

# ---------- çizim yardımcıları ----------
def draw_card(d, x, y, w, h, label, face_up=True, glow=None):
    if glow:
        for k in range(10, 0, -2):
            d.rounded_rectangle((x - k, y - k, x + w + k, y + h + k), radius=18 + k, outline=glow + (0,), width=2)
            d.rounded_rectangle((x - k, y - k, x + w + k, y + h + k), radius=18 + k, outline=glow, width=1)
    if not face_up:
        d.rounded_rectangle((x, y, x + w, y + h), radius=min(16, int(w / 2) - 1), fill=(120, 14, 22), outline=GOLD, width=4)
        for i in range(6):
            if w - 28 - i * 12 < 8 or h - 28 - i * 12 < 8: break
            d.rounded_rectangle((x + 14 + i * 6, y + 14 + i * 6, x + w - 14 - i * 6, y + h - 14 - i * 6), radius=10, outline=(160, 40, 40))
        return
    d.rounded_rectangle((x, y, x + w, y + h), radius=min(16, int(w / 2) - 1), fill=(246, 242, 232), outline=(40, 40, 40), width=3)
    if w < h * 0.4: return
    rank, suit = label[:-1], label[-1]
    col = (200, 20, 30) if suit in "♥♦" else (20, 20, 24)
    fr = F_SER(int(h * 0.20)); fsu = F_SYM(int(h * 0.42)); fsm = F_SYM(int(h * 0.16))
    d.text((x + 12, y + 8), rank, font=fr, fill=col)
    d.text((x + 14, y + 8 + int(h * 0.22)), suit, font=fsm, fill=col)
    text_center(d, (x + w / 2, y + h / 2 + 8), suit, fsu, col)

def felek_figure(d, cx, top, scale=1.0, smile=0.0, eyes=1.0):
    s = scale
    # omuz/ceket
    d.polygon([(cx - 260 * s, top + 520 * s), (cx - 170 * s, top + 250 * s), (cx + 170 * s, top + 250 * s), (cx + 260 * s, top + 520 * s)], fill=WHITE)
    # yaka (siyah gömlek V)
    d.polygon([(cx - 70 * s, top + 250 * s), (cx, top + 470 * s), (cx + 70 * s, top + 250 * s)], fill=(14, 12, 14))
    d.line([(cx - 70 * s, top + 250 * s), (cx - 120 * s, top + 420 * s)], fill=(200, 196, 188), width=max(2, int(5 * s)))
    d.line([(cx + 70 * s, top + 250 * s), (cx + 120 * s, top + 420 * s)], fill=(200, 196, 188), width=max(2, int(5 * s)))
    # boyun + kafa (gölgede)
    d.rectangle((cx - 38 * s, top + 190 * s, cx + 38 * s, top + 260 * s), fill=(20, 16, 18))
    d.ellipse((cx - 99 * s, top + 16 * s, cx + 99 * s, top + 234 * s), fill=(70, 62, 60))   # kenar ışığı
    d.ellipse((cx - 95 * s, top + 20 * s, cx + 95 * s, top + 230 * s), fill=(16, 13, 15))
    # şapka (başa oturan fötr)
    d.ellipse((cx - 150 * s, top + 52 * s, cx + 150 * s, top + 92 * s), fill=(235, 230, 222))
    d.rounded_rectangle((cx - 88 * s, top - 30 * s, cx + 88 * s, top + 74 * s), radius=int(22 * s), fill=(235, 230, 222))
    d.rectangle((cx - 88 * s, top + 44 * s, cx + 88 * s, top + 64 * s), fill=(20, 16, 18))
    # gözler
    if eyes > 0:
        g = tuple(int(c * eyes) for c in (255, 210, 120))
        for ex in (-38, 38):
            d.ellipse((cx + (ex - 11) * s, top + 118 * s, cx + (ex + 11) * s, top + 128 * s), fill=g)
    if smile > 0:
        w = 55 * s * smile
        d.arc((cx - w, top + 140 * s, cx + w, top + 190 * s), 15, 165, fill=(230, 225, 215), width=max(2, int(4 * s)))

def kenan_silhouette(d, cx, by, scale=1.0, col=(6, 5, 8)):
    s = scale
    d.ellipse((cx - 42 * s, by - 330 * s, cx + 42 * s, by - 240 * s), fill=col)
    d.polygon([(cx - 95 * s, by - 60 * s), (cx - 80 * s, by - 235 * s), (cx + 80 * s, by - 235 * s), (cx + 95 * s, by - 60 * s)], fill=col)
    d.rectangle((cx - 70 * s, by - 70 * s, cx - 15 * s, by), fill=col)
    d.rectangle((cx + 15 * s, by - 70 * s, cx + 70 * s, by), fill=col)

# ---------- sahneler: her biri (t, dur, p, ctx) -> PIL.Image ----------
def bg_base(col=BG):
    return Image.new("RGB", (W, H), col)

def sc_kapi(t, dur, p, ctx):
    im = bg_base((10, 9, 12)); d = ImageDraw.Draw(im)
    # tuğla duvar
    for row in range(0, 1500, 46):
        off = 0 if (row // 46) % 2 == 0 else 60
        for col in range(-120, W + 120, 120):
            v = 22 + ((row * 7 + col * 3) % 13)
            d.rectangle((col + off, row, col + off + 114, row + 40), fill=(v + 6, v - 2, v - 4))
    # kapı
    d.rectangle((300, 520, 640, 1180), fill=(26, 24, 28), outline=(60, 56, 60), width=6)
    if p.get("acil"):
        k = ease(t / max(dur * 0.8, .1))
        d.rectangle((306, 526, 634, 1174), fill=(150, 20, 24))
        d.polygon([(470, 700), (420, 1174), (520, 1174)], fill=(220, 60, 50))
        wpan = int(328 * (1 - k))
        if wpan > 6: d.rectangle((306, 526, 306 + wpan, 1174), fill=(26, 24, 28), outline=(60, 56, 60), width=4)
    else:
        for yy in (640, 860, 1080): d.line([(310, yy), (630, yy)], fill=(44, 42, 46), width=4)
    if p.get("kagit"):
        d.polygon([(400, 700), (540, 690), (548, 880), (408, 890)], fill=(225, 220, 205))
        text_center(d, (474, 735), "HACİZ", F_BOLD(34), (170, 20, 26))
        for j in range(5): d.line([(420, 775 + j * 20), (530, 770 + j * 20)], fill=(120, 116, 108), width=3)
    # kırmızı lamba
    on = 1.0 if p.get("isik") else (0.55 + 0.45 * (math.sin(t * 9) > -0.2))
    d.ellipse((445, 430, 495, 480), fill=tuple(int(c * on) for c in (255, 40, 40)))
    a = np.asarray(im).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    glow = np.exp(-(((xx - 470) / 300) ** 2 + ((yy - 470) / 380) ** 2)) * on
    a[..., 0] += glow * 120; a[..., 1] += glow * 8; a[..., 2] += glow * 10
    # ıslak zemin
    a[1180:1500] *= 0.45
    refl = a[880:1180][::-1] * 0.25
    a[1180:1480] += refl[:300]
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    # yürüyen siluet
    k = ease(t / max(dur, 0.1))
    kenan_silhouette(d, 470, 1500 - 220 * k, scale=1.25 - 0.45 * k)
    return im

def table_base(p):
    im = bg_base(); d = ImageDraw.Draw(im)
    felek_figure(d, 470, 330, scale=1.0, smile=0, eyes=0.8)
    # masa (perspektif elips)
    d.ellipse((-160, 780, 1100, 1700), fill=(90, 14, 20))
    d.ellipse((-120, 810, 1060, 1660), fill=FELT)
    d.ellipse((60, 900, 880, 1540), outline=(40, 90, 62), width=4)
    a = spotlight(im, 470, 900, 520, 0.8)
    return a

def sc_masa(t, dur, p, ctx):
    key = ("masa", p.get("bahis"))
    if key not in ctx: ctx[key] = table_base(p)
    a = ctx[key].copy()
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    # fişler
    k = ease(t / 1.2) if p.get("fis") else 1.0
    bx, by = 470, int(1380 - 160 * k) if p.get("fis") else 1220
    for i in range(7):
        y = by - i * 16
        d.ellipse((bx - 90, y - 26, bx + 90, y + 26), fill=(150, 18, 26) if i % 2 == 0 else (230, 225, 215), outline=GOLD, width=3)
    # bahis levhası
    if p.get("bahis"):
        f = fit_font(F_SER, p["bahis"], 520, 64)
        bb = d.textbbox((0, 0), p["bahis"], font=f)
        w = bb[2] - bb[0] + 70
        d.rounded_rectangle((CX - w / 2, 1000, CX + w / 2, 1090), radius=14, fill=(10, 8, 10), outline=GOLD, width=4)
        text_center(d, (CX, 1045), p["bahis"], f, GOLD)
        text_center(d, (CX, 975), "MASADAKİ", F_BOLD(30), (200, 190, 170))
    return im

def sc_felek(t, dur, p, ctx):
    im = bg_base(); d = ImageDraw.Draw(im)
    z = 1.55 + 0.08 * (t / max(dur, .1))
    sm = ease((t - dur * 0.35) / 0.8) if p.get("gulumse") else 0
    eyes = 0.6 + 0.4 * (math.sin(t * 2.2) * 0.5 + 0.5)
    felek_figure(d, 470, 330, scale=z, smile=sm, eyes=eyes)
    a = spotlight(im, 470, 600, 560, 0.75)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    if p.get("soz"):
        ap = ease((t - 0.2) / 0.5)
        f = fit_font(F_SER, "“" + p["soz"] + "”", 820, 70)
        col = tuple(int(c * ap) for c in GOLD)
        text_center(d, (CX, 1300), "“" + p["soz"] + "”", f, col, stroke=3)
        text_center(d, (CX, 1220), "FELEK", F_BOLD(34), tuple(int(c * ap) for c in (180, 30, 36)))
    return im

def sc_yen(t, dur, p, ctx):
    im = bg_base((12, 10, 12)); d = ImageDraw.Draw(im)
    d.rectangle((0, 1100, W, H), fill=FELT)
    # kartları dağıtan el (koyu takım yeni + el)
    sway = math.sin(t * 3) * 18
    d.polygon([(-50, 640 + sway), (560, 760 + sway), (600, 980 + sway), (-50, 1000 + sway)], fill=(26, 24, 30))
    d.polygon([(500, 750 + sway), (560, 760 + sway), (600, 980 + sway), (540, 990 + sway)], fill=(235, 232, 225))  # manşet
    # el: avuç + parmaklar
    sk = (186, 140, 112)
    d.rounded_rectangle((560, 790 + sway, 730, 960 + sway), radius=50, fill=sk)
    for j in range(4):
        d.rounded_rectangle((700, 790 + sway + j * 40, 850 - j * 12, 826 + sway + j * 40), radius=18, fill=sk)
    d.rounded_rectangle((600, 760 + sway, 700, 800 + sway), radius=18, fill=sk)
    # desteden kartlar uçuyor
    for i in range(5):
        ph = (t * 1.3 + i * 0.2) % 1.0
        x = 760 + ph * 60 - i * 4; y = 900 + ph * 420
        draw_card(d, x - 60, y, 120, 170, "A♠", face_up=False)
    ip = p.get("ipucu", 0)
    # gizli ipucu: sahnenin ortasında 0.6 sn
    mid = dur * 0.55
    if ip and abs(t - mid) < 0.3:
        if ip in (1, 6) or p.get("acik"):
            draw_card(d, 430, 770 + sway, 95, 135, "A♠")      # yenden görünen as
            d.polygon([(400, 750 + sway), (560, 760 + sway), (540, 990 + sway), (400, 960 + sway)], fill=(26, 24, 30))
        if ip in (2, 6):
            draw_card(d, 640, 1150, 150, 210, "Q♥")
            d.line([(645, 1160), (645, 1350)], fill=(90, 90, 90), width=3)
        if ip in (3, 6):
            d.ellipse((690, 860 + sway, 730, 900 + sway), fill=(255, 230, 150))
            draw_card(d, 702, 868 + sway, 18, 24, "K♠")
        if ip in (4, 6):
            d.polygon([(120, 1700), (300, 1660), (320, 1720), (110, 1760)], fill=(30, 26, 22))
        if ip in (5, 6):
            draw_card(d, 250, 1180, 150, 210, "A♥", face_up=False); draw_card(d, 262, 1170, 150, 210, "A♥", face_up=False)
    if p.get("acik") and t > mid:
        draw_card(d, 330, 1180, 190, 270, "A♠", glow=GOLD)
    a = spotlight(im, 620, 900, 520, 0.7)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def sc_kartlar(t, dur, p, ctx):
    im = bg_base((10, 9, 12)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, H), fill=(14, 40, 30))
    fk, kn, win = p["felek"], p["kenan"], p["kazanan"]
    def row(cards, y, t0, glow):
        n = len(cards); cw = min(170, int(820 / n) - 14); ch = int(cw * 1.42)
        total = n * cw + (n - 1) * 14; x0 = CX - total / 2
        for i, c in enumerate(cards):
            ti = t0 + i * 0.28
            k = ease((t - ti) / 0.25)
            x = x0 + i * (cw + 14)
            if k <= 0: draw_card(d, x, y, cw, ch, c, face_up=False)
            elif k < 1:
                sq = abs(1 - 2 * k); w2 = max(4, int(cw * sq))
                draw_card(d, x + (cw - w2) / 2, y, w2, ch, c, face_up=(k > 0.5))
            else: draw_card(d, x, y, cw, ch, c, glow=glow if t > t0 + n * 0.28 + 0.6 else None)
        return y + ch
    half = dur * 0.45
    text_center(d, (CX, 300), "FELEK", F_BOLD(40), (210, 60, 60))
    row(fk, 350, 0.3, GOLD if win == "felek" else None)
    text_center(d, (CX, 860), "KENAN", F_BOLD(40), (220, 200, 160))
    row(kn, 910, half, GOLD if win == "kenan" else None)
    a = spotlight(im, 470, 760, 650, 0.6)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def draw_item(d, esya, cx, cy, s, t):
    if esya == "para":
        for i in range(9):
            x = cx - 330 + (i % 3) * 220; y = cy - 120 + (i // 3) * 130 - (i % 3) * 10
            d.rectangle((x, y, x + 200, y + 105), fill=(60, 112, 74), outline=(205, 225, 195), width=4)
            d.ellipse((x + 75, y + 25, x + 125, y + 80), outline=(205, 225, 195), width=4)
    elif esya == "altin":
        d.ellipse((cx - 170, cy - 60, cx + 170, cy + 200), fill=(90, 60, 30))
        d.polygon([(cx - 70, cy - 60), (cx + 70, cy - 60), (cx + 40, cy - 120), (cx - 40, cy - 120)], fill=(80, 54, 28))
        for i in range(14):
            a = i * 0.9 + t; r = 120 + (i % 3) * 30
            x = cx + math.cos(a) * r; y = cy - 40 + math.sin(a) * 40 - (i % 4) * 18
            d.ellipse((x - 24, y - 24, x + 24, y + 24), fill=GOLD, outline=(150, 110, 30), width=3)
    elif esya == "isim":
        d.rounded_rectangle((cx - 330, cy - 70, cx + 330, cy + 70), radius=16, fill=(40, 30, 10), outline=GOLD, width=6)
        text_center(d, (cx, cy), "KENAN BEY", F_SER(84), GOLD)
    elif esya == "gul":
        d.line([(cx, cy + 40), (cx - 20, cy + 300)], fill=(40, 90, 40), width=10)
        for i in range(7):
            a = i / 7 * 2 * math.pi + t * 0.3
            d.ellipse((cx + math.cos(a) * 40 - 70, cy + math.sin(a) * 30 - 70, cx + math.cos(a) * 40 + 70, cy + math.sin(a) * 30 + 70), fill=(170 - i * 8, 10, 24))
        d.ellipse((cx - 40, cy - 40, cx + 40, cy + 40), fill=(110, 6, 18))
    elif esya == "taht":
        d.rectangle((cx - 150, cy - 260, cx + 150, cy + 60), fill=(110, 16, 24), outline=GOLD, width=6)
        d.rectangle((cx - 190, cy + 40, cx + 190, cy + 110), fill=(80, 12, 18), outline=GOLD, width=6)
        d.rectangle((cx - 170, cy + 110, cx - 140, cy + 260), fill=GOLD); d.rectangle((cx + 140, cy + 110, cx + 170, cy + 260), fill=GOLD)

def sc_odul(t, dur, p, ctx):
    im = bg_base(); d = ImageDraw.Draw(im)
    s = 0.85 + 0.15 * ease(t / 0.6)
    draw_item(d, p["esya"], CX, 760, s, t)
    a = spotlight(im, CX, 760, 520, 0.7)
    if p.get("karanlik"):
        g = a.mean(axis=2, keepdims=True); a = g * np.array([1.0, 0.35, 0.35])
    else:
        # parıltı
        for k in range(12):
            ang = k / 12 * 2 * math.pi + t
            x = int(CX + math.cos(ang) * 330); y = int(760 + math.sin(ang) * 260)
            a[max(0, y - 4):y + 4, max(0, x - 4):x + 4] += 160
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    ap = ease((t - 0.3) / 0.5)
    f = fit_font(F_SER, p["yazi"], 820, 84)
    text_center(d, (CX, 1180), p["yazi"], f, tuple(int(c * ap) for c in (GOLD if not p.get("karanlik") else (220, 70, 70))), stroke=3)
    return im

def sc_ayna(t, dur, p, ctx):
    im = bg_base((10, 9, 12)); d = ImageDraw.Draw(im)
    d.ellipse((190, 300, 750, 1120), fill=GOLD); d.ellipse((215, 325, 725, 1095), fill=(28, 30, 36))
    # yüz siluet
    d.ellipse((370, 470, 570, 720), fill=(14, 12, 14)); d.polygon([(300, 1095), (360, 760), (580, 760), (640, 1095)], fill=(14, 12, 14))
    if p.get("yas") == "yasli":
        for i in range(9): d.arc((372 + i * 3, 470 + i * 2, 568 - i * 3, 650), 190, 350, fill=(200, 200, 200), width=4)
    else:
        d.chord((372, 470, 568, 640), 180, 360, fill=(30, 22, 18))
        sm = ease((t - dur * 0.4) / 0.8)
        if sm > 0: d.arc((430, 620, 510, 680), 20, 160, fill=(220, 210, 200), width=4)
    a = spotlight(im, 470, 700, 480, 0.7)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def sc_anne(t, dur, p, ctx):
    im = bg_base((10, 8, 10)); d = ImageDraw.Draw(im)
    d.rectangle((560, 300, 860, 760), fill=(24, 28, 44)); d.line([(710, 300), (710, 760)], fill=(10, 8, 10), width=10); d.line([(560, 530), (860, 530)], fill=(10, 8, 10), width=10)
    d.rectangle((80, 1000, 900, 1180), fill=(60, 44, 36))
    d.ellipse((140, 900, 330, 1030), fill=(220, 214, 204))
    d.ellipse((170, 860, 300, 980), fill=(18, 14, 14))
    d.arc((165, 850, 305, 960), 190, 350, fill=(210, 210, 210), width=8)
    # mum
    d.rectangle((760, 900, 800, 1000), fill=(230, 220, 190))
    on = 1.0
    if p.get("son"): on = 1.0 - ease((t - dur * 0.6) / 0.4)
    if on > 0.02:
        fl = 1 + 0.15 * math.sin(t * 17)
        d.ellipse((768, 850 - 20 * fl, 792, 900), fill=tuple(int(c * on) for c in (255, 200, 90)))
    a = spotlight(im, 780, 880, 420 * max(on, 0.25), 0.9)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def sc_golge(t, dur, p, ctx):
    im = bg_base((9, 9, 12)); d = ImageDraw.Draw(im)
    d.rectangle((0, 1250, W, H), fill=(26, 26, 30))
    d.rectangle((640, 300, 660, 1250), fill=(40, 40, 44)); d.ellipse((600, 260, 700, 330), fill=(255, 220, 150))
    if p.get("kalabalik"):
        for i in range(5):
            x = (t * 240 + i * 260) % (W + 300) - 150
            kenan_silhouette(d, x, 1300, 0.9, col=(30, 30, 34))
            d.ellipse((x - 120, 1290, x + 120, 1320), fill=(14, 14, 16))  # onların gölgesi var
    kenan_silhouette(d, 430, 1300, 1.1)
    a = spotlight(im, 650, 700, 560, 0.75)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def sc_ceket(t, dur, p, ctx):
    im = bg_base(); d = ImageDraw.Draw(im)
    k = ease(t / max(dur * 0.7, .1))
    kenan_silhouette(d, 470, 1350, 1.5, col=(12, 10, 14))
    # beyaz ceket yukarıdan omuza iniyor
    y = 300 + 700 * k
    d.polygon([(470 - 190, y + 300), (470 - 120, y), (470 + 120, y), (470 + 190, y + 300)], fill=WHITE)
    d.polygon([(470 - 50, y), (470, y + 200), (470 + 50, y)], fill=(12, 10, 14))
    a = spotlight(im, 470, 900, 520, 0.8)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def sc_oylama(t, dur, p, ctx):
    im = bg_base(); d = ImageDraw.Draw(im)
    text_center(d, (CX, 420), "BİR EL DAHA", F_SER(92), GOLD, stroke=3)
    text_center(d, (CX, 530), "OYNASIN MI?", F_SER(92), GOLD, stroke=3)
    for i, (lab, col) in enumerate((("EVET", (40, 140, 70)), ("HAYIR", (170, 26, 34)))):
        x = 250 + i * 440
        pul = 1 + 0.05 * math.sin(t * 6 + i * 3)
        w, h = 190 * pul, 80 * pul
        d.rounded_rectangle((x - w, 700 - h, x + w, 700 + h), radius=30, fill=col, outline=WHITE, width=4)
        text_center(d, (x, 700), lab, F_CAP(70), WHITE)
    text_center(d, (CX, 860), "YORUMLARA YAZ 👇".replace("👇", "↓"), F_BOLD(52), WHITE)
    if p.get("ek"): text_center(d, (CX, 960), p["ek"].replace("👀", ""), F_BOLD(46), (230, 90, 90))
    pul = 1 + 0.06 * math.sin(t * 7)
    w, h = 330 * pul, 68 * pul
    d.rounded_rectangle((CX - w, 1120 - h, CX + w, 1120 + h), radius=40, fill=(204, 0, 0))
    text_center(d, (CX, 1120), "BEĞEN & ABONE OL", F_CAP(int(56 * pul)), WHITE)
    text_center(d, (CX, 1240), "Yeni bölüm her gece 01:15", F_BOLD(40), (200, 190, 170))
    return im

SC = dict(kapi=sc_kapi, masa=sc_masa, felek=sc_felek, yen=sc_yen, kartlar=sc_kartlar, odul=sc_odul,
          ayna=sc_ayna, anne=sc_anne, golge=sc_golge, ceket=sc_ceket, oylama=sc_oylama)

# ---------- üst bilgi + altyazı ----------
def overlay(im, b, sarki_ad, cap, hook_alpha=0.0):
    d = ImageDraw.Draw(im)
    text_center(d, (CX, 150), SERI, F_SER(62), RED, stroke=2)
    tag = f"BÖLÜM {b['no']} · {b['ad']}"
    f = F_BOLD(34); bb = d.textbbox((0, 0), tag, font=f); w = bb[2] - bb[0] + 40
    d.rounded_rectangle((CX - w / 2, 195, CX + w / 2, 245), radius=10, fill=(170, 20, 28))
    text_center(d, (CX, 220), tag, f, WHITE)
    d.text((40, 66), "♪", font=F_SYM(32), fill=GOLD)
    d.text((72, 70), "Müzik: Lâl Kâtip – " + sarki_ad, font=F_BOLD(28), fill=(200, 190, 170))
    if cap:
        fc = fit_font(F_CAP, cap, 840, 66)
        text_center(d, (CX, 1340), cap, fc, WHITE, stroke=6, sfill=(0, 0, 0))
    if hook_alpha > 0:
        a = np.asarray(im).astype(np.float32) * (1 - 0.6 * hook_alpha)
        im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im)
        l1, l2 = b["hook"]
        f1 = fit_font(F_CAP, l1, 860, 104); f2 = fit_font(F_CAP, l2, 860, 104)
        text_center(d, (CX, 720), l1, f1, tuple(int(c * hook_alpha) for c in WHITE), stroke=6)
        text_center(d, (CX, 860), l2, f2, tuple(int(c * hook_alpha) for c in GOLD), stroke=6)
    return im

def finish(im, t):
    a = np.asarray(im).astype(np.float32)
    sm = SMOKE[int((t * 40) % H): int((t * 40) % H) + H]
    if sm.shape[0] < H: sm = np.vstack([sm, SMOKE[:H - sm.shape[0]]])
    a += sm[..., None] * 26
    g = GRAIN[(int(t * FPS) // 4) % len(GRAIN)]
    g = np.kron(g, np.ones((2, 2), np.float32))
    a += g[..., None]
    # vinyet
    if not hasattr(finish, "vig"):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        finish.vig = (1 - 0.55 * (((xx - W / 2) / (W * 0.7)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2)).clip(0.25, 1)[..., None]
    a *= finish.vig
    return np.clip(a, 0, 255).astype(np.uint8)

# ---------- ses ----------
def load_wav(path, tempo=1.0):
    af = ["-af", f"atempo={tempo}"] if abs(tempo - 1.0) > 1e-3 else []
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path] + af + ["-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def best_start(song, win_s):
    hop = SR // 2
    e = np.array([np.sqrt(np.mean(song[i:i + hop] ** 2)) for i in range(0, len(song) - hop, hop)])
    n = int(win_s * 2)
    best, bi = -1, 0
    for i in range(int(15 * 2), max(int(15 * 2) + 1, len(e) - n)):
        v = e[i:i + n].mean()
        if v > best: best, bi = v, i
    return max(0, bi * hop - 6 * SR)

def chunks(sentence, n=3):
    w = sentence.split()
    out, cur = [], []
    for x in w:
        cur.append(x)
        if len(cur) >= n or x.endswith((".", "?", "!", ",", ":")):
            out.append(" ".join(cur)); cur = []
    if cur: out.append(" ".join(cur))
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bolum", type=int, required=True)
    ap.add_argument("--ses", default=None)
    ap.add_argument("--out", required=True)
    ap.add_argument("--songs", default=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "songs"))
    ap.add_argument("--sessiz", action="store_true")
    ap.add_argument("--hedef", type=float, default=60.0, help="hedef süre (sn); anlatım gerekirse hafifçe hızlandırılır (en fazla 1.12x)")
    a = ap.parse_args()
    b = next(x for x in BOLUMLER if x["no"] == a.bolum)
    sar = {"laf-i-guzaf": "Laf-ı Güzaf", "harami": "Harami", "kaybedenin-sesini": "Kaybedenin Sesini", "kapi-hala-aralik": "Kapı Hâlâ Aralık",
           "yargila": "Yargıla", "mesafe": "Mesafe", "bir-insan": "Bir İnsan", "bir-harf": "Bir Harf", "kor-kalbim": "Kör Kalbim", "mecburdum": "Mecburdum"}
    HOOK = 2.2; PAD = 0.22
    tempo = 1.0
    if a.ses and not a.sessiz:
        raw = 0.0
        for i in range(len(b["sahneler"])):
            pth = os.path.join(a.ses, f"s{i:02d}.wav")
            if os.path.exists(pth):
                raw += float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", pth], capture_output=True, text=True).stdout)
        budget = a.hedef - HOOK - PAD * len(b["sahneler"]) - 1.0
        if raw > budget: tempo = min(1.12, raw / budget)
        else:
            # kısa bölüm: sahneler arası dramatik nefes (müzik öne çıkar), en fazla 1.4 sn
            PAD = min(1.4, max(0.22, (a.hedef - 1.0 - HOOK - raw) / len(b["sahneler"])))
        print("tempo", round(tempo, 3), "pad", round(PAD, 2))
    voices, durs = [], []
    for i, (_, _, cumle) in enumerate(b["sahneler"]):
        if a.ses and not a.sessiz and os.path.exists(os.path.join(a.ses, f"s{i:02d}.wav")):
            v = load_wav(os.path.join(a.ses, f"s{i:02d}.wav"), tempo)
        else:
            v = np.zeros(int(SR * max(1.6, len(cumle) * 0.065)), np.float32)
        voices.append(v); durs.append(len(v) / SR + PAD)
    # son sahne (oylama) en az 4 sn
    durs[-1] = max(durs[-1], 3.6)
    total = HOOK + sum(durs)
    print("toplam sure", round(total, 2))
    # ses miksi
    N = int(total * SR) + SR
    vo = np.zeros(N, np.float32)
    t0 = HOOK; starts = []
    for v, dd in zip(voices, durs):
        s = int(t0 * SR); vo[s:s + len(v)] += v; starts.append(t0); t0 += dd
    song = load_wav(os.path.join(a.songs, b["sarki"] + ".mp3"))
    st = best_start(song, total)
    mu = song[st:st + N]
    if len(mu) < N: mu = np.concatenate([mu, np.zeros(N - len(mu), np.float32)])
    env = np.abs(vo); k = int(0.25 * SR)
    env = np.convolve(env, np.ones(k) / k, mode="same")
    duck = np.where(env > 0.01, 0.16, 0.42).astype(np.float32)
    duck = np.convolve(duck, np.ones(int(0.3 * SR)) / int(0.3 * SR), mode="same")
    duck[: int(HOOK * SR)] = 0.6
    mix = vo * 1.0 + mu * duck
    fade = int(1.2 * SR); mix[int(total * SR) - fade:int(total * SR)] *= np.linspace(1, 0, fade)
    mix = mix[: int(total * SR)]
    mix = (mix / max(1e-6, np.abs(mix).max()) * 0.92).astype(np.float32)
    wavp = a.out + ".wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", wavp], input=mix.tobytes(), check=True)
    # video
    proc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                             "-i", wavp, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-maxrate", "5M", "-bufsize", "10M", "-pix_fmt", "yuv420p",
                             "-af", "loudnorm=I=-14:TP=-1.0:LRA=11", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE)
    ctx = {}
    nf = int(total * FPS)
    caps = []
    for (tip, p, cumle), s0, dd, v in zip(b["sahneler"], starts, durs, voices):
        cs = chunks(cumle); vd = len(v) / SR; tot = sum(len(c) for c in cs); acc = 0
        for c in cs:
            caps.append((s0 + vd * acc / tot, s0 + vd * (acc + len(c)) / tot, c, tip, p)); acc += len(c)
    for fi in range(nf):
        t = fi / FPS
        if t < HOOK:
            tip, p = b["sahneler"][0][0], b["sahneler"][0][1]
            im = SC[tip](t, HOOK, p, ctx)
            ha = ease(t / 0.3) * (1 - ease((t - HOOK + 0.35) / 0.35))
            im = overlay(im, b, sar[b["sarki"]], None, hook_alpha=max(ha, 0.0))
        else:
            idx = max(i for i, s in enumerate(starts) if s <= t + 1e-6)
            tip, p, _ = b["sahneler"][idx]
            lt = t - starts[idx]
            im = SC[tip](lt, durs[idx], p, ctx)
            cap = None
            for c0, c1, c, ct, cp in caps:
                if c0 <= t < c1 + 0.12: cap = c
            if tip == "felek" and p.get("soz"): cap = None
            if tip == "oylama": cap = None
            im = overlay(im, b, sar[b["sarki"]], cap)
            # sahne geçişi (karartma)
            if lt < 0.12: im = Image.fromarray((np.asarray(im) * (lt / 0.12)).astype(np.uint8))
        proc.stdin.write(finish(im, t).tobytes())
    proc.stdin.close(); proc.wait()
    os.remove(wavp)
    print("ok", a.out)

if __name__ == "__main__":
    main()
