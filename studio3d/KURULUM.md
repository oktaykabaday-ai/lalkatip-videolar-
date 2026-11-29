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
