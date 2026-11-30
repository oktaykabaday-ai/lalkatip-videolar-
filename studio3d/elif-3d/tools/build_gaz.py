# -*- coding: utf-8 -*-
"""ELİF 'gaz' bölümü: anlatımlı (Kaan) sahne listesi -> zamanlanmış ElifEp JSON + ses miksi (anlatım + müzik + SFX).
Kullanım: python3 build_gaz.py <plan.json> <ses_klasoru s00.wav..> <out_ep.json> <out.wav> [muzik.m4a]
plan.json: ElifEp alanları (label, hook, vote, question) + "scenes": [{...sahne..., "sfx": ["whoosh","hit","knock2","glitch","heart","riser"]}]
Sahne süresi = anlatım süresi (atempo) + PAD. Sahne a/b otomatik.
"""
import json, sys, subprocess, numpy as np
SR = 44100; PAD = 0.28; TEMPO = 1.08; LEAD = 0.12
plan, sesdir, out_json, out_wav = sys.argv[1:5]
muz = sys.argv[5] if len(sys.argv) > 5 else None
P = json.load(open(plan))
def load(p, tempo=1.0):
    af = f"atempo={tempo}" if tempo != 1.0 else "anull"
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-af", af, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).copy()
sc = P["scenes"]; voices = [load(f"{sesdir}/s{i:02d}.wav", TEMPO) for i in range(len(sc))]
t = 0.0
for i, (s, v) in enumerate(zip(sc, voices)):
    d = LEAD + len(v) / SR + PAD
    if s.get("card") == "soru": d += 1.6
    s["a"], s["b"] = round(t, 3), round(t + d, 3); s["_v0"] = t + LEAD; t += d
total = round(t, 3); P["dur"] = total; P["gaz"] = True
N = int(total * SR) + SR
vo = np.zeros(N, np.float32)
for s, v in zip(sc, voices):
    a = int(s["_v0"] * SR); vo[a:a + len(v)] += v
rng = np.random.default_rng(7)
def env(n, att, rel):
    e = np.ones(n, np.float32); a = int(att * SR); r = int(rel * SR)
    if a: e[:a] = np.linspace(0, 1, a)
    if r: e[-r:] *= np.linspace(1, 0, r) ** 2
    return e
def whoosh():
    n = int(0.45 * SR); x = rng.standard_normal(n).astype(np.float32)
    k = np.linspace(0.02, 0.0015, n); y = np.zeros(n, np.float32); acc = 0
    for i in range(n): acc += (x[i] - acc) * k[i] * 4; y[i] = acc
    return y / (np.abs(y).max() + 1e-6) * 0.35 * env(n, 0.25, 0.2)
def hit():
    n = int(1.4 * SR); tt = np.arange(n) / SR
    f = 55 + 70 * np.exp(-tt * 9); ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-tt * 2.6) + 0.25 * rng.standard_normal(n) * np.exp(-tt * 22)
    return (y * 0.85).astype(np.float32)
def knock():
    n = int(0.18 * SR); tt = np.arange(n) / SR
    y = (np.sin(2 * np.pi * 180 * tt) + 0.6 * np.sin(2 * np.pi * 410 * tt)) * np.exp(-tt * 38) + 0.4 * rng.standard_normal(n) * np.exp(-tt * 90)
    return (y * 0.7).astype(np.float32)
def glitch(d):
    n = int(d * SR); tt = np.arange(n) / SR
    y = np.sign(np.sin(2 * np.pi * 60 * tt)) * 0.18 + rng.standard_normal(n) * 0.10
    gate = (np.floor(tt * 14) % 3 != 1) * (rng.random(int(d * 14) + 2)[np.floor(tt * 14).astype(int)] > 0.3)
    return (y * gate * env(n, 0.01, 0.1)).astype(np.float32)
def heart(d):
    n = int(d * SR); y = np.zeros(n, np.float32)
    for b in np.arange(0, d, 0.78):
        for off, amp in ((0, 1.0), (0.2, 0.7)):
            m = int(0.25 * SR); tt = np.arange(m) / SR; s0 = int((b + off) * SR)
            k = np.sin(2 * np.pi * 50 * tt) * np.exp(-tt * 18) * amp * 0.75
            y[s0:s0 + m] += k[: max(0, min(m, n - s0))]
    return y
def riser(d):
    n = int(d * SR); tt = np.arange(n) / SR
    f = 200 + 1400 * (tt / d) ** 2; y = 0.12 * np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.10 * rng.standard_normal(n) * (tt / d)
    return (y * (tt / d) ** 1.5).astype(np.float32)
fx = np.zeros(N, np.float32)
def put(y, at):
    a = max(0, int(at * SR)); b = min(N, a + len(y)); fx[a:b] += y[: b - a]
for i, s in enumerate(sc):
    names = s.pop("sfx", []); a, b = s["a"], s["b"]
    if i > 0: put(whoosh(), a - 0.2)
    for nm in names:
        if nm == "hit": put(hit(), a)
        elif nm == "knock2":
            for k in s.get("knock_at", [0.9, 1.55, 2.0]): put(knock(), a + k)
        elif nm == "glitch": put(glitch(b - a), a)
        elif nm == "heart": put(heart(b - a), a)
        elif nm == "riser": put(riser(0.9), b - 0.9)
    s.pop("_v0", None); s.pop("knock_at", None)
mu = np.zeros(N, np.float32)
if muz:
    m = load(muz)
    reps = int(np.ceil(N / len(m))) + 1; mm = np.tile(m, reps)[:N]; mu = mm
e = np.convolve(np.abs(vo), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same")
duck = np.where(e > 0.01, 0.22, 0.5).astype(np.float32)
duck = np.convolve(duck, np.ones(int(0.3 * SR)) / int(0.3 * SR), mode="same")
mix = vo * 1.0 + mu * duck + fx * 0.9
n2 = int(total * SR); fd = int(1.0 * SR); mix = mix[:n2]; mix[-fd:] *= np.linspace(1, 0, fd)
mix = (mix / max(1e-6, np.abs(mix).max()) * 0.92).astype(np.float32)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", out_wav], input=mix.tobytes(), check=True)
json.dump(P, open(out_json, "w"), ensure_ascii=False)
print("toplam", total, "sn;", [(s["a"], s.get("set"), s.get("cam")) for s in sc])
