import numpy as np, subprocess, math, random, glob
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os
BASE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(BASE, 'assets')
SRC = os.path.join(A, 'muzik.m4a')
LABEL = 'BÖLÜM'
W, H, FPS = 1080, 1920, 30
BLK = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
BLD = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
HAND = '/usr/share/fonts/truetype/freefont/FreeSerifItalic.ttf'
YEL = (245, 190, 60); NAVY = (14, 20, 40); RED = (220, 50, 60)
HAIR = (92, 58, 40); JACK = (232, 178, 52)
def F(p, s): return ImageFont.truetype(p, s)

def zoom(im, z, cx=0.5, cy=0.5):
    w, h = int(W / z), int(H / z); x = int(cx * W - w / 2); y = int(cy * H - h / 2)
    x = max(0, min(W - w, x)); y = max(0, min(H - h, y))
    return im.crop((x, y, x + w, y + h)).resize((W, H), Image.BILINEAR)

BAND = Image.new('RGBA', (W, H)); bd = ImageDraw.Draw(BAND)
for y in range(1240, 1720):
    a = min(1, (y - 1240) / 60, (1720 - y) / 60)
    bd.line([(0, y), (W, y)], fill=NAVY + (int(250 * a),))

def header(clock, red=True):
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 150), fill=(11, 15, 30, 255))
    d.text((40, 40), 'LÂL KÂTİP', font=F(BLD, 30), fill=(230, 230, 235))
    d.rounded_rectangle((36, 84, 330, 124), 20, fill=RED)
    d.text((183, 104), LABEL, font=F(BLK, 22), fill='white', anchor='mm')
    d.text((W - 40, 56), clock, font=F(BLD, 34), fill=RED if red else (230, 230, 235), anchor='rm')
    return im

def sub(parts, y=1440):
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im); f = F(BLK, 52)
    lines = [[]]
    for t, yel in parts:
        for i, chunk in enumerate(t.split('|')):
            if i: lines.append([])
            if chunk: lines[-1].append((chunk, yel))
    for li, line in enumerate(lines):
        tw = sum(d.textlength(c, font=f) for c, _ in line); x = (W - tw) / 2; yy = y + li * 66 - (len(lines) - 1) * 33
        for c, yel in line:
            for dx, dy in [(3, 4), (-2, 0), (2, 0), (0, -2), (0, 2)]:
                d.text((x + dx, yy + dy), c, font=f, fill=(0, 0, 0, 220), anchor='lm')
            d.text((x, yy), c, font=f, fill=YEL if yel else (255, 255, 255), anchor='lm'); x += d.textlength(c, font=f)
    return im

def headline(l1, l2, a=1):
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    for txt, y, col, s in [(l1, 300, (255, 255, 255), 74), (l2, 400, YEL, 70)]:
        f = F(BLK, s)
        while d.textlength(txt, font=f) > 1000: s -= 4; f = F(BLK, s)
        for dx, dy in [(4, 5), (-3, 0), (3, 0)]:
            d.text((W / 2 + dx, y + dy), txt, font=f, fill=(0, 0, 0, int(230 * a)), anchor='mm')
        d.text((W / 2, y), txt, font=f, fill=col + (int(255 * a),), anchor='mm')
    return im

def darkness(im, cx, cy, r, amb=0.12):
    """El feneri: daire dışında karanlık."""
    yy, xx = np.ogrid[:H, :W]
    dist = np.sqrt((xx - cx) ** 2 + ((yy - cy) * 0.85) ** 2)
    m = np.clip(1 - (dist - r * 0.6) / (r * 0.6), 0, 1)
    m = amb + (1 - amb) * m
    a = np.asarray(im.convert('RGB')).astype(np.float32) * m[..., None]
    a[..., 2] *= 1.0; a[..., 0] *= 0.97
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))

# ---------- sahne çizimleri ----------
STONE = (58, 64, 88); STONE_D = (40, 45, 66); STONE_L = (78, 85, 112)

def stone_wall(d, box, seed=1):
    r = random.Random(seed); x0, y0, x1, y1 = box
    d.rectangle(box, fill=STONE)
    y = y0; row = 0
    while y < y1:
        h = 70; x = x0 - (60 if row % 2 else 0)
        while x < x1:
            w = r.randint(110, 170)
            c = r.choice([STONE, STONE_L, STONE_D, STONE])
            d.rectangle((x + 4, y + 4, x + w - 4, y + h - 4), fill=c)
            x += w
        y += h; row += 1

def elif_back(d, cx, by, s=1.0, light=True):
    # sırt dönük Elif: sarı mont, uzun kahverengi saç, kırmızı toka
    d.polygon([(cx - 170 * s, by), (cx + 170 * s, by), (cx + 120 * s, by - 260 * s), (cx - 120 * s, by - 260 * s)], fill=JACK)
    d.rounded_rectangle((cx - 120 * s, by - 280 * s, cx + 120 * s, by - 200 * s), int(40 * s), fill=JACK)
    d.rounded_rectangle((cx - 95 * s, by - 520 * s, cx + 95 * s, by - 150 * s), int(90 * s), fill=HAIR)
    d.ellipse((cx - 100 * s, by - 560 * s, cx + 100 * s, by - 360 * s), fill=HAIR)
    d.rounded_rectangle((cx + 30 * s, by - 500 * s, cx + 62 * s, by - 488 * s), 6, fill=RED)

def scene_stairs():
    im = Image.new('RGB', (W, H), (18, 22, 38)); d = ImageDraw.Draw(im)
    stone_wall(d, (0, 0, W, H), 3)
    # perspektifli basamaklar aşağı iniyor
    for k in range(14):
        t = k / 14; y = 1900 - k * 95; w = 900 * (1 - t * 0.7)
        d.polygon([(W / 2 - w / 2, y), (W / 2 + w / 2, y), (W / 2 + w / 2 * 0.95, y - 70), (W / 2 - w / 2 * 0.95, y - 70)],
                  fill=(70 - k * 3, 74 - k * 3, 96 - k * 3))
        d.line([(W / 2 - w / 2, y), (W / 2 + w / 2, y)], fill=(30, 33, 48), width=6)
    d.rectangle((W / 2 - 150, 0, W / 2 + 150, 560), fill=(6, 8, 14))
    return im

def scene_wall():
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    stone_wall(d, (0, 0, W, H), 9)
    r = random.Random(4)
    for (x, y, w, h, yr) in [(90, 330, 430, 520, '1580'), (560, 280, 430, 560, '1580'), (300, 900, 480, 360, '1580')]:
        d.rectangle((x, y, x + w, y + h), fill=(214, 200, 168), outline=(120, 100, 70), width=6)
        d.ellipse((x + 40, y + 40, x + w - 40, y + w - 40 if h > w else y + h - 90), outline=(90, 70, 50), width=4)
        cx, cy = x + w / 2, y + (min(w, h) / 2)
        for k in range(12):
            a = k * math.pi / 6
            d.line([(cx, cy), (cx + math.cos(a) * (w / 2 - 40), cy + math.sin(a) * (min(w, h) / 2 - 40))], fill=(150, 130, 100), width=2)
        pts = []
        for k in range(22):
            px, py = x + r.randint(60, w - 60), y + r.randint(60, h - 130)
            pts.append((px, py)); rr = r.choice([4, 5, 7])
            d.ellipse((px - rr, py - rr, px + rr, py + rr), fill=(40, 40, 70))
        d.line(pts[:6], fill=(60, 60, 110), width=2)
        d.text((x + w / 2, y + h - 55), yr, font=F(HAND, 64), fill=(150, 30, 30), anchor='mm')
    return im

def scene_desk():
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    stone_wall(d, (0, 0, W, 1100), 5)
    d.rectangle((0, 1100, W, H), fill=(34, 36, 52))
    d.polygon([(120, 1050), (960, 1050), (1040, 1250), (40, 1250)], fill=(110, 76, 50))
    d.rectangle((40, 1250, 1040, 1290), fill=(80, 54, 36))
    d.rectangle((90, 1290, 140, 1700), fill=(80, 54, 36)); d.rectangle((940, 1290, 990, 1700), fill=(80, 54, 36))
    # açık defter
    d.polygon([(300, 1080), (540, 1100), (540, 1220), (280, 1200)], fill=(236, 228, 208))
    d.polygon([(540, 1100), (780, 1080), (800, 1200), (540, 1220)], fill=(228, 220, 198))
    d.line([(540, 1100), (540, 1220)], fill=(150, 140, 120), width=4)
    for k in range(5):
        d.line([(320, 1110 + k * 18), (520, 1125 + k * 18)], fill=(60, 70, 120), width=3)
    # sönmüş mum
    d.rectangle((830, 1010, 870, 1100), fill=(225, 220, 200)); d.line([(850, 1010), (850, 990)], fill=(20, 20, 20), width=4)
    return im

def scene_page(t_write):
    im = Image.new('RGB', (W, H), (232, 224, 204)); d = ImageDraw.Draw(im)
    for y in range(300, 1800, 90): d.line([(60, y), (W - 60, y)], fill=(200, 192, 175), width=2)
    d.line([(150, 150), (150, H)], fill=(210, 150, 150), width=3)
    lines = ['Eğer bunu okuyorsan,', 'ben başaramadım.', '', '— Elif']
    f = F(HAND, 78); r = random.Random(11)
    n = int(t_write)
    cnt = 0
    for li, ln in enumerate(lines):
        x = 175; y = 520 + li * 170
        for ch in ln:
            if cnt >= n: return im
            d.text((x, y + r.randint(-4, 4)), ch, font=f, fill=(35, 45, 110), anchor='ls')
            x += d.textlength(ch, font=f); cnt += 1
    return im

def scene_up(p):
    """Yukarı bakış: kapaktan gelen ışık kapanıyor (p: 0 açık, 1 kapalı)."""
    im = Image.new('RGB', (W, H), (10, 12, 22)); d = ImageDraw.Draw(im)
    for k in range(14):
        t = k / 14; y = 1920 - k * 100; w = 1000 * (1 - t * 0.65)
        d.polygon([(W / 2 - w / 2, y), (W / 2 + w / 2, y), (W / 2 + w / 2 * 0.95, y - 80), (W / 2 - w / 2 * 0.95, y - 80)],
                  fill=(44 + k * 2, 48 + k * 2, 66 + k * 2))
    x0, x1, y0, y1 = 360, 720, 330, 520
    lit = 1 - p
    hh = int((y1 - y0) * lit)
    if hh > 0:
        d.rectangle((x0, y0, x1, y0 + hh), fill=(200, 220, 255))
        lg = Image.new('RGBA', (W, H)); ld = ImageDraw.Draw(lg)
        ld.polygon([(x0, y0 + hh), (x1, y0 + hh), (x1 + 260, 1500), (x0 - 260, 1500)], fill=(180, 205, 255, int(90 * lit)))
        lg = lg.filter(ImageFilter.GaussianBlur(50))
        im = Image.alpha_composite(im.convert('RGBA'), lg).convert('RGB'); d = ImageDraw.Draw(im)
    d.rectangle((x0, y0 + hh, x1, y1), fill=(92, 70, 52), outline=(50, 38, 28), width=6)
    return im

def scene_q():
    im = Image.new('RGB', (W, H), (12, 16, 32)); d = ImageDraw.Draw(im)
    for (y, ttl, sub_, col) in [(520, 'A', 'DEFTERİ OKU', (70, 110, 220)), (900, 'B', 'ÇIKIŞI ARA', (220, 60, 70))]:
        d.rounded_rectangle((110, y, 970, y + 280), 40, fill=col)
        d.ellipse((150, y + 60, 310, y + 220), fill=(255, 255, 255))
        d.text((230, y + 140), ttl, font=F(BLK, 90), fill=col, anchor='mm')
        d.text((620, y + 140), sub_, font=F(BLK, 72), fill='white', anchor='mm')
    return im



# ---------- B2 kareleri (assets/) ----------
def L(n):
    """B2'den kalan kareler: alt yazı bölgesini bulanıklaştırıp yükler (üst başlık sonra üstüne çizilir)."""
    im = Image.open(os.path.join(A, n)).convert('RGB').resize((W, H))
    box = (0, 1290, W, 1650); reg = im.crop(box)
    for _ in range(3): reg = reg.filter(ImageFilter.GaussianBlur(45))
    im.paste(reg, box); return im

# ---------- B5 sahneleri ----------
def scene_tunnel(t, notches=9):
    im = Image.new('RGB', (W, H), (8, 10, 18)); d = ImageDraw.Draw(im)
    cx, cy = W / 2, 820
    for k in range(18, -1, -1):
        s = 0.12 + k * 0.06 + (t * 0.04) % 0.06
        w, h = 1100 * s, 1500 * s
        c = int(70 - k * 2.5)
        col = (max(c, 8), max(c + 4, 10), max(c + 22, 18))
        d.rounded_rectangle((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), int(200 * s), fill=col,
                            outline=(max(c - 15, 5), max(c - 12, 6), max(c, 12)), width=6)
    for i in range(notches):
        x = 120 + i * 22
        d.line([(x, 980), (x + 8, 1080)], fill=(150, 140, 120), width=5)
    d.line([(110, 1030), (120 + notches * 22, 1035)], fill=(150, 140, 120), width=5)
    d.text((820, 1000), 'E.', font=F(HAND, 110), fill=(160, 150, 130))
    return im

def scene_door(digits='????', ok=False, open_=0.0):
    """Şifreli kapı. digits: görünen haneler; ok: yeşil; open_: 0 kapalı .. 1 tam açık (içeriden ışık)."""
    im = Image.new('RGB', (W, H), (14, 16, 26)); d = ImageDraw.Draw(im)
    stone_wall(d, (0, 0, W, H), 21)
    if open_ > 0:  # kapı aralığından sıcak ışık
        lg = Image.new('RGBA', (W, H)); ld = ImageDraw.Draw(lg)
        ld.rectangle((230, 300, 850, 1230), fill=(255, 236, 190, int(255 * min(1, open_ * 1.3))))
        im = Image.alpha_composite(im.convert('RGBA'), lg.filter(ImageFilter.GaussianBlur(30))).convert('RGB'); d = ImageDraw.Draw(im)
    ww = int(620 * (1 - open_))
    if ww > 8:
        d.rectangle((230, 300, 230 + ww, 1230), fill=(60, 44, 32), outline=(30, 22, 16), width=14)
        for k in range(1, 6):
            y = 300 + k * 155; d.line([(236, y), (230 + ww - 6, y)], fill=(44, 32, 24), width=6)
    if open_ < 0.15:
        for x in (260, 820):
            for y in (360, 1170):
                d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=(110, 100, 90))
        d.rounded_rectangle((320, 640, 760, 860), 26, fill=(70, 72, 82), outline=(90, 220, 120) if ok else (140, 140, 150), width=6)
        for i in range(4):
            x = 350 + i * 102
            d.rounded_rectangle((x, 680, x + 86, 820), 12, fill=(25, 25, 30))
            d.text((x + 43, 750), digits[i], font=F(BLK, 80), fill=(90, 230, 120) if ok else YEL, anchor='mm')
    d.text((540, 470), 'Hatırla.', font=F(HAND, 120), fill=(200, 185, 150), anchor='mm')
    return im

# ---------- oylama kartları ----------
BLUE = (70, 110, 220)
def make_q(title, a, b, size=72):
    im = Image.new('RGB', (W, H), (12, 16, 32)); d = ImageDraw.Draw(im)
    f = F(BLK, 100)
    while d.textlength(title, font=f) > 980: f = F(BLK, f.size - 4)
    d.text((W / 2, 360), title, font=f, fill='white', anchor='mm')
    for (y, ttl, txt, col) in [(520, 'A', a, BLUE), (900, 'B', b, RED)]:
        d.rounded_rectangle((110, y, 970, y + 280), 40, fill=col)
        d.ellipse((150, y + 60, 310, y + 220), fill=(255, 255, 255))
        d.text((230, y + 140), ttl, font=F(BLK, 90), fill=col, anchor='mm')
        lines = txt.split('|'); s = size
        fl = F(BLK, s)
        while max(d.textlength(l, font=fl) for l in lines) > 600: s -= 4; fl = F(BLK, s)
        for i, l in enumerate(lines):
            d.text((640, y + 140 + (i - (len(lines) - 1) / 2) * (s + 8)), l, font=fl, fill='white', anchor='mm')
    return im

def vote_win(q, winner):
    im = q.copy(); d = ImageDraw.Draw(im, 'RGBA')
    lose_y, win_y = (900, 520) if winner == 'A' else (520, 900)
    d.rounded_rectangle((110, lose_y, 970, lose_y + 280), 40, fill=(0, 0, 0, 150))
    d.rounded_rectangle((100, win_y - 10, 980, win_y + 290), 44, outline=YEL + (255,), width=12)
    d.text((540, win_y - 52), 'KAZANDI', font=F(BLK, 60), fill=YEL, anchor='mm')
    return im

def flash(im, lt, fi):
    if lt < 0.12 and fi > 0:
        a = np.asarray(im.convert('RGB')).astype(np.float32); k = 1 - lt / 0.12
        return Image.fromarray((a + (255 - a) * 0.6 * k).astype(np.uint8)).convert('RGBA')
    return im

def render(OUT, SC, scene, SUBL, HDR, dur=30, music=None, music_start=0):
    """SC: [(başla, bitir, ad)], scene(ad, lt)->RGBA. 'hook' sahnesinde bant/altyazı yok."""
    music = music or SRC
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-ss', str(music_start), '-i', music, '-map', '0:v', '-map', '1:a',
                            '-af', f'afade=t=out:st={dur-1}:d=1,loudnorm=I=-14:TP=-1.5',
                            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k',
                            '-t', str(dur), OUT], stdin=subprocess.PIPE)
    for fi in range(int(dur * FPS)):
        t = fi / FPS
        a0, b0, name = next(s for s in SC if s[0] <= t < s[1]); lt = t - a0
        im = scene(name, lt)
        if name != 'hook':
            im = Image.alpha_composite(im, BAND)
        if name in SUBL:
            al = min(1, lt / 0.25); l = SUBL[name]
            if al < 1: l = l.copy(); l.putalpha(l.getchannel('A').point(lambda v: int(v * al)))
            im = Image.alpha_composite(im, l)
        im = Image.alpha_composite(im, HDR[name])
        im = flash(im, lt, fi)
        enc.stdin.write(im.convert('RGB').tobytes())
    enc.stdin.close(); enc.wait()
