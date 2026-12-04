import numpy as np, subprocess, sys
# Kodla üretilmiş duygusal fon (ilişki videoları): yumuşak piyano arpejleri + pad. Kullanım: fon_duygusal.py çıktı.wav [tohum] [bpm]
OUT=sys.argv[1] if len(sys.argv)>1 else "/tmp/mk_fon.wav"; SEED=int(sys.argv[2]) if len(sys.argv)>2 else 1; bpm=int(sys.argv[3]) if len(sys.argv)>3 else 76
SR=44100; T=45; N=SR*T; rng=np.random.default_rng(SEED); out=np.zeros((N,),np.float32)
def hz(m): return 440*2**((m-69)/12)
def piano(f,dur,amp):
    n=int(SR*dur); t=np.arange(n)/SR
    y=sum(a*np.sin(2*np.pi*f*h*t)*np.exp(-t*(2.2+h*0.9)) for h,a in ((1,1),(2,.45),(3,.18),(4,.08)))
    att=np.minimum(1,t/0.008); return (y*att*amp).astype(np.float32)
def pad(fs,dur,amp):
    n=int(SR*dur); t=np.arange(n)/SR; env=np.minimum(1,t/1.2)*np.minimum(1,(dur-t)/1.2)
    y=sum(np.sin(2*np.pi*f*t)+0.5*np.sin(2*np.pi*f*1.003*t) for f in fs); return (y*env*amp/len(fs)).astype(np.float32)
# Am - F - C - G (lav tonda, duygusal)
prog=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]]
if SEED%2==0: prog=[[57,60,64],[50,53,57],[52,55,59],[53,57,60]]
beat=60/bpm; bar=beat*4; t=0; k=0
while t<T-bar:
    ch=prog[k%4]; s=int(t*SR); p=pad([hz(m-12) for m in ch],bar+0.6,0.10); e=min(N,s+len(p)); out[s:e]+=p[:e-s]
    pat=[0,1,2,1,2+0,1,2,1]; 
    for j,ix in enumerate(pat):
        m=ch[ix]+12+(12 if (j==4 and rng.random()<0.5) else 0); s=int((t+j*beat/2)*SR); y=piano(hz(m),2.2,0.16 if j%4==0 else 0.11); e=min(N,s+len(y)); out[s:e]+=y[:e-s]
    b=piano(hz(ch[0]-12),3.0,0.22); s=int(t*SR); e=min(N,s+len(b)); out[s:e]+=b[:e-s]
    t+=bar; k+=1
# basit yankı
dl=int(0.28*SR); o2=out.copy(); o2[dl:]+=0.3*out[:-dl]; out=o2/np.max(np.abs(o2))*0.6
st=np.stack([out,np.roll(out,int(0.012*SR))],1)
pcm=(st*32767).astype(np.int16).tobytes()
subprocess.run(["ffmpeg","-y","-v","error","-f","s16le","-ar",str(SR),"-ac","2","-i","-",OUT],input=pcm,check=True); print(OUT)
