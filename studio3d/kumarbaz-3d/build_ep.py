# -*- coding: utf-8 -*-
"""KUMARBAZ 3D bölüm hazırlığı: bolumler.py + Kaan ses dosyalarından zamanlama, altyazı, ses miksi ve 3D sahne JSON'u.
Zamanlama ve miks kumarbaz/render.py ile birebir aynı (HOOK 2.2 sn, PAD, tempo, ducking, şarkı).
Kullanım (repo kökünden):
  python3 studio3d/kumarbaz-3d/build_ep.py --bolum 2 --ses /tmp/kb --json /tmp/ep2.json --wav /tmp/ep2.wav
  # sonra stüdyoda: node scripts/render-ep.mjs /tmp/ep2.json /tmp/ep2_video.mp4
  # ve: ffmpeg -i /tmp/ep2_video.mp4 -i /tmp/ep2.wav -map 0:v -map 1:a -c:v libx264 -crf 21 -maxrate 6M -bufsize 12M -pix_fmt yuv420p \
  #       -af loudnorm=I=-14:TP=-1.0:LRA=11 -c:a aac -b:a 192k -shortest -movflags +faststart videos/YYYY-MM-DD-kumarbaz-bN-3d.mp4
--sessiz: ses yoksa cümle uzunluğuna göre zamanlar (sadece görüntü testi için).
"""
import argparse, json, os, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "kumarbaz"))
from bolumler import BOLUMLER
from render import load_wav, best_start, chunks, SR

FPS = 30


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bolum", type=int, required=True)
    ap.add_argument("--ses", default=None)
    ap.add_argument("--json", required=True)
    ap.add_argument("--wav", default=None)
    ap.add_argument("--sessiz", action="store_true")
    ap.add_argument("--hedef", type=float, default=60.0)
    ap.add_argument("--songs", default=os.path.join(ROOT, "songs"))
    a = ap.parse_args()
    b = next(x for x in BOLUMLER if x["no"] == a.bolum)
    sc = b["sahneler"]
    HOOK = 2.2; PAD = 0.22; tempo = 1.0
    have = a.ses and not a.sessiz
    if have:
        raw = 0.0
        for i in range(len(sc)):
            pth = os.path.join(a.ses, f"s{i:02d}.wav")
            if os.path.exists(pth):
                raw += float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", pth], capture_output=True, text=True).stdout)
        budget = a.hedef - HOOK - PAD * len(sc) - 1.0
        if raw > budget: tempo = min(1.12, raw / budget)
        else: PAD = min(1.4, max(0.22, (a.hedef - 1.0 - HOOK - raw) / len(sc)))
    voices, durs = [], []
    for i, (_, _, cumle) in enumerate(sc):
        pth = os.path.join(a.ses or "", f"s{i:02d}.wav")
        v = load_wav(pth, tempo) if have and os.path.exists(pth) else np.zeros(int(SR * max(1.6, len(cumle) * 0.065)), np.float32)
        voices.append(v); durs.append(len(v) / SR + PAD)
    durs[-1] = max(durs[-1], 3.6)
    total = HOOK + sum(durs)
    starts, t0 = [], HOOK
    for d in durs: starts.append(t0); t0 += d

    # 3D sahne listesi (kare cinsinden); ilk sahne hook'u da kapsar
    shots = []
    for i, ((tip, p, cumle), s0, d, v) in enumerate(zip(sc, starts, durs, voices)):
        fa = 0 if i == 0 else round(s0 * FPS)
        fb = round(total * FPS) if i == len(sc) - 1 else round((s0 + d) * FPS)
        vd = len(v) / SR
        cs = chunks(cumle); tot = sum(len(c) for c in cs); acc = 0; caps = []
        for c in cs:
            caps.append({"a": round((s0 + vd * acc / tot) * FPS), "b": round((s0 + vd * (acc + len(c)) / tot) * FPS), "text": c}); acc += len(c)
        shots.append({"tip": tip, "p": p, "a": fa, "b": fb, "v0": round(s0 * FPS), "v1": round((s0 + vd) * FPS), "cumle": cumle, "caps": caps})
    ep = {"no": b["no"], "ad": b["ad"], "hook": list(b["hook"]), "sarki": b["sarki"], "hookEnd": round(HOOK * FPS), "total": round(total * FPS), "shots": shots}
    with open(a.json, "w", encoding="utf-8") as fh: json.dump(ep, fh, ensure_ascii=False, indent=1)
    print("sahne", len(shots), "toplam", round(total, 2), "sn", "tempo", round(tempo, 3), "pad", round(PAD, 2))

    if a.wav:  # ses miksi (render.py ile aynı)
        N = int(total * SR) + SR
        vo = np.zeros(N, np.float32)
        for v, s0 in zip(voices, starts):
            s = int(s0 * SR); vo[s:s + len(v)] += v
        song = load_wav(os.path.join(a.songs, b["sarki"] + ".mp3"))
        st = best_start(song, total)
        mu = song[st:st + N]
        if len(mu) < N: mu = np.concatenate([mu, np.zeros(N - len(mu), np.float32)])
        env = np.abs(vo); k = int(0.25 * SR)
        env = np.convolve(env, np.ones(k) / k, mode="same")
        duck = np.where(env > 0.01, 0.16, 0.42).astype(np.float32)
        duck = np.convolve(duck, np.ones(int(0.3 * SR)) / int(0.3 * SR), mode="same")
        duck[: int(HOOK * SR)] = 0.6
        mix = vo * 1.0 + mu * duck
        fade = int(1.2 * SR); mix[int(total * SR) - fade:int(total * SR)] *= np.linspace(1, 0, fade)
        mix = mix[: int(total * SR)]
        mix = (mix / max(1e-6, np.abs(mix).max()) * 0.92).astype(np.float32)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", a.wav], input=mix.tobytes(), check=True)
        print("ses", a.wav)


if __name__ == "__main__":
    main()
