# Elif – "Sen seç" dizisi (30 sn, 1080x1920)
- lib.py: ortak çizim/kurgu (başlık, altyazı bandı, el feneri, taş duvar, Elif sırttan, tünel, şifreli kapı, oylama kartı, render()).
- assets/: B2 kareleri (b_*.png, f_*.png — L() ile alt yazısı bulanıklaştırılarak yüklenir), muzik.m4a (dizinin 30 sn müziği).
- bN.py: her bölümün kurgusu. Çalıştır: `cd elif && python3 b6.py A /tmp/out.mp4` (1. argüman önceki oylamanın kazananı).
- notlar.md: HİKÂYE İNCİLİ — yeni bölümden önce oku, çelişme.
Yapı: 0-3 hook (2 satır başlık) · 3-8 önceki bölüm özeti + "Siz X dediniz" · 8-27 yeni olaylar (4-6 sahne) · 27-30 A/B oylama. Üst etiket lib.LABEL = 'BÖLÜM N · AD' (kısa, ≤18 karakter).
