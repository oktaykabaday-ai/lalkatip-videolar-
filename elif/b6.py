# Elif · Bölüm 6 · HATIRLA  (30 sn)
# Oylama B5: A 1580 / B 0300 -> KAZANAN parametresi
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
import os, lib
from lib import *

lib.LABEL = 'BÖLÜM 6 · HATIRLA'
KAZANAN = sys.argv[1] if len(sys.argv) > 1 else 'A'          # B5 oylaması
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/elif_bolum6.mp4'
KOD = '1580' if KAZANAN == 'A' else '0300'

S17, S22, S11 = L('b_17.png'), L('b_22.png'), L('b_11.png')
# not kartı B2'de yazılırken kalmıştı ("Ho / E") -> tam yazıyı yeniden yaz
_nd = ImageDraw.Draw(S11)
_nd.rectangle((190, 462, 890, 896), fill=(238, 231, 215))
_nd.line([(190, 680), (890, 680)], fill=(215, 208, 192), width=3)
_nd.text((540, 590), 'Hoş geldin', font=F(HAND, 120), fill=(35, 45, 110), anchor='mm')
_nd.text((540, 780), 'Elif', font=F(HAND, 130), fill=(35, 45, 110), anchor='mm')
# f_6: dış cephe. Yürüyen figür en altta; baked altyazıyı (y~1480-1580) bulanıklaştır, sahneyi 520px yukarı kaydır
_raw = Image.open(os.path.join(A, 'f_6.png')).convert('RGB').resize((W, H))
_box = (0, 1280, W, 1556); _reg = _raw.crop(_box)
for _ in range(3): _reg = _reg.filter(ImageFilter.GaussianBlur(40))
_raw.paste(_reg, _box)
SHIFT = 660
F6 = Image.new('RGB', (W, H), (16, 18, 30)); F6.paste(_raw.crop((0, SHIFT, W, H)), (0, 0))
Q5 = make_q('ŞİFRE NE?', '1580', '0300', 120)
VOTE = vote_win(Q5, KAZANAN)
Q6 = make_q('ŞİMDİ NE YAPSIN?', "DİĞER ELİF'İ|UYAR", 'SAKLAN|VE İZLE')

# f_6: pencere ışığını bul (sarı pikseller, binanın sol penceresi)
_a = np.asarray(F6).astype(np.int16)
_m = (_a[..., 0] > 170) & (_a[..., 1] > 120) & (_a[..., 2] < 140)
_m[:700 - SHIFT] = False; _m[1250 - SHIFT:] = False; _m[:, 560:] = False
ys, xs = np.where(_m)
WX, WY = (xs.mean(), ys.mean()) if len(xs) else (0.37 * W, 0.2 * H)
WIN = (WX / W, WY / H)
# ışık söndü: sıcak haleyi ölçülen duvar rengine yumuşakça çek, pencereyi koyu cam + kayıt olarak yeniden çiz
_off = _a.astype(np.float32).copy()
yy, xx = np.ogrid[:H, :W]
_r = np.sqrt((xx - WX) ** 2 + (yy - WY) ** 2)
_lum = _off.mean(axis=2)
_ring = (_r > 235) & (_r < 270) & (_lum > 70) & (xx > WX)
_wall = np.median(_off[_ring], axis=0) if _ring.sum() > 50 else np.array([88, 94, 128], np.float32)
_k = np.clip((_lum - _wall.mean()) / 25, 0, 1) * np.clip((240 - _r) / 80, 0, 1)
_off = _off * (1 - _k[..., None]) + _wall * _k[..., None]
_x0, _x1, _y0, _y1 = xs.min() - 6, xs.max() + 6, ys.min() - 6, ys.max() + 6
_im = Image.fromarray(_off.clip(0, 255).astype(np.uint8)); _dd = ImageDraw.Draw(_im)
_dd.rectangle((_x0, _y0, _x1, _y1), fill=(52, 56, 80))
_dd.rectangle((_x0 + 6, _y0 + 6, _x1 - 6, _y1 - 6), fill=(18, 20, 34))
_dd.line([((_x0 + _x1) / 2, _y0), ((_x0 + _x1) / 2, _y1)], fill=(52, 56, 80), width=6)
_dd.line([(_x0, (_y0 + _y1) / 2), (_x1, (_y0 + _y1) / 2)], fill=(52, 56, 80), width=6)
_off = np.asarray(_im).astype(np.float32)
F6_OFF = Image.fromarray(_off.clip(0, 255).astype(np.uint8))

SC = [(0, 3, 'hook'), (3, 5.5, 'tunel'), (5.5, 8, 'oy'), (8, 11.5, 'kod'), (11.5, 15, 'acil'),
      (15, 18.5, 'saat'), (18.5, 21.5, 'pencere'), (21.5, 24.5, 'isik'), (24.5, 27, 'not'), (27, 30, 'soru')]
SUB = {
    'tunel': [('Tünelde ', 0), ('çentikler', 1), (' vardı…|ve tek bir harf: ', 0), ('E.', 1)],
    'oy': [('Siz ', 0), (KOD, 1), (' dediniz.', 0)],
    'kod': [('-'.join(KOD) + '.|', 0), ('Kilit açıldı.', 1)],
    'acil': [('Ama kapı dışarı değil…|', 0), ('rasathaneye', 1), (' açıldı.', 0)],
    'saat': [('Saat ', 0), ('02.40', 1), ("'tı.|Gece baştan başlıyordu.", 0)],
    'pencere': [('Dışarıdan biri|', 0), ('rasathaneye', 1), (' yürüyordu.', 0)],
    'isik': [('Elif ışığı söndürdü.|Çünkü gelen… ', 0), ('KENDİSİYDİ.', 1)],
    'not': [('Kapıdaki notun el yazısı…|', 0), ('ONUNDU.', 1)],
    'soru': [('Sen olsan ', 0), ('ne yapardın?', 1)],
}
SUBL = {k: sub(v) for k, v in SUB.items()}
CLK = {'hook': '03:13', 'tunel': '03:10', 'oy': '03:12', 'kod': '03:13', 'acil': '02:40', 'saat': '02:40',
       'pencere': '02:40', 'isik': '02:41', 'not': '02:41', 'soru': '02:41'}
HDR = {k: header(v) for k, v in CLK.items()}
HEAD = headline('ŞİFRE DOĞRUYDU…', 'AMA KAPI DIŞARI AÇILMADI.')
CLOCK_BIG = Image.new('RGBA', (W, H)); _d = ImageDraw.Draw(CLOCK_BIG)
_d.rounded_rectangle((250, 560, 830, 820), 30, fill=(8, 10, 18, 215), outline=RED + (255,), width=6)
_d.text((540, 690), '02:40', font=F(BLK, 170), fill=RED + (255,), anchor='mm')
CLOCK_GLOW = CLOCK_BIG.filter(ImageFilter.GaussianBlur(18))

def scene(name, lt):
    if name == 'hook':
        im = zoom(scene_door(KOD, ok=True), 1.5 - 0.2 * lt / 3, 0.5, 0.4)
        fl = 0.85 + 0.15 * math.sin(lt * 23) * math.sin(lt * 7)
        im = darkness(im, W / 2 + 60 * math.sin(lt * 2), 1000, 520 * fl, 0.05)
        return Image.alpha_composite(im.convert('RGBA'), HEAD)
    if name == 'tunel':
        im = scene_tunnel(lt)
        im = darkness(im, W / 2 + 80 * math.sin(lt * 1.6), 900, 520, 0.05)
        elif_back(ImageDraw.Draw(im), W / 2 + 40, 1260 + 10 * abs(math.sin(lt * 4)), 0.9)
        return im.convert('RGBA')
    if name == 'oy':
        return zoom(VOTE, 1.0 + 0.05 * lt / 2.5, 0.5, 0.5).convert('RGBA')
    if name == 'kod':
        n = min(4, int(lt / 0.55))
        ok = lt > 2.5
        im = zoom(scene_door(KOD[:n] + '?' * (4 - n), ok=ok), 1.55 + 0.1 * lt / 3.5, 0.5, 0.39)
        if ok and lt < 2.75:  # KLİK sarsıntısı
            im = Image.fromarray(np.roll(np.asarray(im), int(10 * math.sin(lt * 90)), axis=1))
        return darkness(im, W / 2, 760, 560, 0.1).convert('RGBA')
    if name == 'acil':
        if lt < 2.3:
            p = min(1, max(0, (lt - 0.2) / 2.0)) ** 0.9
            im = zoom(scene_door(KOD, ok=True, open_=p), 1.0 + 0.5 * p, 0.5, 0.4)
            return im.convert('RGBA')
        k = min(1, (lt - 2.3) / 0.5)
        a = zoom(scene_door(KOD, ok=True, open_=1), 1.5, 0.5, 0.4)
        b = zoom(S17, 1.15 - 0.08 * (lt - 2.3), 0.5, 0.45)
        return Image.blend(a, b, k).convert('RGBA')
    if name == 'saat':
        im = zoom(S22, 1.05 + 0.05 * lt / 3.5, 0.5, 0.5).convert('RGBA')
        pul = 0.75 + 0.25 * math.sin(lt * 7)
        g = CLOCK_GLOW.copy(); g.putalpha(g.getchannel('A').point(lambda v: int(v * pul)))
        im = Image.alpha_composite(im, g)
        return Image.alpha_composite(im, CLOCK_BIG)
    if name == 'pencere':
        return zoom(F6, 1.0 + 0.08 * lt / 3, 0.5, 0.35).convert('RGBA')
    if name == 'isik':
        src = F6 if lt < 1.1 else F6_OFF
        if 1.1 <= lt < 1.25: src = Image.blend(F6, F6_OFF, (lt - 1.1) / 0.15)
        return zoom(src, 1.6 + 0.4 * min(1, lt / 3), WIN[0], WIN[1]).convert('RGBA')
    if name == 'not':
        return zoom(S11, 1.0 + 0.12 * lt / 2.5, 0.5, 0.32).convert('RGBA')
    if name == 'soru':
        return Q6.convert('RGBA')

if __name__ == '__main__':
    render(OUT, SC, scene, SUBL, HDR)
    print('tamam', OUT, 'pencere', WIN)
