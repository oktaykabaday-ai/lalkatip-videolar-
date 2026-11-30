# ŞABLON (Harami örneği, 30 Kas 2026). Yeni şarkı için: IMG, SONG, OUT, S (başlangıç sn), LYR_END, C (kelime+zaman, kırmızı=1 cinas), CT (beyit zaman aralıkları) ve etiket metnini değiştir.
import subprocess, numpy as np, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

REPO = '/home/claude/lalkatip-videolar-'
IMG = REPO + '/songs/gorseller/harami/01.jpg'
SONG = REPO + '/songs/harami.mp3'
OUT = '/home/claude/work/hook_harami_ornek.mp4'
W, H, FPS = 1080, 1920, 30
S = 128.8                     # clip start in song (s)
LYR_END = 149.2               # lyrics section end
DUR = LYR_END - S + 2.6       # + end card
N = int(DUR * FPS)

# (word, start_s, red?) per line; lines grouped into couplets
C = [
 [[("Yâr", 129.2, 1), ("bildiğim", 129.8, 0), ("çıktı", 130.5, 0), ("yar;", 130.8, 1)],
  [("attı", 131.9, 0), ("ecel", 132.7, 0), ("koynuna!", 133.1, 0)]],
 [[("Kâtibin", 134.4, 0), ("her", 135.4, 0), ("satırı,", 135.5, 1)],
  [("satır", 137.0, 1), ("olur", 137.8, 0), ("boynuna!", 138.3, 0)]],
 [[("Kuruşuna", 139.6, 0), ("dek", 140.3, 0), ("sorup", 140.4, 0), ("da,", 140.6, 0)],
  [("mahşer", 141.6, 0), ("gibi", 142.0, 0), ("kopacağız!", 142.9, 0)]],
 [[("Hesabımızı", 144.4, 0), ("görüp", 145.7, 0), ("de,", 146.1, 0)],
  [("sonra", 146.7, 0), ("yine", 147.4, 0), ("susacağız!", 148.0, 0)]],
]
CT = [(129.0, 133.95), (134.0, 139.3), (139.4, 144.1), (144.2, LYR_END)]

FL = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 74)
FS = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 34)
FT = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf', 96)
FM = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 46)

# background: cover-fit, oversized for Ken Burns
src = Image.open(IMG).convert('RGB')
sc = max(W / src.width, H / src.height) * 1.18
BG = src.resize((int(src.width * sc), int(src.height * sc)), Image.LANCZOS)
BGa = np.asarray(BG).astype(np.float32)

# darkening mask: vignette + middle band for lyrics
yy, xx = np.mgrid[0:H, 0:W]
vig = 1 - 0.55 * (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 1.6)) ** 2)
band = 1 - 0.38 * np.exp(-((yy - 900) / 330.0) ** 2)
MASK = np.clip(vig, 0.25, 1)[..., None] * band[..., None]

# audio + waveform envelope
pcm = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(S), '-t', str(DUR), '-i', SONG, '-f', 'f32le', '-ac', '1', '-ar', '24000', '-'],
                     capture_output=True).stdout
au = np.frombuffer(pcm, np.float32)
hop = 24000 // FPS
au = np.concatenate([au, np.zeros(hop * (N + 4), np.float32)])
env = np.array([np.sqrt(np.mean(au[i*hop:(i+1)*hop] ** 2) + 1e-9) for i in range(N + 2)])
env = env / (env.max() + 1e-9)

random.seed(7)
SMOKE = [dict(x=random.uniform(0, W), y=random.uniform(H*0.3, H), r=random.uniform(160, 340), v=random.uniform(8, 22), a=random.uniform(18, 38)) for _ in range(14)]
EMB = [dict(x=random.uniform(0, W), y=random.uniform(0, H), v=random.uniform(30, 90), s=random.uniform(2, 5), ph=random.uniform(0, 6)) for _ in range(60)]

def frame(i):
    t = i / FPS; ts = S + t
    z = 1.0 + 0.10 * (t / DUR)
    # crop region in BG coords
    fw, fh = BG.width / z / 1.18 * 1.0, BG.height / z / 1.18
    cx = BG.width / 2 + 40 * math.sin(t * 0.15); cy = BG.height / 2 - 60 * (t / DUR)
    box = (cx - fw/2, cy - fh/2, cx + fw/2, cy + fh/2)
    bg = BG.resize((W, H), Image.BILINEAR, box=box)
    a = np.asarray(bg).astype(np.float32)
    flick = 1 + 0.06 * math.sin(t * 9.1) * math.sin(t * 3.7) + 0.04 * env[i]
    a = a * MASK * flick
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for s in SMOKE:
        y = (s['y'] - s['v'] * t) % (H + 400) - 200
        d.ellipse((s['x'] - s['r'], y - s['r'], s['x'] + s['r'], y + s['r']), fill=(200, 190, 175, int(s['a'])))
    ov = ov.filter(ImageFilter.GaussianBlur(60))
    d = ImageDraw.Draw(ov)
    for e in EMB:
        y = (e['y'] - e['v'] * t) % H; x = e['x'] + 14 * math.sin(t + e['ph'])
        al = int(120 + 100 * math.sin(t * 3 + e['ph']))
        d.ellipse((x, y, x + e['s'], y + e['s']), fill=(255, 170, 70, max(0, al)))
    im = Image.alpha_composite(im.convert('RGBA'), ov)
    d = ImageDraw.Draw(im)
    # header
    hdr = 'LÂL KÂTİP'; w = d.textlength(hdr, font=FS)
    d.text((W/2 - w/2, 120), hdr, font=FS, fill=(255, 255, 255, 230), stroke_width=2, stroke_fill=(0, 0, 0))
    tag = 'HARAMİ'; w = d.textlength(tag, font=FS)
    d.rounded_rectangle((W/2 - w/2 - 18, 172, W/2 + w/2 + 18, 222), 12, fill=(170, 20, 30, 220))
    d.text((W/2 - w/2, 178), tag, font=FS, fill='white')
    if ts < LYR_END:
        k = next((j for j, (a0, a1) in enumerate(CT) if a0 <= ts < a1), 0)
        a0, a1 = CT[k]
        fade = min(1, (ts - a0) / 0.25, (a1 - ts) / 0.2)
        y = 820
        for line in C[k]:
            words = [w_ for w_, _, _ in line]
            tw = sum(d.textlength(w_ + ' ', font=FL) for w_ in words) - d.textlength(' ', font=FL)
            x = W/2 - tw/2
            for w_, st, red in line:
                on = ts >= st - 0.05
                pop = max(0, 1 - (ts - st) / 0.25) if on else 0
                col = (230, 40, 45) if (red and on) else ((255, 214, 60) if on else (235, 235, 235))
                alpha = int(255 * fade * (1 if on else 0.55))
                dy = -8 * pop
                d.text((x, y + dy), w_, font=FL, fill=col + (alpha,), stroke_width=5, stroke_fill=(0, 0, 0, alpha))
                x += d.textlength(w_ + ' ', font=FL)
            y += 120
    else:
        u = min(1, (ts - LYR_END) / 0.4)
        dk = Image.new('RGBA', (W, H), (0, 0, 0, int(150 * u))); im = Image.alpha_composite(im, dk); d = ImageDraw.Draw(im)
        for txt, f, yy_, col in [('HARAMİ', FT, 760, (255, 214, 60)), ("Tamamı Spotify'da", FM, 900, (255, 255, 255)), ('Lâl Kâtip', FM, 965, (255, 255, 255))]:
            w = d.textlength(txt, font=f)
            d.text((W/2 - w/2, yy_), txt, font=f, fill=col + (int(255*u),), stroke_width=4, stroke_fill=(0, 0, 0, int(255*u)))
    # waveform (above bottom 25%)
    bars = 48; bw = 10; gap = 8; tot = bars * (bw + gap); x0 = W/2 - tot/2
    for b in range(bars):
        e = env[min(N, max(0, i - abs(b - bars//2)))]
        h = 6 + 70 * e * (0.6 + 0.4 * math.sin(b * 1.7 + t * 6) ** 2)
        x = x0 + b * (bw + gap)
        d.rounded_rectangle((x, 1390 - h/2, x + bw, 1390 + h/2), 4, fill=(255, 214, 60, 200))
    return im.convert('RGB')

af = f'afade=t=in:st=0:d=0.3,afade=t=out:st={DUR-1.2:.2f}:d=1.2,loudnorm=I=-14:TP=-1.0:LRA=11'
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                      '-ss', str(S), '-t', str(DUR), '-i', SONG, '-map', '0:v', '-map', '1:a', '-af', af,
                      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
                      '-shortest', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
for i in range(N):
    p.stdin.write(frame(i).tobytes())
p.stdin.close(); p.wait(); print('done', OUT, N)
