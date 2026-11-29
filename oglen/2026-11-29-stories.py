# -*- coding: utf-8 -*-
import math, subprocess, sys, os
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mamut import *

def arrow_up(d, cx, cy, s, col):
    d.polygon([(cx, cy - 40 * s), (cx - 34 * s, cy), (cx - 12 * s, cy), (cx - 12 * s, cy + 36 * s), (cx + 12 * s, cy + 36 * s), (cx + 12 * s, cy), (cx + 34 * s, cy)], fill=col)

def flame(d, cx, cy, s):
    d.polygon([(cx, cy - 26 * s), (cx + 14 * s, cy), (cx + 10 * s, cy + 14 * s), (cx - 10 * s, cy + 14 * s), (cx - 14 * s, cy)], fill=(255, 120, 30))
    d.polygon([(cx, cy - 8 * s), (cx + 7 * s, cy + 6 * s), (cx - 7 * s, cy + 6 * s)], fill=(255, 220, 80))

def promo(d, y):
    f = F_BOLD(38); txt = "Kaybedenin Sesini · link profilde"
    b = d.textbbox((0, 0), txt, font=f); w = b[2] - b[0]
    x0 = W / 2 - (w + 50) / 2
    d.rounded_rectangle([x0 - 24, y - 38, x0 + w + 74, y + 38], radius=20, fill=(20, 12, 10), outline=(255, 120, 30), width=3)
    flame(d, x0 + 18, y + 2, 1.1)
    tc(d, (x0 + 50 + w / 2, y), txt, f, WHITE)

def story1(src, out):
    T0, T1 = 0.0, 4.4
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(T0), "-t", str(T1 - T0), "-i", src, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-ss", str(T0), "-t", str(T1 - T0), "-i", src,
                          "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-af", f"afade=t=out:st={T1 - T0 - 0.4}:d=0.4",
                          "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for i, f in enumerate(fr):
        t = i / 30
        im = Image.fromarray(f); d = ImageDraw.Draw(im)
        pul = 1 + 0.05 * math.sin(t * 8)
        bw = 700 * pul
        d.rounded_rectangle([W / 2 - bw / 2, 330, W / 2 + bw / 2, 470], radius=28, fill=RED, outline=WHITE, width=5)
        tc(d, (W / 2 - 50, 400), "YENİ VİDEO", F_CAP(int(76 * pul)), WHITE)
        arrow_up(d, W / 2 + 280 * pul, 400 - 6 * math.sin(t * 8), 1.2, WHITE)
        d.rounded_rectangle([W / 2 - 400, 1440, W / 2 + 400, 1520], radius=20, fill=(0, 0, 0))
        tc(d, (W / 2, 1480), "Tamamı profilde · Lâl Kâtip", F_CAP(50), GOLD)
        promo(d, 1580)
        p.stdin.write(np.asarray(im).tobytes())
    p.stdin.close(); p.wait()

def headphones(d, cx, cy, s, col):
    d.arc([cx - 90 * s, cy - 90 * s, cx + 90 * s, cy + 90 * s], 180, 360, fill=col, width=int(16 * s))
    for sx in (-1, 1):
        d.rounded_rectangle([cx + sx * 90 * s - 26 * s, cy - 10 * s, cx + sx * 90 * s + 26 * s, cy + 70 * s], radius=int(14 * s), fill=col)

def story2(out):
    songs = [("kaybedenin-sesini", "KAYBEDENİN SESİNİ"), ("yargila", "YARGILA"), ("harami", "HARAMİ")]
    SEG = 4.6; total = SEG * 3; N = int(total * SR)
    mix = np.zeros((N, 2), np.float32)
    for k, (fn, _) in enumerate(songs):
        s = load(f"{REPO}/songs/{fn}.mp3"); st = best_start(s, SEG) + 3 * SR
        seg = s[st:st + int(SEG * SR)].copy()
        fd = int(0.25 * SR); seg[:fd] *= np.linspace(0, 1, fd)[:, None]; seg[-fd:] *= np.linspace(1, 0, fd)[:, None]
        a = int(k * SEG * SR); mix[a:a + len(seg)] += seg
    mix = (mix / np.abs(mix).max() * 0.9).astype(np.float32)
    wav = out + ".wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_f32le", wav], input=mix.tobytes(), check=True)
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-i", wav,
                          "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-af", "loudnorm=I=-14:TP=-1.0", "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
                          "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    base = sun(bgimg(BG_DARK), W / 2, 820, 520, (120, 20, 30))
    for fi in range(int(total * FPS)):
        t = fi / FPS; k = min(2, int(t / SEG)); lt = t - k * SEG
        im = base.copy(); d = ImageDraw.Draw(im)
        # ışık huzmeleri
        for j in range(6):
            ang = -math.pi / 2 + math.sin(t * 0.6 + j) * 0.5 + (j - 2.5) * 0.18
            x2 = W / 2 + math.cos(ang) * 1400; y2 = 1900 + math.sin(ang) * 1400
            d.line([(W / 2, 1900), (x2, y2)], fill=(40, 14, 20), width=60)
        headphones(d, W / 2, 340, 1.0, GOLD)
        a0 = ease(t / 0.5)
        tc(d, (W / 2, 520), "BUGÜN ÇIKTI", F_CAP(int(120 * (0.9 + 0.1 * a0))), WHITE, stroke=6)
        tc(d, (W / 2, 620), "3 YENİ ŞARKI · LÂL KÂTİP", F_BOLD(44), GOLD)
        # şarkı kartı
        ca = ease(lt / 0.35) * (1 - ease((lt - SEG + 0.3) / 0.3))
        y = 880 + (1 - ca) * 60
        d.rounded_rectangle([110, y - 150, W - 110, y + 150], radius=30, fill=(18, 10, 14), outline=RED, width=6)
        tc(d, (W / 2, y - 80), f"{k + 1} / 3", F_BOLD(40), (190, 190, 190))
        nm = songs[k][1]
        tc(d, (W / 2, y + 10), nm, fit(F_CAP, nm, 780, 110), tuple(int(c * (0.3 + 0.7 * ca)) for c in WHITE), stroke=4)
        # ekolayzır
        for b in range(24):
            hgt = 16 + 44 * abs(math.sin(t * (5 + b % 5) + b * 1.3))
            x = 180 + b * 30
            d.rectangle([x, y + 132 - hgt * 0.5, x + 18, y + 132], fill=GOLD if b % 3 else RED)
        # liste
        for j, (_, n2) in enumerate(songs):
            col = GOLD if j == k else (120, 110, 100)
            tc(d, (W / 2, 1170 + j * 75), n2, F_BOLD(50) if j != k else F_CAP(54), col)
        tc(d, (W / 2, 1430), "Spotify'da · Lâl Kâtip", F_CAP(58), WHITE, stroke=3)
        promo(d, 1530)
        if lt < 0.12 and k > 0:
            im = Image.fromarray(np.clip(np.asarray(im).astype(np.float32) + (1 - lt / 0.12) * 120, 0, 255).astype(np.uint8))
        p.stdin.write(finish(im, t, 14).tobytes())
    p.stdin.close(); p.wait(); os.remove(wav)

if __name__ == "__main__":
    story1(sys.argv[1], sys.argv[2]); story2(sys.argv[3])
