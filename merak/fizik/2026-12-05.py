# Merak Kâtibi · Fizik #3 · 2026-12-05
# "Her çarpışmada top büyüyor… Çembere sığacak mı?"
# Yerçekimli bir çemberin içinde tek küçük top. Duvara her çarpışta biraz büyür ve
# rengi değişir; çarptığı yerde halkada neon bir iz kalır. Top büyüdükçe boş alan
# daralır, çarpışmalar sıklaşır (tık-tık-tık hızlanır). Çemberi doldurduğu anda
# "SIĞMADI!" — top onlarca minik topa patlar, parçalar söner, başlangıçtaki küçük
# top aynı yerde yeniden doğar (loop).
# Kullanım: python3 2026-12-05.py <çıktı.mp4>
import sys, subprocess, math, os, wave, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else "out.mp4"
W, H, FPS = 1080, 1920, 60
DUR = 30.0
NF = int(DUR * FPS)
SUB = 8
DT = 1.0 / FPS / SUB
CX, CY = 540.0, 925.0
R = 420.0
R0 = 16.0
RFILL = R - 7.0
T_X = 26.6          # patlama
T_RE0, T_RE1 = 28.2, DUR   # yeniden doğuş
GRAV = 1500.0
SEED = 2026_12_05
START_P = np.array([CX - 120.0, CY - 250.0])
START_V = np.array([380.0, -120.0])

def target_r(t):
    u = min(1.0, t / T_X)
    return R0 + (RFILL - R0) * u ** 1.55

def vmin(t):
    return 1050 + 450 * min(1.0, t / T_X)

def hue_col(h, s=0.85, v=1.0):
    r, g, b = colorsys.hsv_to_rgb(h % 1.0, s, v)
    return np.array([r, g, b]) * 255

# ================= FİZİK =================
rng = np.random.default_rng(SEED)
p = START_P.copy(); v = START_V.copy(); r = R0
hits = []          # (t, açı, yeni r, renk tonu)
ball = np.zeros((NF, 3))   # x, y, r
hue = 0.78
hue_f = np.zeros(NF)
nh_f = np.zeros(NF, int)
last_hit = -1
for f in range(NF):
    t0 = f / FPS
    if t0 < T_X:
        for s in range(SUB):
            t = t0 + s * DT
            v[1] += GRAV * DT
            p += v * DT
            d = p - np.array([CX, CY]); dist = math.hypot(*d)
            if dist + r >= R:
                n = d / dist
                vn = v @ n
                if vn > 0:
                    v = v - 2 * vn * n
                    # küçük deterministik sapma: periyodik yörüngeye kilitlenmesin
                    a = rng.uniform(-0.12, 0.12)
                    ca, sa = math.cos(a), math.sin(a)
                    v = np.array([ca * v[0] - sa * v[1], sa * v[0] + ca * v[1]])
                    if v @ n > 0: v = v - 2 * (v @ n) * n
                    sp = math.hypot(*v)
                    if sp < vmin(t): v *= vmin(t) / sp
                    r = max(r, target_r(t))
                    hue = (hue + 0.047) % 1.0
                    hits.append((t, math.atan2(n[1], n[0]), r, hue))
                p = np.array([CX, CY]) + n * (R - r - 0.01)
    ball[f] = (p[0], p[1], r)
    hue_f[f] = hue
    nh_f[f] = len(hits)
print("çarpışma sayısı:", len(hits), "son r:", r)
hit_t = np.array([h[0] for h in hits])
for k in (5, 10, 15, 20, 24, 26):
    print(f"{k}. sn'ye kadar çarpışma:", int((hit_t < k).sum()))

# patlama parçaları
NFR = 70
fr_rng = np.random.default_rng(11)
ex_c = ball[int(T_X * FPS) - 1, :2]
fang = fr_rng.uniform(0, 2 * np.pi, NFR)
frad = np.sqrt(fr_rng.uniform(0, 1, NFR)) * (RFILL - 20)
fp = np.stack([ex_c[0] + np.cos(fang) * frad, ex_c[1] + np.sin(fang) * frad], 1)
fv = np.stack([np.cos(fang), np.sin(fang)], 1) * fr_rng.uniform(500, 1300, NFR)[:, None]
fr_r = fr_rng.uniform(9, 22, NFR)
fr_h = fr_rng.uniform(0, 1, NFR)
frag = {}
frag_hits = []
fx0 = int(T_X * FPS)
for f in range(fx0, NF):
    for s in range(SUB):
        fv[:, 1] += GRAV * 0.6 * DT
        fp += fv * DT
        d = fp - np.array([CX, CY]); dist = np.hypot(d[:, 0], d[:, 1])
        out = dist + fr_r >= R
        for i in np.where(out)[0]:
            n = d[i] / dist[i]; vn = fv[i] @ n
            if vn > 0:
                fv[i] = (fv[i] - 2 * vn * n) * 0.8
                if vn > 250: frag_hits.append((f / FPS + s * DT, i))
            fp[i] = np.array([CX, CY]) + n * (R - fr_r[i] - 0.01)
    frag[f] = fp.copy()

# ================= SES =================
SR = 48000
NS = int(DUR * SR)
aud = np.zeros((NS, 2), np.float32)
tt = np.arange(NS) / SR
PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
def tone(freq, length, decay, harm=(1, .35, .12)):
    n = int(length * SR); x = np.arange(n) / SR
    env = np.exp(-x * decay) * np.minimum(1, x * 600)
    return sum(h * np.sin(2 * np.pi * freq * (m + 1) * x) for m, h in enumerate(harm)) * env
def add(sig, t0, gain, pan=0.5):
    i0 = int(t0 * SR); i1 = min(NS, i0 + len(sig))
    if i0 >= NS or i0 < 0: return
    aud[i0:i1, 0] += sig[:i1 - i0] * gain * (1 - pan) * 2
    aud[i0:i1, 1] += sig[:i1 - i0] * gain * pan * 2
last = -1
for k, (th, ang, rr, hh) in enumerate(hits):
    if th - last < 0.045: continue
    last = th
    fill = (rr / R) ** 2
    base = 523.25 * 2 ** (-1.0 * fill)       # büyüdükçe daha tok
    note = base * 2 ** (PENTA[k % len(PENTA)] / 12)
    dec = 14 + 16 * fill
    add(tone(note, 0.35, dec, (1, .3, .1)), th, 0.13 + 0.07 * fill, 0.5 + 0.35 * math.cos(ang))
    add(tone(note * 4, 0.05, 90, (1,)), th, 0.03)
# parça tıkları
lastf = -1
for (th, i) in sorted(frag_hits):
    if th - lastf < 0.03: continue
    lastf = th
    add(tone(1046.5 * 2 ** (PENTA[i % 11] / 12), 0.25, 22, (1, .2)), th, 0.06 * max(0, 1 - (th - T_X) / 2.0), fr_rng.uniform(.2, .8))
# pad
pad = np.zeros(NS)
for fr_ in (110.0, 164.81, 220.0, 277.18, 329.63):
    lfo = 0.6 + 0.4 * np.sin(2 * np.pi * 0.08 * tt + fr_)
    pad += np.sin(2 * np.pi * fr_ * tt + 0.2 * np.sin(2 * np.pi * 0.3 * tt)) * lfo
gr = np.clip(tt / T_X, 0, 1)
pad *= (0.018 + 0.045 * gr ** 2) * np.where(tt < T_X, 1, np.clip(1 - (tt - T_X) / 1.5, 0.35, 1))
from scipy.signal import lfilter
nz = lfilter([0.05], [1, -0.95], np.random.default_rng(7).standard_normal(NS))
rm = np.clip((tt - (T_X - 4)) / 4, 0, 1) * (tt < T_X)
riser = nz * rm ** 2 * 0.45 + np.sin(2 * np.pi * (180 + 520 * rm) * tt) * rm ** 3 * 0.05
boom = np.zeros(NS)
im = int(T_X * SR); bt = tt[im:] - T_X
boom[im:] = (np.sin(2 * np.pi * 50 * bt) * np.exp(-bt * 3) * 0.8 + nz[im:] * np.exp(-bt * 3) * 0.8
             + sum(np.sin(2 * np.pi * f_ * bt) for f_ in (440.0, 554.37, 659.25, 880.0)) * np.exp(-bt * 1.5) * 0.06)
wr = np.clip((tt - T_RE0) / (T_RE1 - T_RE0), 0, 1)
rev = nz * wr ** 2 * 0.4 * (tt < DUR - 0.05)
mono = pad + riser + boom + rev
aud[:, 0] += mono; aud[:, 1] += mono
fade = int(0.02 * SR)
aud[:fade] *= np.linspace(0, 1, fade)[:, None]
aud[-int(0.25 * SR):] *= np.linspace(1, 0, int(0.25 * SR))[:, None]
aud /= max(1e-6, np.abs(aud).max()) / 0.9
wav_path = OUT + ".wav"
with wave.open(wav_path, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((aud * 32767).astype(np.int16).tobytes())

# ================= GÖRÜNTÜ =================
FB = "/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf"
f_head = ImageFont.truetype(FB, 80)
f_tag = ImageFont.truetype(FB, 30)
f_sub = ImageFont.truetype(FB, 40)
f_cnt = ImageFont.truetype(FB, 50)
f_big = ImageFont.truetype(FB, 130)

bg = np.zeros((H, W, 3), np.float32)
yy, xx = np.mgrid[0:H, 0:W]
rad = np.sqrt((xx - CX) ** 2 + (yy - CY) ** 2)
bg[..., 0] = 8 + 10 * np.exp(-rad / 700); bg[..., 1] = 6 + 6 * np.exp(-rad / 700); bg[..., 2] = 18 + 26 * np.exp(-rad / 700)
del yy, xx, rad

txt = Image.new("RGBA", (W, H), (0, 0, 0, 0))
td = ImageDraw.Draw(txt)
td.text((60, 60), "MERAK KÂTİBİ", font=f_tag, fill=(200, 170, 255, 235))
y = 112
for ln in ["Her çarpışmada", "top büyüyor…"]:
    td.text((60, y), ln, font=f_head, fill=(255, 255, 255, 255), stroke_width=5, stroke_fill=(0, 0, 0, 255))
    assert td.textbbox((60, y), ln, font=f_head, stroke_width=5)[2] < W - 150
    y += 96
SUBT = "Çembere sığacak mı?"
td.text((62, y + 4), SUBT, font=f_sub, fill=(255, 225, 80, 255), stroke_width=3, stroke_fill=(0, 0, 0, 255))
bb = td.textbbox((62, y + 4), SUBT, font=f_sub, stroke_width=3)
assert bb[2] < W - 150
print("başlık alt", bb[3], "çember üst", CY - R)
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

def ease(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)
CNT_Y = 1352
assert CNT_Y + 70 < H * 0.75

for f in range(NF):
    t = f / FPS
    bx, by, br = ball[min(f, int(T_X * FPS) - 1)]
    col = hue_f[min(f, int(T_X * FPS) - 1)]
    nh = nh_f[min(f, int(T_X * FPS) - 1)]
    hl = Image.new("RGB", (HW, HH)); hd = ImageDraw.Draw(hl)        # parlama katmanı (yarım çözünürlük)
    full = Image.new("RGBA", (W, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(full)
    # halka rengi: son çarpışmanın tonu, çarpışma anında parlar
    recent = [h for h in hits if h[0] <= t]
    flash = 0.0
    if recent and t < T_X: flash = math.exp(-(t - recent[-1][0]) * 10)
    ring_fade = 1.0
    if t >= T_X: ring_fade = 0.55 + 0.45 * ease((t - T_RE0) / (T_RE1 - T_RE0)) if t >= T_RE0 else 0.55
    rc = hue_col(col, 0.6) * (0.55 + 0.45 * flash) * ring_fade if t < T_X else np.array([170, 140, 255]) * ring_fade
    rc = tuple(int(c) for c in rc)
    fd.ellipse([CX - R - 3, CY - R - 3, CX + R + 3, CY + R + 3], outline=rc, width=6)
    hd.ellipse([(CX - R) / 2, (CY - R) / 2, (CX + R) / 2, (CY + R) / 2], outline=rc, width=5)
    # çarpışma izleri halkada
    if t < T_X + 1.2:
        mark_fade = 1.0 if t < T_X else 1 - (t - T_X) / 1.2
        for (th, ang, rr, hh) in recent[-160:]:
            age = t - th
            a = (0.35 + 0.65 * math.exp(-age * 2.0)) * mark_fade
            c = tuple(int(v_ * a) for v_ in hue_col(hh))
            mx, my = CX + math.cos(ang) * R, CY + math.sin(ang) * R
            s_ = 7 + 10 * math.exp(-age * 4)
            fd.ellipse([mx - s_, my - s_, mx + s_, my + s_], fill=c)
            hd.ellipse([(mx - s_ * 1.6) / 2, (my - s_ * 1.6) / 2, (mx + s_ * 1.6) / 2, (my + s_ * 1.6) / 2], fill=c)
    # top
    ball_vis = None
    if t < T_X:
        ball_vis = (bx, by, br, col, 1.0)
        # patlamadan hemen önce titreme
        if t > T_X - 0.5:
            j = (t - (T_X - 0.5)) / 0.5
            bx += math.sin(t * 90) * 4 * j; by += math.cos(t * 77) * 4 * j
            ball_vis = (bx, by, br, col, 1.0)
    elif t >= T_RE0:
        u = ease((t - T_RE0) / (T_RE1 - T_RE0 - 1 / FPS))
        ball_vis = (START_P[0], START_P[1], R0 * u, 0.78, u)
    if ball_vis:
        x_, y_, r_, h_, a_ = ball_vis
        c = hue_col(h_)
        if r_ > 0.5:
            fd.ellipse([x_ - r_, y_ - r_, x_ + r_, y_ + r_], fill=tuple(int(v_) for v_ in c * a_))
            ir = r_ * 0.78
            ci = c * 0.55 + 255 * 0.12
            fd.ellipse([x_ - ir, y_ - ir, x_ + ir, y_ + ir], fill=tuple(int(v_) for v_ in ci * a_))
            hr = r_ * 0.22
            fd.ellipse([x_ - r_ * 0.45 - hr, y_ - r_ * 0.45 - hr, x_ - r_ * 0.45 + hr, y_ - r_ * 0.45 + hr],
                       fill=tuple(int(min(255, v_ * 0.4 + 160) * a_) for v_ in c))
            hd.ellipse([(x_ - r_ * 1.15) / 2, (y_ - r_ * 1.15) / 2, (x_ + r_ * 1.15) / 2, (y_ + r_ * 1.15) / 2],
                       fill=tuple(int(v_ * 0.8 * a_) for v_ in c))
            if t < T_X and r_ > 70:
                s_ = str(nh)
                fs = ImageFont.truetype(FB, int(min(220, r_ * 0.75)))
                b2 = fd.textbbox((0, 0), s_, font=fs)
                fd.text((x_ - (b2[0] + b2[2]) / 2, y_ - (b2[1] + b2[3]) / 2), s_, font=fs,
                        fill=(255, 255, 255, int(220 * min(1, (r_ - 70) / 40))))
    # parçalar
    if f in frag:
        u = (t - T_X) / 1.4
        a = max(0.0, 1 - u)
        if a > 0:
            for i in range(NFR):
                c = hue_col(fr_h[i]) * a
                x_, y_ = frag[f][i]; r_ = fr_r[i] * (0.6 + 0.4 * a)
                fd.ellipse([x_ - r_, y_ - r_, x_ + r_, y_ + r_], fill=tuple(int(v_) for v_ in c))
                hd.ellipse([(x_ - r_ * 1.4) / 2, (y_ - r_ * 1.4) / 2, (x_ + r_ * 1.4) / 2, (y_ + r_ * 1.4) / 2], fill=tuple(int(v_) for v_ in c))
    # iz (trail)
    trail *= 0.84
    tl = np.asarray(hl, np.float32)
    trail = np.maximum(trail, tl * 0.75)
    glow = np.asarray(hl.filter(ImageFilter.GaussianBlur(14)), np.float32) * 1.6 + np.asarray(hl.filter(ImageFilter.GaussianBlur(4)), np.float32) * 0.6
    gl = glow + trail * 0.7
    gl_full = np.asarray(Image.fromarray(np.clip(gl, 0, 255).astype(np.uint8)).resize((W, H), Image.BILINEAR), np.float32)
    # sayaçlar (alt %25'in üstünde)
    fill_pct = (br / R) ** 2 * 100 if t < T_X else (100.0 if t < T_RE0 else (R0 / R) ** 2 * 100 * ease((t - T_RE0) / (T_RE1 - T_RE0)))
    nshow = nh if t < T_RE0 else 0
    fd.text((60, CNT_Y), f"Çarpışma: {nshow}", font=f_cnt, fill=(255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))
    fd.text((560, CNT_Y), f"Doluluk: %{fill_pct:.0f}", font=f_cnt, fill=tuple(int(v_) for v_ in hue_col(col if t < T_X else (0.0 if t < T_RE0 else 0.78), 0.5)), stroke_width=3, stroke_fill=(0, 0, 0))
    # doruk yazısı
    if T_X <= t < T_X + 1.6:
        u = (t - T_X) / 1.6
        a = 1 if u < 0.7 else (1 - u) / 0.3
        sc = 1 + 0.25 * math.exp(-(t - T_X) * 10)
        fb_ = ImageFont.truetype(FB, int(130 * sc))
        s_ = "SIĞMADI!"
        b2 = fd.textbbox((0, 0), s_, font=fb_, stroke_width=8)
        tx = (60 + (W - 150)) / 2 - (b2[2] - b2[0]) / 2
        fd.text((tx, CY - 90), s_, font=fb_, fill=(255, 235, 90, int(255 * a)), stroke_width=8, stroke_fill=(0, 0, 0, int(255 * a)))
    frame = bg + gl_full
    if T_X <= t < T_X + 0.25:
        frame += 120 * (1 - (t - T_X) / 0.25)
    fa = np.asarray(full, np.float32)
    al = fa[..., 3:4] / 255.0
    frame = frame * (1 - al) + fa[..., :3] * al
    frame = frame * (1 - txt_a) + txt_rgb * txt_a
    ff.stdin.write(np.clip(frame, 0, 255).astype(np.uint8).tobytes())
    if f % 300 == 0: print("kare", f, flush=True)
ff.stdin.close(); ff.wait()
os.remove(wav_path)
print("bitti", OUT)
