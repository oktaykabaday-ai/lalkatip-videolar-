# Merak Kâtibi · Fizik #1 · 2026-12-03
# "Duvara her çarpışta top ikiye bölünüyor…"
# Tek top çember içinde; duvara her çarpışta (bekleme süresi dolduysa) ikiye bölünür.
# Sayı katlanarak artar, toplar küçülür ve hızlanır; 512'de çember dolar,
# hepsi merkeze çöker ve tekrar TEK top olur (loop).
# Kullanım: python3 2026-12-03.py <çıktı.mp4>
import sys, subprocess, math, os, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.spatial import cKDTree

OUT = sys.argv[1] if len(sys.argv) > 1 else "out.mp4"
W, H, FPS = 1080, 1920, 60
DUR = 30.0
NF = int(DUR * FPS)
SUB = 4
DT = 1.0 / FPS / SUB
rng = np.random.default_rng(20261203)

CX, CY, RR = 540.0, 900.0, 410.0   # çember
CAP = 512
T_GROW_END = 26.2    # çöküş başlar
T_MERGE = 28.6       # tek top
PALETTE = np.array([(255, 60, 200), (0, 240, 255), (255, 220, 40), (120, 255, 90),
                    (170, 90, 255), (255, 120, 40), (60, 140, 255), (255, 70, 90)], float)
PENTA = [0, 2, 4, 7, 9, 12, 14, 16]  # majör pentatonik, yarım ton (C)

def radius_for(n):
    return float(np.clip(34 - 3.2 * math.log2(max(n, 1)), 10.5, 34))

# ---------------- FİZİK ----------------
pos = np.array([[CX, CY - 40]], float)
ang0 = math.radians(-58)
vel = np.array([[math.cos(ang0), math.sin(ang0)]]) * 560
col = np.array([0])
cool = np.array([0.0])
events = []  # (zaman, renk_idx, kazanç)
frames_state = []
t = 0.0
merge_flash = 0.0
for f in range(NF):
    for s in range(SUB):
        t = (f * SUB + s) * DT
        n = len(pos)
        r = radius_for(n)
        if t < T_GROW_END:
            speed = 560 + 380 * (t / T_GROW_END) ** 1.5
            vel += np.array([0, 140.0]) * DT  # hafif yerçekimi
            pos += vel * DT
            # top-top
            if n > 1:
                tree = cKDTree(pos)
                pairs = tree.query_pairs(2 * r, output_type='ndarray')
                if len(pairs):
                    i, j = pairs[:, 0], pairs[:, 1]
                    d = pos[j] - pos[i]
                    dist = np.linalg.norm(d, axis=1) + 1e-6
                    nrm = d / dist[:, None]
                    ov = (2 * r - dist)[:, None] * 0.5
                    np.add.at(pos, i, -nrm * ov)
                    np.add.at(pos, j, nrm * ov)
                    rv = np.einsum('ij,ij->i', vel[j] - vel[i], nrm)
                    m = rv < 0
                    imp = (rv * m)[:, None] * nrm
                    np.add.at(vel, i, imp)
                    np.add.at(vel, j, -imp)
            # duvar
            d = pos - np.array([CX, CY])
            dist = np.linalg.norm(d, axis=1) + 1e-6
            hit = dist > RR - r
            if hit.any():
                idx = np.where(hit)[0]
                nrm = d[idx] / dist[idx, None]
                pos[idx] = np.array([CX, CY]) + nrm * (RR - r - 0.5)
                vn = np.einsum('ij,ij->i', vel[idx], nrm)
                out = vn > 0
                vel[idx[out]] -= 2 * vn[out, None] * nrm[out]
                # hız normalize
                sp = np.linalg.norm(vel[idx], axis=1) + 1e-6
                vel[idx] *= (speed / sp)[:, None]
                # bölünme
                new_p, new_v, new_c = [], [], []
                cur_n = len(pos)
                for k, b in enumerate(idx):
                    if not out[k]:
                        continue
                    if cool[b] <= 0 and cur_n + len(new_p) < CAP:
                        a = rng.uniform(0.35, 0.6) * (1 if rng.random() < .5 else -1)
                        c, sn = math.cos(a), math.sin(a)
                        v = vel[b]
                        v2 = np.array([v[0] * c - v[1] * sn, v[0] * sn + v[1] * c])
                        p2 = pos[b] - nrm[k] * (r * 2.1)
                        new_p.append(p2); new_v.append(v2)
                        new_c.append((col[b] + 1 + rng.integers(0, 3)) % len(PALETTE))
                        cool[b] = 1.45 + 0.5 * rng.random()
                        events.append((t, int(new_c[-1]), 1.0))
                    else:
                        events.append((t, int(col[b]), 0.35))
                if new_p:
                    pos = np.vstack([pos, new_p]); vel = np.vstack([vel, new_v])
                    col = np.concatenate([col, new_c])
                    cool = np.concatenate([cool, 1.45 + 0.5 * rng.random(len(new_p))])
            cool -= DT
        else:
            # çöküş: merkeze çekilme
            k = min(1.0, (t - T_GROW_END) / (T_MERGE - T_GROW_END))
            target = np.array([CX, CY - 40])
            pos += (target - pos) * (DT * (2 + 22 * k ** 2))
            vel *= 0.98
            if t >= T_MERGE and len(pos) > 1:
                pos = pos[:1].copy(); pos[0] = target
                vel = np.array([[math.cos(ang0), math.sin(ang0)]]) * 0
                col = np.array([0]); cool = np.array([0.0])
                events.append((t, 0, -1))  # büyük birleşme
    frames_state.append((pos.copy(), col.copy(), radius_for(len(pos)) if t < T_GROW_END else None))

counts = [len(s[0]) for s in frames_state]
if os.environ.get("PHYS"): print("N", [counts[int(x * FPS)] for x in range(0,27)]); sys.exit()
print("N @5s,10s,15s,20s,25s,26s:", [counts[int(x * FPS)] for x in (5, 10, 15, 20, 25, 26)])

# Son saniyede tek top merkezden ilk kareye doğru hareket etsin (loop)
merge_f = int(T_MERGE * FPS) + 1
p0 = frames_state[0][0][0]
for f in range(merge_f, NF):
    u = (f - merge_f) / max(1, NF - 1 - merge_f)
    p = np.array([CX, CY - 40]) + (p0 - np.array([CX, CY - 40])) * 0  # merkezde bekle
    frames_state[f] = (np.array([p]), np.array([0]), 34.0)

# ---------------- SES ----------------
SR = 48000
NS = int(DUR * SR)
aud = np.zeros((NS, 2), np.float32)
base = 523.25  # C5
def ding(freq, length=0.32):
    n = int(length * SR); tt = np.arange(n) / SR
    env = np.exp(-tt * 13) * np.minimum(1, tt * 400)
    return (np.sin(2 * np.pi * freq * tt) + 0.35 * np.sin(2 * np.pi * freq * 2.01 * tt)
            + 0.12 * np.sin(2 * np.pi * freq * 3.0 * tt)) * env
dcache = {}
# kare başına en fazla 3 ses
by_frame = {}
for (te, ci, g) in events:
    by_frame.setdefault(int(te * FPS), []).append((te, ci, g))
for fr, evs in by_frame.items():
    big = [e for e in evs if e[2] < 0]
    norm = sorted([e for e in evs if e[2] >= 0], key=lambda e: -e[2])[:3]
    dens = min(1.0, len(evs) / 3)
    for (te, ci, g) in norm:
        key = ci
        if key not in dcache:
            dcache[key] = ding(base * 2 ** (PENTA[ci] / 12))
        s = dcache[key]
        i0 = int(te * SR); i1 = min(NS, i0 + len(s))
        gain = (0.22 * g) / (1 + 0.6 * dens * (len(norm) - 1))
        pan = 0.5 + 0.35 * math.sin(ci * 1.7)
        aud[i0:i1, 0] += s[:i1 - i0] * gain * (1 - pan) * 2
        aud[i0:i1, 1] += s[:i1 - i0] * gain * pan * 2
# ambient pad
tt = np.arange(NS) / SR
grow = np.clip(tt / T_GROW_END, 0, 1)
pad = np.zeros(NS)
for fr_ in (130.81, 196.0, 261.63, 329.63, 392.0):
    lfo = 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * tt + fr_)
    pad += np.sin(2 * np.pi * fr_ * tt + 0.3 * np.sin(2 * np.pi * 0.3 * tt)) * lfo
pad *= (0.025 + 0.06 * grow ** 2)
# çöküşte yükselen whoosh
noise = rng.standard_normal(NS)
from scipy.signal import lfilter
nz = lfilter([0.05], [1, -0.95], noise)
wm = np.clip((tt - T_GROW_END) / (T_MERGE - T_GROW_END), 0, 1) * (tt < T_MERGE)
whoosh = nz * wm ** 2 * 0.9
riser = np.sin(2 * np.pi * (200 + 600 * wm) * tt) * wm ** 3 * 0.08 * (tt < T_MERGE)
# birleşme: boom + akor
boom = np.zeros(NS)
im = int(T_MERGE * SR); bt = tt[im:] - T_MERGE
boom[im:] = (np.sin(2 * np.pi * 55 * bt) * np.exp(-bt * 3) * 0.6
             + sum(np.sin(2 * np.pi * f_ * bt) for f_ in (523.25, 659.25, 783.99, 1046.5)) * np.exp(-bt * 2.2) * 0.07)
mono = pad + whoosh + riser + boom
aud[:, 0] += mono; aud[:, 1] += mono
# yumuşak giriş/çıkış (loop)
fade = int(0.03 * SR)
aud[:fade] *= np.linspace(0, 1, fade)[:, None]
aud[-int(0.25 * SR):] *= np.linspace(1, 0, int(0.25 * SR))[:, None]
aud /= max(1e-6, np.abs(aud).max()) / 0.9
wav_path = OUT + ".wav"
with wave.open(wav_path, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((aud * 32767).astype(np.int16).tobytes())

# ---------------- GÖRÜNTÜ ----------------
FB = "/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf"
f_head = ImageFont.truetype(FB, 74)
f_tag = ImageFont.truetype(FB, 30)
f_cnt = ImageFont.truetype(FB, 96)
f_lbl = ImageFont.truetype(FB, 40)

bg = np.zeros((H, W, 3), np.float32)
yy, xx = np.mgrid[0:H, 0:W]
rad = np.sqrt((xx - CX) ** 2 + (yy - CY) ** 2)
bg[..., 0] = 10 + 14 * np.exp(-rad / 900); bg[..., 1] = 8 + 6 * np.exp(-rad / 900); bg[..., 2] = 22 + 26 * np.exp(-rad / 900)
del yy, xx, rad

# statik yazı katmanı (RGBA)
txt = Image.new("RGBA", (W, H), (0, 0, 0, 0))
td = ImageDraw.Draw(txt)
td.text((60, 70), "MERAK KÂTİBİ", font=f_tag, fill=(200, 170, 255, 235))
lines = ["Duvara her çarpışta", "top ikiye bölünüyor…"]
y = 170
for ln in lines:
    td.text((60, y), ln, font=f_head, fill=(255, 255, 255, 255), stroke_width=5, stroke_fill=(0, 0, 0, 255))
    y += 96
td.text((60, y + 6), "Çember dolunca ne olacak?", font=f_lbl, fill=(255, 225, 80, 255), stroke_width=3, stroke_fill=(0, 0, 0, 255))
txt_np = np.asarray(txt).astype(np.float32)
txt_a = txt_np[..., 3:4] / 255.0
txt_rgb = txt_np[..., :3]
assert max(td.textbbox((60, 170 + 96), lines[1], font=f_head)[2], td.textbbox((60, 170), lines[0], font=f_head)[2]) < W - 150

HW, HH = W // 2, H // 2
trail = np.zeros((HH, HW, 3), np.float32)

cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
       "-i", wav_path, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000",
       "-movflags", "+faststart", "-shortest", OUT]
ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)

flash_frames = int(T_MERGE * FPS)
for f in range(NF):
    t = f / FPS
    p, c, r = frames_state[f]
    n = len(p)
    if r is None:  # çöküş
        k = min(1.0, (t - T_GROW_END) / (T_MERGE - T_GROW_END))
        r = radius_for(CAP) * (1 - 0.5 * k)
    # trail + glow (yarım çözünürlük)
    trail *= 0.80
    gl = Image.new("RGB", (HW, HH), (0, 0, 0))
    gd = ImageDraw.Draw(gl)
    hue_t = t * 0.6
    ring_col = tuple(int(v) for v in PALETTE[int(hue_t) % 8] * (1 - hue_t % 1) + PALETTE[(int(hue_t) + 1) % 8] * (hue_t % 1))
    k_col = 1.0
    if t >= T_GROW_END and t < T_MERGE:
        k_col = 1 + 1.5 * (t - T_GROW_END) / (T_MERGE - T_GROW_END)
    gd.ellipse([(CX - RR - 4) / 2, (CY - RR - 4) / 2, (CX + RR + 4) / 2, (CY + RR + 4) / 2], outline=ring_col, width=5)
    for i in range(n):
        x, y_ = p[i] / 2; rr = r / 2 * 1.25
        gd.ellipse([x - rr, y_ - rr, x + rr, y_ + rr], fill=tuple(int(v) for v in PALETTE[c[i]]))
    gnp = np.asarray(gl).astype(np.float32)
    trail = np.maximum(trail, gnp * 0.55)
    blur = np.asarray(gl.filter(ImageFilter.GaussianBlur(9))).astype(np.float32)
    halo = trail + blur * 1.6 * k_col
    halo_full = np.asarray(Image.fromarray(np.clip(halo, 0, 255).astype(np.uint8)).resize((W, H), Image.BILINEAR)).astype(np.float32)
    frame = bg + halo_full
    # birleşme flaşı
    if t >= T_MERGE:
        fl = max(0.0, 1 - (t - T_MERGE) / 0.6)
        frame += 120 * fl
    img = Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    d.ellipse([CX - RR - 3, CY - RR - 3, CX + RR + 3, CY + RR + 3], outline=tuple(min(255, int(v * 0.5 + 128)) for v in ring_col), width=6)
    for i in range(n):
        x, y_ = p[i]
        cc = PALETTE[c[i]]
        d.ellipse([x - r, y_ - r, x + r, y_ + r], fill=tuple(int(v) for v in cc))
        hr = r * 0.45
        d.ellipse([x - hr - r * 0.2, y_ - hr - r * 0.25, x + hr - r * 0.2, y_ + hr - r * 0.25], fill=tuple(int(v * 0.4 + 153) for v in cc))
    # sayaç (alt bölge, alt %25'in üstünde)
    shown = n if t < T_GROW_END else (CAP if t < T_MERGE else 1)
    lab = "TOP SAYISI"
    d.text((60, 1335), lab, font=f_lbl, fill=(190, 190, 220), stroke_width=2, stroke_fill=(0, 0, 0))
    cnt_col = (255, 255, 255) if shown < CAP else (255, 80, 120)
    d.text((330, 1300), f"{shown}", font=f_cnt, fill=cnt_col, stroke_width=4, stroke_fill=(0, 0, 0))
    d.text((640, 1335), f"{t:4.1f} sn", font=f_lbl, fill=(190, 190, 220), stroke_width=2, stroke_fill=(0, 0, 0))
    out = np.asarray(img).astype(np.float32)
    out = out * (1 - txt_a) + txt_rgb * txt_a
    ff.stdin.write(np.clip(out, 0, 255).astype(np.uint8).tobytes())
    if f % 300 == 0:
        print("kare", f, "N", n, flush=True)
ff.stdin.close(); ff.wait()
os.remove(wav_path)
print("bitti", OUT)
