# Merak Kâtibi · Fizik #2 · 2026-12-04
# "Hangi renk önce kaçacak?"
# 4 renkli top, iç içe 7 dönen halkanın merkezinde. Her halkada küçük bir kapı
# (boşluk) var ve halkalar zıt yönlerde, giderek hızlanarak dönüyor. Toplar hızlanır;
# kapıdan geçen bir üst katmana çıkar, şanssızsa geri düşer. En dıştaki halkayı ilk
# geçen kazanır: halkalar patlar, sonra her şey merkeze toplanır (loop).
# Kullanım: python3 2026-12-04.py <çıktı.mp4>     (SEARCH=1 → seed arama)
import sys, subprocess, math, os, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else "out.mp4"
W, H, FPS = 1080, 1920, 60
DUR = 30.0
NF = int(DUR * FPS)
SUB = 4
DT = 1.0 / FPS / SUB
CX, CY = 540.0, 900.0
SEED = 508
NR = 7
RADII = [112 + 57 * k for k in range(NR)]          # 112 … 454
GAP_LEN = float(os.environ.get("GAP", 92))          # kapı yay uzunluğu (px)
BR = 17.0                                           # top yarıçapı
NAMES = ["PEMBE", "MAVİ", "SARI", "YEŞİL"]
COLS = np.array([(255, 60, 200), (0, 230, 255), (255, 215, 40), (110, 255, 90)], float)
RING_BASE = np.array([(150, 90, 255), (90, 120, 255), (60, 180, 255), (60, 230, 220),
                      (255, 120, 220), (255, 150, 70), (255, 80, 110)], float)
START = np.array([[CX - 30, CY - 30], [CX + 30, CY - 30], [CX + 30, CY + 30], [CX - 30, CY + 30]])

def ring_phase(k, t):
    sgn = 1 if k % 2 == 0 else -1
    w = 0.55 + 0.10 * k
    return sgn * w * (t + 0.55 * t * t / DUR) + k * 1.9

def speed_at(t):
    return 400 + 430 * (min(t, DUR) / DUR) ** 1.4

def angdiff(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi

def simulate(seed, t_end=29.0, record=False):
    rng = np.random.default_rng(seed)
    pos = START.copy()
    ang = rng.uniform(0, 2 * np.pi, 4)
    vel = np.stack([np.cos(ang), np.sin(ang)], 1) * speed_at(0)
    lvl = np.zeros(4, int)
    events = []      # (t, tür, top, katman)
    frames = []
    first_pass = {}
    win = None
    nsteps = int(t_end * FPS * SUB)
    for st in range(nsteps):
        t = st * DT
        sp = speed_at(t)
        pos += vel * DT
        # top-top
        for i in range(4):
            for j in range(i + 1, 4):
                d = pos[j] - pos[i]; dist = math.hypot(*d)
                if dist < 2 * BR and dist > 1e-6:
                    n = d / dist
                    ov = (2 * BR - dist) * 0.5
                    pos[i] -= n * ov; pos[j] += n * ov
                    rv = np.dot(vel[j] - vel[i], n)
                    if rv < 0:
                        vel[i] += rv * n; vel[j] -= rv * n
                        events.append((t, "top", i, int(lvl[i])))
        # halkalar
        for i in range(4):
            d = pos[i] - (CX, CY); dist = math.hypot(*d) + 1e-9
            n = d / dist
            a = math.atan2(d[1], d[0])
            L = lvl[i]
            # dış duvar (halka L)
            if L < NR:
                R = RADII[L]
                half = GAP_LEN / R / 2
                inside_gap = abs(angdiff(a, ring_phase(L, t))) < half - BR / R
                if dist > R - BR and not inside_gap and dist < R:
                    pos[i] = (CX, CY) + n * (R - BR - 0.3)
                    vn = np.dot(vel[i], n)
                    if vn > 0:
                        vel[i] -= 2 * vn * n
                        events.append((t, "duvar", i, int(L)))
                elif dist >= R:
                    lvl[i] += 1
                    if L not in first_pass:
                        first_pass[L] = (t, i)
                    events.append((t, "gec", i, int(L)))
                    if lvl[i] == NR and win is None:
                        win = (t, i)
            # iç duvar (halka L-1)
            if L > 0:
                R = RADII[L - 1]
                half = GAP_LEN / R / 2
                inside_gap = abs(angdiff(a, ring_phase(L - 1, t))) < half - BR / R
                if dist < R + BR and not inside_gap and dist > R:
                    pos[i] = (CX, CY) + n * (R + BR + 0.3)
                    vn = np.dot(vel[i], n)
                    if vn < 0:
                        vel[i] -= 2 * vn * n
                        events.append((t, "duvar", i, int(L)))
                elif dist <= R:
                    lvl[i] -= 1
                    events.append((t, "dus", i, int(L - 1)))
        # hız normalize (hafif sapma ile deterministik çeşitlilik)
        s = np.linalg.norm(vel, axis=1) + 1e-9
        vel *= (sp / s)[:, None]
        if record and st % SUB == SUB - 1:
            frames.append((pos.copy(), lvl.copy()))
        if win is not None and not record:
            break
    return win, events, frames, first_pass, lvl

if os.environ.get("SEARCH"):
    good = []
    for seed in range(int(os.environ.get("S0", 0)), int(os.environ.get("S1", 300))):
        win, ev, _, fp, lvl = simulate(seed, t_end=29.0)
        if win and 25.6 <= win[0] <= 26.8:
            # ikinci en iyi katman
            second = sorted(lvl)[-2]
            leaders = len(set(i for (_, i) in fp.values()))
            print(seed, round(win[0], 2), NAMES[win[1]], "ikinci", second, "farklı öncüler", leaders, flush=True)
    sys.exit()

# ================= SİMÜLASYON =================
win, events, frames, first_pass, _ = simulate(SEED, t_end=29.0, record=True)
T_W, WI = win
FW = int(T_W * FPS)
frames = frames[:FW + 1]
print("Kazanan", NAMES[WI], "t=", round(T_W, 2))
T_EXP0, T_EXP1 = T_W + 0.25, T_W + 1.9       # patlama
T_REF0, T_REF1 = T_W + 1.9, DUR - 0.45       # yeniden toplanma
events = [e for e in events if e[0] <= T_W]
first_pass_t = {int(k): (v[0], int(v[1])) for k, v in first_pass.items()}

def smooth(u):
    u = min(1.0, max(0.0, u)); return u * u * (3 - 2 * u)

# kazanandan sonra: kazanan yavaşlayıp durur; diğerleri donar → toplanma
p_end, l_end = frames[-1]
d = p_end[WI] - (CX, CY); d = d / np.linalg.norm(d)
win_stop = p_end[WI] + d * 45
print('kaçış açısı', round(math.degrees(math.atan2(d[1], d[0]))))
def state_at(f):
    t = f / FPS
    if f <= FW:
        return frames[f][0], frames[f][1]
    p = p_end.copy()
    u = 1 - math.exp(-(t - T_W) * 7)
    p[WI] = p_end[WI] + (win_stop - p_end[WI]) * u
    if t >= T_REF0:
        k = smooth((t - T_REF0) / (T_REF1 - T_REF0))
        p = p + (START - p) * k
    return p, l_end

# ================= SES =================
SR = 48000
NS = int(DUR * SR)
aud = np.zeros((NS, 2), np.float32)
tt = np.arange(NS) / SR
PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
BASE = 392.0   # G4
def tone(freq, length, decay, harm=(1, .35, .12)):
    n = int(length * SR); x = np.arange(n) / SR
    env = np.exp(-x * decay) * np.minimum(1, x * 500)
    return sum(h * np.sin(2 * np.pi * freq * (m + 1) * (1.002 if m else 1) * x) for m, h in enumerate(harm)) * env
def add(sig, t0, gain, pan):
    i0 = int(t0 * SR); i1 = min(NS, i0 + len(sig))
    if i0 >= NS: return
    aud[i0:i1, 0] += sig[:i1 - i0] * gain * (1 - pan) * 2
    aud[i0:i1, 1] += sig[:i1 - i0] * gain * pan * 2
PANS = [0.3, 0.7, 0.4, 0.6]
last_tick = {}
cache = {}
for (te, kind, b, L) in events:
    if kind == "duvar":
        key = ("d", b, L)
        if te - last_tick.get(b, -1) < 0.06: continue
        last_tick[b] = te
        if key not in cache:
            cache[key] = tone(BASE * 2 ** ((PENTA[b] + PENTA[min(L, 10)]) / 12) / 2, 0.18, 26, (1, .2, .05))
        add(cache[key], te, 0.05 + 0.03 * te / DUR, PANS[b])
    elif kind == "top":
        key = ("t", b)
        if key not in cache:
            cache[key] = tone(BASE * 4 * 2 ** (PENTA[b] / 12), 0.06, 70, (1, .1))
        add(cache[key], te, 0.04, 0.5)
    elif kind == "gec":
        key = ("g", L)
        if key not in cache:
            cache[key] = tone(BASE * 2 ** (PENTA[L + 2] / 12), 0.6, 7)
        g = 0.20 if first_pass_t.get(L, (None, None))[0] == te else 0.12
        add(cache[key], te, g, PANS[b])
        add(cache[key] * 0.5, te + 0.09, g * 0.5, 1 - PANS[b])
    elif kind == "dus":
        n = int(0.25 * SR); x = np.arange(n) / SR
        f0 = BASE * 2 ** (PENTA[L + 2] / 12)
        sig = np.sin(2 * np.pi * (f0 * x - f0 * 0.6 * x * x / 0.5)) * np.exp(-x * 12)
        add(sig, te, 0.06, PANS[b])
# pad (C-G-E katmanı), zamanla açılır
pad = np.zeros(NS)
for fr_ in (98.0, 146.83, 196.0, 246.94, 293.66):
    lfo = 0.6 + 0.4 * np.sin(2 * np.pi * 0.09 * tt + fr_)
    pad += np.sin(2 * np.pi * fr_ * tt + 0.25 * np.sin(2 * np.pi * 0.27 * tt)) * lfo
grow = np.clip(tt / T_W, 0, 1)
pad *= (0.022 + 0.05 * grow ** 2) * np.where(tt < T_REF0, 1, np.clip(1 - (tt - T_REF0) / 1.0, 0.45, 1))
# son halka gerilimi: herhangi bir top 6. katmana çıktığında riser
t6 = min([te for (te, k_, b, L) in events if k_ == "gec" and L == NR - 2] + [T_W - 3])
rm = np.clip((tt - t6) / (T_W - t6), 0, 1) * (tt < T_W)
rng2 = np.random.default_rng(7)
from scipy.signal import lfilter
nz = lfilter([0.05], [1, -0.95], rng2.standard_normal(NS))
riser = nz * rm ** 2 * 0.5 + np.sin(2 * np.pi * (220 + 440 * rm) * tt) * rm ** 3 * 0.05
# zafer: boom + akor + parıltı
im = int(T_W * SR); bt = tt[im:] - T_W
boom = np.zeros(NS)
boom[im:] = (np.sin(2 * np.pi * 52 * bt) * np.exp(-bt * 3) * 0.7
             + sum(np.sin(2 * np.pi * f_ * bt) for f_ in (392.0, 493.88, 587.33, 783.99)) * np.exp(-bt * 1.6) * 0.07)
ie = int(T_EXP0 * SR); et = tt[ie:] - T_EXP0
boom[ie:] += nz[ie:] * np.exp(-et * 2.5) * 0.9
# toplanma: ters whoosh
wr = np.clip((tt - T_REF0) / (T_REF1 - T_REF0), 0, 1) * (tt < T_REF1)
rev = nz * wr ** 2 * 0.6
mono = pad + riser + boom + rev
aud[:, 0] += mono; aud[:, 1] += mono
fade = int(0.03 * SR)
aud[:fade] *= np.linspace(0, 1, fade)[:, None]
aud[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
aud /= max(1e-6, np.abs(aud).max()) / 0.9
wav_path = OUT + ".wav"
with wave.open(wav_path, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((aud * 32767).astype(np.int16).tobytes())

# ================= GÖRÜNTÜ =================
FB = "/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf"
f_head = ImageFont.truetype(FB, 84)
f_tag = ImageFont.truetype(FB, 30)
f_sub = ImageFont.truetype(FB, 38)
f_chip = ImageFont.truetype(FB, 46)
f_win = ImageFont.truetype(FB, 92)
f_time = ImageFont.truetype(FB, 30)

bg = np.zeros((H, W, 3), np.float32)
yy, xx = np.mgrid[0:H, 0:W]
rad = np.sqrt((xx - CX) ** 2 + (yy - CY) ** 2)
bg[..., 0] = 9 + 12 * np.exp(-rad / 800); bg[..., 1] = 7 + 6 * np.exp(-rad / 800); bg[..., 2] = 20 + 28 * np.exp(-rad / 800)
del yy, xx, rad

txt = Image.new("RGBA", (W, H), (0, 0, 0, 0))
td = ImageDraw.Draw(txt)
td.text((60, 62), "MERAK KÂTİBİ", font=f_tag, fill=(200, 170, 255, 235))
lines = ["Hangi renk", "önce kaçacak?"]
y = 120
for ln in lines:
    td.text((60, y), ln, font=f_head, fill=(255, 255, 255, 255), stroke_width=5, stroke_fill=(0, 0, 0, 255))
    assert td.textbbox((60, y), ln, font=f_head, stroke_width=5)[2] < W - 150
    y += 100
td.text((62, y + 2), "7 dönen halka · her birinde tek kapı", font=f_sub, fill=(255, 225, 80, 255), stroke_width=3, stroke_fill=(0, 0, 0, 255))
assert td.textbbox((62, y + 2), "7 dönen halka · her birinde tek kapı", font=f_sub)[2] < W - 150
HEAD_BOTTOM = td.textbbox((62, y + 2), "7 dönen halka · her birinde tek kapı", font=f_sub)[3]
print("başlık alt", HEAD_BOTTOM, "halka üst", CY - RADII[-1])
txt_np = np.asarray(txt).astype(np.float32)
txt_a = txt_np[..., 3:4] / 255.0
txt_rgb = txt_np[..., :3]

HW, HH = W // 2, H // 2
trail = np.zeros((HH, HW, 3), np.float32)
cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
       "-i", wav_path, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000",
       "-movflags", "+faststart", "-shortest", OUT]
ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)

frag_rng = np.random.default_rng(99)
FRAG = []   # (halka, başlangıç açısı, uzunluk, yön hızı, dönme)
for k in range(NR):
    nseg = 6 + k
    for s_ in range(nseg):
        a0 = 2 * math.pi * s_ / nseg
        FRAG.append((k, a0, 2 * math.pi / nseg * 0.82, 260 + 240 * frag_rng.random() + 40 * k, frag_rng.uniform(-3, 3)))

def ring_draw_params(k, t):
    """(merkez açı, yarım kapı) — toplanmada başlangıç fazı."""
    if t <= T_W + 0.25:
        ph = ring_phase(k, min(t, T_W))
    else:
        ph = ring_phase(k, 0)
    return ph, GAP_LEN / RADII[k] / 2

def ring_color(k, t):
    c = RING_BASE[k].copy()
    if k in first_pass_t:
        tp, b = first_pass_t[k]
        if t >= tp:
            fl = math.exp(-(t - tp) * 3)
            c = c * (1 - 0.8 * fl) + COLS[b] * 0.8 * fl + 120 * fl
    return c

def draw_rings(d, t, scale, sx=1.0, width=6, mult=1.0, glow=False):
    """scale: halka yarıçap katsayısı (toplanma)."""
    for k in range(NR):
        R = RADII[k] * scale
        if R < 4: continue
        ph, half = ring_draw_params(k, t)
        c = np.clip(ring_color(k, t) * mult, 0, 255)
        a1 = math.degrees(ph + half); a2 = math.degrees(ph - half) + 360
        cx, cy, rr = CX * sx, CY * sx, R * sx
        d.arc([cx - rr, cy - rr, cx + rr, cy + rr], a1, a2, fill=tuple(int(v) for v in c), width=width)

for f in range(NF):
    t = f / FPS
    p, lv = state_at(f)
    # halka durumu
    if t < T_EXP0:
        mode, scale = "normal", 1.0
    elif t < T_REF0:
        mode, scale = "patla", 1.0
    else:
        mode, scale = "topla", smooth((t - T_REF0) / (T_REF1 - T_REF0))
    trail *= 0.78
    gl = Image.new("RGB", (HW, HH), (0, 0, 0))
    gd = ImageDraw.Draw(gl)
    boost = 1.0 + (1.2 * max(0, 1 - (t - T_W) / 0.8) if t >= T_W else 0)
    if mode != "patla":
        draw_rings(gd, t, scale, sx=0.5, width=5, mult=0.9)
    else:
        u = t - T_EXP0
        for (k, a0, al, vs, rot) in FRAG:
            ph = ring_phase(k, T_W)
            R = RADII[k]
            mid = ph + a0 + al / 2
            off = vs * u + 160 * u * u
            cx = (CX + math.cos(mid) * off) / 2; cy = (CY + math.sin(mid) * off) / 2; rr = R / 2
            fade_ = max(0.0, 1 - u / (T_REF0 - T_EXP0))
            c = tuple(int(v * fade_) for v in np.clip(RING_BASE[k] + 60, 0, 255))
            a1 = math.degrees(ph + a0 + rot * u); gd.arc([cx - rr, cy - rr, cx + rr, cy + rr], a1, a1 + math.degrees(al), fill=c, width=5)
    for i in range(4):
        x, y_ = p[i] / 2; rr = BR / 2 * 1.3
        gd.ellipse([x - rr, y_ - rr, x + rr, y_ + rr], fill=tuple(int(v) for v in COLS[i]))
    gnp = np.asarray(gl).astype(np.float32)
    trail = np.maximum(trail, gnp * 0.6)
    blur = np.asarray(gl.filter(ImageFilter.GaussianBlur(8))).astype(np.float32)
    halo = trail * 0.9 + blur * 1.5 * boost
    halo_full = np.asarray(Image.fromarray(np.clip(halo, 0, 255).astype(np.uint8)).resize((W, H), Image.BILINEAR)).astype(np.float32)
    frame = bg + halo_full
    if T_W <= t < T_W + 0.5:
        frame += COLS[WI] * 0.45 * (1 - (t - T_W) / 0.5)
    img = Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    if mode != "patla":
        draw_rings(d, t, scale, width=6, mult=1.0)
        # beyaz çekirdek
        for k in range(NR):
            R = RADII[k] * scale
            if R < 4: continue
            ph, half = ring_draw_params(k, t)
            a1 = math.degrees(ph + half); a2 = math.degrees(ph - half) + 360
            d.arc([CX - R - 1, CY - R - 1, CX + R + 1, CY + R + 1], a1, a2, fill=(255, 255, 255), width=2)
    for i in range(4):
        x, y_ = p[i]; r = BR
        cc = COLS[i]
        d.ellipse([x - r, y_ - r, x + r, y_ + r], fill=tuple(int(v) for v in cc))
        hr = r * 0.42
        d.ellipse([x - hr - r * .22, y_ - hr - r * .25, x + hr - r * .22, y_ + hr - r * .25], fill=tuple(int(v * .4 + 153) for v in cc))
    # kazanan yazısı
    if T_W + 0.2 <= t < T_REF0 + 0.9:
        a = min(1.0, (t - T_W - 0.2) / 0.25) * (1 - smooth((t - T_REF0) / 0.9))
        s_ = f"{NAMES[WI]} KAÇTI!"
        bb = d.textbbox((0, 0), s_, font=f_win, stroke_width=6)
        tx = (W - 150 + 0 - (bb[2] - bb[0])) // 2 + 40
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
        ld.text((tx, CY - 70), s_, font=f_win, fill=tuple(int(v) for v in COLS[WI]) + (int(255 * a),), stroke_width=6, stroke_fill=(0, 0, 0, int(255 * a)))
        img.paste(lay, (0, 0), lay)
        assert tx + bb[2] - bb[0] < W - 150
    # sayaç: her rengin katmanı
    shown = lv if t < T_REF0 else (lv if t < T_REF0 + 0.9 else np.zeros(4, int))
    lead = int(np.argmax(shown)) if shown.max() > 0 else -1
    for i in range(4):
        x0 = 60 + i * 195; y0 = 1374
        rr = 17 if i != lead else 21
        d.ellipse([x0, y0 + 26 - rr, x0 + 2 * rr, y0 + 26 + rr], fill=tuple(int(v) for v in COLS[i]))
        col_t = (255, 255, 255) if i != lead else tuple(int(v) for v in COLS[i])
        d.text((x0 + 2 * rr + 12, y0 - 2), f"{int(shown[i])}/7", font=f_chip, fill=col_t, stroke_width=3, stroke_fill=(0, 0, 0))
    tshow = min(t, T_W) if t < T_REF0 + 0.9 else 0.0
    d.text((640, 62), f"{tshow:4.1f} sn", font=f_time, fill=(185, 185, 215), stroke_width=2, stroke_fill=(0, 0, 0))
    out = np.asarray(img).astype(np.float32)
    out = out * (1 - txt_a) + txt_rgb * txt_a
    ff.stdin.write(np.clip(out, 0, 255).astype(np.uint8).tobytes())
    if f % 300 == 0:
        print("kare", f, flush=True)
ff.stdin.close(); ff.wait()
os.remove(wav_path)
print("bitti", OUT)
