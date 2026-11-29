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

## Kenney 3D modelleri (CC0) — REPODA HAZIR
kenney.nl engelli olduğu için Oktay iki paketi indirip yükledi (29 Kas). Modeller repoda: studio3d/kenney/
(fantasy-town-kit: 167 glb + Textures/colormap.png; nature-kit: 329 glb). Stüdyoya kopyala:
```bash
K=<repo>/studio3d/kenney; D=~/studio3d/claude-animated-shorts/studio/public/bridge/kenney
mkdir -p $D/Textures && cp $K/fantasy-town-kit/*.glb $D/ && cp $K/fantasy-town-kit/Textures/colormap.png $D/Textures/
for f in $K/nature-kit/*.glb; do b=$(basename $f); [ -e $D/$b ] || cp $f $D/; done
node scripts/get-models.mjs   # "all 26 models already in ..." demeli
```
Lisans: CC0 (License.txt klasörlerde), ticari kullanım serbest.

## Notlar
- Bir kare birkaç saniye; 60 sn video saatler sürebilir. 12:00/18:00 görevlerine koymadan önce süreyi ölç.
- Kumarbaz 3D denemesi için: kumarbaz/bolumler.py sahneleri (kapı, masa, felek, kartlar, ödül...) 3D'ye çevrilecek;
  ilk test: Bölüm 1'den 3-4 sahne, ses kumarbaz/ ile aynı (Speko Kaan).

## Kumarbaz 3D (29 Kas deneme)
- Kod: studio3d/kumarbaz/kworld.ts + Kumarbaz.tsx → stüdyoda src/videos/kumarbaz/ altına kopyala; src/Root.tsx'e ekle:
  `import { KumarbazShort, KUMARBAZ_FRAMES } from "./videos/kumarbaz/Kumarbaz";` ve
  `<Composition id="Kumarbaz3D" component={KumarbazShort} durationInFrames={KUMARBAZ_FRAMES} fps={30} width={1080} height={1920} />`
- Bridge modüllerini (ink, lensblur, grade, shade, cast/Actor, toon/Pen) yeniden kullanır; dünya ve kamera kworld.ts'de.
- Render: `npx remotion render src/index.ts Kumarbaz3D out/kb/video.mp4 --codec h264 --crf 18 --browser-executable $CHROME --gl angle --concurrency 2`
  2 çekirdekte 12 sn (360 kare) ≈ 33 dk. Sonra müzik: ffmpeg -map 0:v:0 -map 1:a:0 (Remotion sessiz ses izi yazar).
- Arka plan işlemleri sohbet bitince durur: render'ı ön planda bekle (sleep döngüsü) ya da kısa parçalar halinde al.
