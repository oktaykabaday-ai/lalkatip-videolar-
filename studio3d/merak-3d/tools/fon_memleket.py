import numpy as np, subprocess, sys
# Kullanım: python3 fon_memleket.py [çıktı.wav] [tohum] [bpm]  — her gün farklı tohum = farklı ezgi
OUT=sys.argv[1] if len(sys.argv)>1 else "/tmp/mk_fon.wav"; SEED=int(sys.argv[2]) if len(sys.argv)>2 else 7
SR=44100; T=60; N=SR*T
rng=np.random.default_rng(SEED)
out=np.zeros(N,np.float32)
def pluck(f,dur,amp):
    n=int(SR*dur); p=int(SR/f); buf=rng.uniform(-1,1,p).astype(np.float32); y=np.zeros(n,np.float32)
    for i in range(n):
        y[i]=buf[i%p]; buf[i%p]=0.5*(buf[i%p]+buf[(i+1)%p])*0.996
    return y*amp
bpm=int(sys.argv[3]) if len(sys.argv)>3 else 104; beat=60/bpm
# D major-ish folk scale (uşşak flavor kept simple) — warm & cheerful
sc=[293.66,329.63,369.99,392.0,440.0,493.88,587.33]
mel=[4,3,2,1,2,3,4,4, 5,4,3,2,3,2,1,0, 2,3,4,5,6,5,4,3, 2,1,2,3,1,0,0,-1]
if SEED!=7:  # tohumdan yeni ezgi: basamaklı yürüyüş, her 8 notada kök
    m=[]; x=2
    for i in range(32):
        x=int(np.clip(x+rng.choice([-2,-1,-1,1,1,2]),0,6)); m.append(0 if i%16==15 else (-1 if i%8==7 else x))
    mel=m
cache={}
def note(i):
    if i not in cache: cache[i]=pluck(sc[i],beat*1.6,0.35)
    return cache[i]
t=0.0; k=0
while t<T-2:
    m=mel[k%len(mel)]
    if m>=0:
        y=note(m); s=int(t*SR); e=min(N,s+len(y)); out[s:e]+=y[:e-s]
    # octave-lower echo every other beat
    if k%2==0:
        y=note(0)*0.5; s=int(t*SR); e=min(N,s+len(y)); out[s:e]+=y[:e-s]*0.6
    t+=beat/2 if k%4 in (1,2) else beat; k+=1
# drone D + A
tt=np.arange(N)/SR
out+=0.05*np.sin(2*np.pi*146.83*tt)+0.03*np.sin(2*np.pi*220*tt)
# soft def (frame drum) on beats
kick=np.exp(-np.arange(int(0.25*SR))/SR*18)*np.sin(2*np.pi*70*np.arange(int(0.25*SR))/SR)
tap=np.exp(-np.arange(int(0.08*SR))/SR*60)*rng.uniform(-1,1,int(0.08*SR))
b=0; t=0
while t<T-1:
    s=int(t*SR)
    if b%4 in (0,2): out[s:s+len(kick)]+=0.35*kick[:N-s] if s+len(kick)>N else 0.35*kick
    else: out[s:s+len(tap)]+=0.12*tap[:max(0,min(len(tap),N-s))]
    t+=beat; b+=1
out/=np.abs(out).max()*1.1
f=np.linspace(0,1,SR*2); out[:SR*2]*=f
subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","1","-i","-",OUT],input=out.astype(np.float32).tobytes(),check=True)
print("ok")
