# 3D Stüdyo (Remotion + three.js) — her oturumda ~1 dakikada kurulum

Her Claude oturumunun çalışma alanı ayrı; stüdyo dosyaları oturumlar arasında taşınmaz. Bu yüzden her yeni oturumda
aşağıdaki adımlarla yeniden kurulur (node_modules repoya konmaz).

## Kurulum
```bash
mkdir -p ~/studio3d && cd ~/studio3d
git clone --depth 1 https://github.com/EssouliAnas/claude-animated-shorts
cd claude-animated-shorts/studio
npm install --no-audit --no-fund          # npm kayıt defteri izinli (29 Kas 2026'da test edildi, 6 sn)
python3 -c "import numpy, scipy"          # ses betikleri için (yoksa: pip install --break-system-packages numpy scipy)
```
- Proje: MIT lisanslı topluluk sürümü (orijinal: mromidev/claude-animated-shorts). setup.sh 29 Kas'ta incelendi: sadece
  pip/npm paketleri, kenney.nl'den CC0 modeller ve ~/.claude/skills bağlantısı yapıyor. Zararlı bir şey yok.
- SKILL.md (proje kökünde) — kısa film iş akışı; okuyup uy.

## Tarayıcı (önemli)
Remotion kendi Chrome'unu remotion.media'dan indirmek istiyor; o site ağ geçidinde ENGELLİ. Bunun yerine ortamdaki
hazır headless shell kullanılır:
```bash
export CHROME=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
export REMOTION_TMP=/tmp/rtmp
# test: iki kare
node scripts/bridge-stills.mjs out/bridge/test_ 100,700 0.5
```
Render API'sinde `browserExecutable: process.env.CHROME`, `chromiumOptions: { gl: "angle" }` kullan.
(Yol değişmişse: `ls /opt/pw-browsers/` ya da `which google-chrome`.)

## Kenney 3D modelleri
`node scripts/get-models.mjs` kenney.nl'den indirir; o site de ENGELLİ (29 Kas). Oktay izin listesine kenney.nl ekledi;
yeni oturumda tekrar dene. Olmazsa modeller olmadan render çalışır (eşyalar kodla çizilir).
- 29 Kas 15:55 yeni oturumda TEKRAR denendi: kenney.nl hâlâ 403 ("no rule allows this host"). İzin henüz etkili değil.
- Not: Node fetch proxy kullanmıyor; izin açılınca `NODE_USE_ENV_PROXY=1 node scripts/get-models.mjs` ile çalıştır.

## Notlar
- Bir kare birkaç saniye; 60 sn video saatler sürebilir. 12:00/18:00 görevlerine koymadan önce süreyi ölç.
- Kumarbaz 3D denemesi için: kumarbaz/bolumler.py sahneleri (kapı, masa, felek, kartlar, ödül...) 3D'ye çevrilecek;
  ilk test: Bölüm 1'den 3-4 sahne, ses kumarbaz/ ile aynı (Speko Kaan).

## Kumarbaz 3D testi (29 Kas 2026) — `studio3d/kumarbaz-3d/`
Kurulumdan sonra kodu stüdyoya kopyala ve kaydet:
```bash
S=~/studio3d/claude-animated-shorts/studio; R=<repo>/studio3d/kumarbaz-3d
mkdir -p $S/src/videos/kumarbaz && cp $R/src/* $S/src/videos/kumarbaz/ && cp $R/scripts/* $S/scripts/
# src/Root.tsx'e ekle: import { KumarbazTest, KUMARBAZ_FRAMES } from "./videos/kumarbaz/Kumarbaz";
#   <Composition id="KumarbazTest" component={KumarbazTest} durationInFrames={KUMARBAZ_FRAMES} fps={30} width={1080} height={1920} />
node scripts/bridge-stills.mjs out/kumarbaz/x_ 60,190,265,395 0.5 KumarbazTest      # 4 kare ~1 dk
node scripts/render-timed.mjs KumarbazTest out/kumarbaz/test.mp4 1 2                # video + süre ölçümü
```
- Sahneler (B1): masa (geniş, dönen) → felek (gölgede, gülümser) → fiş (Kenan son parayı atar) → kartlar (K♠K♥ vs A♠A♦ açılır).
- Eşyalar tamamen kodla (Kenney yok). Karakterler bridge toon.ts kartları (Kenan kahverengi ceket, Felek beyaz takım + bıyık).
- ÖLÇÜM: 14 sn (420 kare) 1080x1920, concurrency 2 → 20 dk 39 sn = 2,95 sn/kare (~88x gerçek zaman, 2 CPU, yazılım GL).
  → 60 sn bölüm ≈ 88 dk. 18:00 görevinde 3D için en az 2 saat pay bırak ya da önceden render et.
- Bilinen eksikler: ses/müzik yok; kartlar sahnesinde kamera döndükçe Kenan'ın asları kadraj dışına kayıyor; Felek fazla karanlık olabilir.

## Kumarbaz B1 tam 3D (29 Kas 2026, 17:15) — `videos/2026-11-29-kumarbaz-b1-3d.mp4`
- 13 sahne; ses = 2D B1'in ses kanalı (sahne başları 2D videodaki karartmalardan ölçüldü, story.ts `S`). İpucu (as köşesi) 0:36.9-0:37.5.
- 3D 720x1280 çizilip (inputProps dpr, varsayılan 0.667) 1080x1920'ye büyütülüyor; yazılar DOM'da tam çözünürlük.
- ÖLÇÜM: 59 sn (1774 kare) → 36,5 dk = 1,24 sn/kare (tam çözünürlükte 2,95 sn/kare idi). 18:00 için en geç 17:00'de başlat.
- Ses bindirme: `ffmpeg -i video.mp4 -i <2D bölüm>.mp4 -map 0:v:0 -map 1:a:0 -c:v libx264 -crf 20 -c:a copy -shortest out.mp4`

## ★ GÜNCEL (29 Kas akşam): KUMARBAZ ve ELİF artık SADECE 3D
Kurulum tek komut (repo kökünden): `bash studio3d/kur.sh && source ~/studio3d/env.sh && cd ~/studio3d/claude-animated-shorts/studio`
(stüdyoyu klonlar, npm install, `studio3d/kumarbaz-3d` + `studio3d/elif-3d` kodunu ve `Root.tsx`'i yerine koyar, CHROME yolunu bulur.)

### Kumarbaz bölümü (KumarbazEp)
1. Kaan sesleri: bolumler.py'deki her sahne cümlesi → Speko → /tmp/kb/s00.wav, s01.wav …
2. `python3 studio3d/kumarbaz-3d/build_ep.py --bolum N --ses /tmp/kb --json /tmp/epN.json --wav /tmp/epN.wav` (repo kökünden; zamanlama/miks = render.py)
3. Kontrol kareleri: `node scripts/render-ep.mjs /tmp/epN.json /tmp/kN_ 100,400,800 ` (stüdyoda; yarım boy jpg) → bak.
4. Video: `node scripts/render-ep.mjs /tmp/epN.json /tmp/epN_v.mp4` (45-60 sn ≈ 25-40 dk)
5. Ses bindir: `ffmpeg -y -i /tmp/epN_v.mp4 -i /tmp/epN.wav -map 0:v -map 1:a -c:v libx264 -crf 21 -maxrate 6M -bufsize 12M -pix_fmt yuv420p -af loudnorm=I=-14:TP=-1.0:LRA=11 -c:a aac -b:a 192k -shortest -movflags +faststart videos/YYYY-MM-DD-kumarbaz-bN-3d.mp4`
Sahne tipleri hepsi 3D'de var: kapi (kagit/isik/acil), masa (bahis, fis → para/altın/senet atılır), felek (soz, gulumse), yen (ipucu 1-6, acik),
kartlar (her sayıda kart, kazanan), odul (para/altin/isim/gul/taht, yazi, karanlik), ayna (yasli/genc), anne (son → mum söner),
golge (kalabalik), ceket (beyaz ceket Kenan'a geçer; sonra Kenan Felek'in koltuğunda), oylama (ek).

### Elif bölümü (ElifEp, 30 sn, anlatım yok, müzik elif/assets/muzik.m4a)
Bölümü JSON olarak yaz (örnek: `studio3d/elif-3d/ornek_bolum.json`):
- `label` "BÖLÜM N · AD", `hook` [satır1, satır2], `dur` 30, `vote` {q,a,b,win} (önceki oylama kartı), `question` {q,a,b} (yeni A/B; "|" satır böler)
- `scenes`: [{a,b (sn), set, cam, elif, expr, clock, sub, state, card}]
  - set: dis (rasathane dışı) · kubbe (içi: teleskop, monitör, yer kapağı) · bodrum (1580 haritaları, defter, merdiven) · tunel (çentikler + "E.") · kapi (şifreli kapı, "Hatırla.")
  - cam: genis · yakin · elif (Elif'e) · detay (dis: paspas; kubbe: monitör; bodrum: defter; tunel: çentik; kapi: tuş takımı) · ust (dis: pencere; kubbe: yer kapağı; bodrum: merdiven; tunel: tünel sonu; kapi: "Hatırla.") · goz (kubbe: teleskop merceği)
  - elif: on (önden) · arka (sırttan) · yok ; expr: neutral, nervous, shock, stern, smile, relief, pained … ; state.elif_x / state.elif_z ([a,b] → yürür)
  - state (iki sayılı dizi [a,b] sahne boyunca animasyon): dis {isik}, kubbe {kubbe_acik, teleskop 0 gök/1 Elif'e döner, goz, ekran "SATIR|SATIR", kapak, isik},
    bodrum {defter "satır|satır" ya da false, harita (1 → arkasında tünel), tunel_acik, isik}, tunel {centik}, kapi {kod "1580", yaz (tuşlanır), ok, acik}
  - sub: [["metin ", 0], ["sarı vurgu", 1]] ("|" yeni satır) ; card: "oy" (önceki oylama sonucu, KAZANDI) / "soru" (yeni A/B)
- Render: `node scripts/render-ep.mjs /tmp/elifN.json /tmp/elifN_v.mp4` (≈ 12-18 dk), sonra
  `ffmpeg -y -i /tmp/elifN_v.mp4 -i <repo>/elif/assets/muzik.m4a -map 0:v -map 1:a -af "afade=t=out:st=29:d=1,loudnorm=I=-14:TP=-1.5" -c:v libx264 -crf 21 -pix_fmt yuv420p -c:a aac -b:a 160k -t 30 -movflags +faststart videos/YYYY-MM-DD-elif-bN.mp4`
- Yeni mekân/eşya gerekirse studio3d/elif-3d/src/world.ts'e ekle (kodla, aynı stil), repoya geri kopyala ve commit et.

### Merak videosu (öğlen, MerakEp) — 3D
> ★ 3 Ara 2026 (Okito kararları): Merak Kâtibi'nde Lâl Kâtip şarkısı ASLA yok → senaryoda `sarki` YOK, `muzik` = kodla üretilmiş fon
> (`python3 studio3d/merak-3d/tools/fon_memleket.py /tmp/mk_fon.wav <tohum=AAGG> <bpm>`; `sarki` verilirse build_merak.py durur). Ekrandaki "♪ Müzik" satırı kaldırıldı.
> İlişki (B) fonu: `python3 studio3d/merak-3d/tools/fon_duygusal.py /tmp/mk_fon.wav <tohum=AAGG> 74` (piyano+pad, duygusal).
> 20-30 sn: `build_merak.py ... --hedef 29`. Loop: başta/sonda kararma yok (frame 0'da hook yazısı), son sahne = ilk sahnenin aynısı
> (aynı kamera/nesneler) ve son cümle hook'a bağlanır. Uzun sayaç yazıları (>8 harf) otomatik küçülür.
1. Senaryo JSON yaz (örnek: `studio3d/merak-3d/ornek_senaryo.json`): etiket, sarki (songs/ dosya adı, uzantısız), kaynak, ortam, hook [2 satır], final {soru}, sahneler [{cumle, ortam, kamera, nesneler, sayac?, kutu?}]. Son sahne = final soru cümlesi.
   - ortam: studyo · gece · col · buz · orman · deniz
   - kamera: {tip: orbit|push|dolly|ust|yakin, hedef [x,y,z], r (≈ sahne genişliği, m), h (yükseklik), aci [başlangıç, bitiş derece], fov?, blur?}
   - nesneler: {n, x, z, y?, s (ölçek), rot (derece), renk, yazi (üstünde etiket), belir (0-1: sahnenin o anında belirir), yuru [x,z] (sahne boyunca oraya yürür)}
     n = piramit · kule · sutun · dag · kure (lat, lon → iğne) · gezegen · ay · gunes · saat · kum_saati · kitap · sandik · ev · cubuk (h = yükseklik, karşılaştırma) · pano (yazi) · soru · insan (v = 0..7 kıyafet)
       · "kenney:nature-kit/<ad>" / "kenney:fantasy-town-kit/<ad>" (studio3d/kenney/ altındaki .glb adları: ağaç, kaya, kaktüs, kamp ateşi, kano, çit, çeşme, kale duvarı…)
       · "img:<dosya>.png" — konuya özel şey (hayvan, alet, kişi silueti…) PIL ile şeffaf PNG çiz (kalın koyu kontur, düz renk), h = yüksekliği (m); --img-dir'e koy.
   - sayac {deger: "6000", birim: "YIL"} → büyük sayaç; kutu "kısa bilgi" → bilgi kutusu.
2. Sesler: her sahnenin cumle'si → Speko (Kaan) → /tmp/mk/s00.wav, s01.wav …
3. `python3 studio3d/merak-3d/build_merak.py --senaryo /tmp/merak.json --ses /tmp/mk --json /tmp/merak_ep.json --wav /tmp/merak.wav --img-dir /tmp/mk_img`
4. Stüdyoda kontrol kareleri: `node scripts/render-ep.mjs /tmp/merak_ep.json /tmp/m_ <kareler>` → bak (nesne kadrajda mı, etiket başlığa biniyor mu, boş sahne var mı); düzelt.
5. Video: `node scripts/render-ep.mjs /tmp/merak_ep.json /tmp/merak_v.mp4` (≈ 1,2 sn/kare → 50 sn video ≈ 30 dk)
6. Ses bindir: `ffmpeg -y -i /tmp/merak_v.mp4 -i /tmp/merak.wav -map 0:v -map 1:a -c:v libx264 -crf 21 -maxrate 5M -bufsize 10M -pix_fmt yuv420p -af loudnorm=I=-14:TP=-1.0:LRA=11 -c:a aac -b:a 192k -shortest -movflags +faststart videos/YYYY-MM-DD-oglen-ad.mp4`

### ★ Elif "GAZ" sürümü (30 Kas, Oktay: "sesli ve daha gazlı yap, 30 sn şart değil") — B7'den itibaren bu yöntem
- Anlatım: Speko `audio.synthesize`, ses **Kaan – Deep, Warm Storyteller** (ElevenLabs voice `BoQveRHoFOxNaNj86bBs`, model `eleven_multilingual_v2`, speed 1.08,
  `constraints.allowedProviders.tts=["elevenlabs"]`). Her sahne = 1 kısa, vurucu cümle → /tmp/eNv/s00.wav … (sonuç dosyasındaki blob .wav'ı kopyala).
- Plan JSON (örnek: `studio3d/elif-3d/bolumler/b7_plan.json`): sahnelerde a/b YOK (anlatıma göre otomatik), ek alanlar:
  `fx`: "flash" (beyaz patlama) · "shake" (kamera sarsıntısı) · "glitch" (RGB şerit + titreme) · "red" (nabız atan kırmızı vinyet) — boşlukla birleştirilebilir;
  `sfx`: ["hit" (bas darbesi), "knock2" (+ "knock_at":[sn,sn]), "glitch" (vızıltı), "heart" (kalp atışı), "riser" (soru öncesi yükselen)]; her kesmede otomatik whoosh.
- `python3 studio3d/elif-3d/tools/build_gaz.py plan.json /tmp/eNv /tmp/elifN.json /tmp/elifN.wav elif/assets/muzik.m4a` → zamanlı JSON (gaz:true → yavaş zoom, zıplayan büyük altyazı) + miks (müzik döngülü, anlatımda kısılır).
- 5 sn'den uzun sahneleri ikiye böl (farklı kamera) — tempo için. Süre ≈ 45-60 sn.
- Render aynı (`render-ep.mjs`, ~0,65 sn/kare → 57 sn ≈ 19 dk). Ses: `ffmpeg -y -i v.mp4 -i elifN.wav -map 0:v -map 1:a -af loudnorm=I=-14:TP=-1.5 -c:v libx264 -crf 21 -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart videos/…`
- Altyazı (gaz:true): lacivert bant YOK; y≈1330, kalın siyah kontürlü yazı + yazı kadar yarı saydam kutu (Oktay: "bant görüntüyü kesiyor").
- Düzeltildi: canvas yazı fontu ("bold 92px" sırası) — monitör/paspas yazıları artık büyük; kubbe ve dış "detay" kameraları biraz geri çekildi.
