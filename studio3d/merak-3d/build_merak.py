# -*- coding: utf-8 -*-
"""MERAK 3D (öğlen videosu) hazırlığı: senaryo JSON + Kaan ses dosyaları -> zamanlanmış 3D sahne JSON'u + ses miksi.
Kullanım (repo kökünden):
  python3 studio3d/merak-3d/build_merak.py --senaryo /tmp/merak.json --ses /tmp/mk --json /tmp/merak_ep.json --wav /tmp/merak.wav [--img-dir /tmp/mk_img]
Senaryo biçimi: studio3d/merak-3d/ornek_senaryo.json ve studio3d/KURULUM.md "Merak videosu".
 - sahneler[i].cumle -> /tmp/mk/s{i:02d}.wav (Speko Kaan). Son sahne = final soru cümlesi ("Sence …? Yorumlara yaz. Beğenmeyi ve abone olmayı unutma.")
 - "img:dosya.png" nesneleri --img-dir'den stüdyonun public/merak/ klasörüne kopyalanır.
Sonra stüdyoda: node scripts/render-ep.mjs /tmp/merak_ep.json /tmp/merak_v.mp4 ve ffmpeg ile ses bindir (KURULUM.md).
"""
import argparse, json, os, shutil, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "kumarbaz"))
from render import load_wav, best_start, chunks, SR

FPS = 30
STUDIO = os.path.expanduser("~/studio3d/claude-animated-shorts/studio")
SARKI = {"laf-i-guzaf": "Laf-ı Güzaf", "harami": "Harami", "kaybedenin-sesini": "Kaybedenin Sesini", "kapi-hala-aralik": "Kapı Hâlâ Aralık",
         "yargila": "Yargıla", "mesafe": "Mesafe", "bir-insan": "Bir İnsan", "bir-harf": "Bir Harf", "kor-kalbim": "Kör Kalbim", "mecburdum": "Mecburdum"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--senaryo", required=True)
    ap.add_argument("--ses", required=True)
    ap.add_argument("--json", required=True)
    ap.add_argument("--wav", required=True)
    ap.add_argument("--img-dir", default=None)
    ap.add_argument("--hedef", type=float, default=58.0)
    ap.add_argument("--songs", default=os.path.join(ROOT, "songs"))
    a = ap.parse_args()
    sc = json.load(open(a.senaryo, encoding="utf-8"))
    S = sc["sahneler"]
    PAD, LEAD = 0.3, 0.25
    paths = [os.path.join(a.ses, f"s{i:02d}.wav") for i in range(len(S))]
    raw = sum(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout or 0) for p in paths if os.path.exists(p))
    tempo = 1.0
    budget = a.hedef - LEAD - PAD * len(S) - 3.0
    if raw > budget: tempo = min(1.12, raw / budget)
    voices = [load_wav(p, tempo) if os.path.exists(p) else np.zeros(int(SR * max(1.6, len(s["cumle"]) * 0.065)), np.float32) for p, s in zip(paths, S)]
    durs = [len(v) / SR + PAD for v in voices]
    durs[-1] = max(durs[-1] + 1.2, 3.8)  # final card stays a little longer
    total = LEAD + sum(durs)
    starts, t0 = [], LEAD
    for d in durs: starts.append(t0); t0 += d
    out = []
    for i, (s, s0, d, v) in enumerate(zip(S, starts, durs, voices)):
        vd = len(v) / SR
        cs = chunks(s["cumle"]); tot = sum(len(c) for c in cs); acc = 0; caps = []
        for c in cs:
            caps.append({"a": round((s0 + vd * acc / tot) * FPS), "b": round((s0 + vd * (acc + len(c)) / tot) * FPS), "text": c}); acc += len(c)
        sh = {k: v2 for k, v2 in s.items()}
        sh.update({"a": 0 if i == 0 else round(s0 * FPS), "b": round(total * FPS) if i == len(S) - 1 else round((s0 + d) * FPS), "caps": caps})
        out.append(sh)
    hook_end = round(min(LEAD + len(voices[0]) / SR, 2.6) * FPS)
    ep = {"series": "merak", "etiket": sc.get("etiket", "BUNU BİLİYOR MUYDUN?"), "sarki": SARKI.get(sc["sarki"], sc["sarki"]) if sc.get("sarki") else "", "kaynak": sc.get("kaynak", ""),
          "hook": sc["hook"], "hookEnd": hook_end, "total": round(total * FPS), "ortam": sc.get("ortam", "studyo"), "final": sc["final"], "sahneler": out}
    json.dump(ep, open(a.json, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("sahne", len(out), "toplam", round(total, 2), "sn, tempo", round(tempo, 3))
    # sprites
    imgs = {o["n"][4:] for s in S for o in s.get("nesneler", []) if o["n"].startswith("img:")}
    if imgs:
        os.makedirs(os.path.join(STUDIO, "public", "merak"), exist_ok=True)
        for f in imgs: shutil.copy(os.path.join(a.img_dir, f), os.path.join(STUDIO, "public", "merak", f))
    # mix (voice + Lâl Kâtip song, ducked)
    N = int(total * SR) + SR
    vo = np.zeros(N, np.float32)
    for v, s0 in zip(voices, starts): s = int(s0 * SR); vo[s:s + len(v)] += v
    # sarki = Lâl Kâtip şarkısı (songs/); yoksa "muzik" = kodla üretilmiş fon sesi (wav yolu), ekranda müzik satırı çıkmaz
    song = load_wav(os.path.join(a.songs, sc["sarki"] + ".mp3")) if sc.get("sarki") else load_wav(sc["muzik"])
    st = best_start(song, total); mu = song[st:st + N]
    if len(mu) < N: mu = np.concatenate([mu, np.zeros(N - len(mu), np.float32)])
    env = np.convolve(np.abs(vo), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same")
    duck = np.where(env > 0.006, 0.13, 0.4).astype(np.float32)
    duck[int((total - 3) * SR):] = 0.6
    duck = np.convolve(duck, np.ones(int(0.3 * SR)) / int(0.3 * SR), mode="same")
    mix = vo + mu * duck
    fade = int(1.2 * SR); mix[int(total * SR) - fade:int(total * SR)] *= np.linspace(1, 0, fade)
    mix = mix[: int(total * SR)]; mix = (mix / max(1e-6, np.abs(mix).max()) * 0.92).astype(np.float32)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", a.wav], input=mix.tobytes(), check=True)
    print("ses", a.wav)


if __name__ == "__main__":
    main()
