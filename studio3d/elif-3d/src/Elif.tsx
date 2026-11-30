// ELİF – "Sen seç" 3D episode (1080x1920, 30 fps, usually 30 s). Props JSON (inputProps.ep) = ElifEp (world.ts).
// Overlay = the 2D series look (elif/lib.py): navy header bar with LÂL KÂTİP + red label + clock, navy subtitle band
// (y 1240-1720) with white/yellow words, hook headline, vote result card ("Siz X dediniz"), A/B question card.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";
import { InkPass, noInkFallback } from "../bridge/ink";
import { LensBlur } from "../bridge/lensblur";
import { ElifWorld, ElifEp } from "./world";

const SAMPLE: ElifEp = {
  series: "elif", label: "BÖLÜM 7 · TEST", dur: 30, hook: ["İKİ ELİF", "AYNI GECEDE…"],
  vote: { q: "ŞİMDİ NE YAPSIN?", a: "DİĞER ELİF'İ|UYAR", b: "SAKLAN|VE İZLE", win: "B" },
  question: { q: "SEN OLSAN?", a: "KAPIYI|AÇ", b: "TELESKOBA|BAK" },
  scenes: [
    { a: 0, b: 3, set: "dis", cam: "genis", elif: "yok", clock: "02:40", state: { isik: 1 } },
    { a: 3, b: 5.5, set: "kubbe", cam: "elif", elif: "on", expr: "nervous", clock: "02:41", sub: [["Elif ", 0], ["saklandı…", 1]] },
    { a: 5.5, b: 8, set: "kubbe", card: "oy", clock: "02:41", sub: [["Siz ", 0], ["SAKLAN", 1], [" dediniz.", 0]] },
    { a: 8, b: 11.5, set: "dis", cam: "ust", elif: "yok", clock: "02:42", state: { isik: [1, 0] }, sub: [["Pencerede ışık ", 0], ["söndü.", 1]] },
    { a: 11.5, b: 15, set: "kubbe", cam: "detay", elif: "yok", clock: "02:58", state: { ekran: "TELESKOP-KAM1|02.12.2026" }, sub: [["Ekranda bir ", 0], ["kayıt", 1], [" vardı.", 0]] },
    { a: 15, b: 18.5, set: "bodrum", cam: "yakin", elif: "yok", clock: "03:04", sub: [["Haritalarda hep ", 0], ["1580", 1]] },
    { a: 18.5, b: 21.5, set: "tunel", cam: "yakin", elif: "yok", clock: "03:10", state: { centik: [9, 10] }, sub: [["Çentikler… ", 0], ["bir tane arttı.", 1]] },
    { a: 21.5, b: 24.5, set: "kapi", cam: "detay", elif: "yok", clock: "03:12", state: { kod: "1580", yaz: true, ok: true }, sub: [["1-5-8-0", 1]] },
    { a: 24.5, b: 27, set: "kapi", cam: "genis", elif: "arka", clock: "03:13", state: { kod: "1580", ok: true, acik: [0, 1] }, sub: [["Kapı ", 0], ["açıldı…", 1]] },
    { a: 27, b: 30, set: "kubbe", card: "soru", clock: "03:13" },
  ],
};
export const elifProps = (): ElifEp => ((getInputProps() as { ep?: ElifEp }).ep?.series === "elif" ? (getInputProps() as { ep: ElifEp }).ep : SAMPLE);

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.7, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

const Inner: React.FC<{ ep: ElifEp }> = ({ ep }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new ElifWorld(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { widthNear: 4.2, widthFar: 3.0, distNear: 1.5, distFar: 12 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }), bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), vig: new VignetteEffect({ offset: 0.3, darkness: 0.55 }),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} /><primitive object={fx.tone} dispose={null} /><primitive object={fx.vig} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  const c = world.update(ep, f, cam, scene);
  { // gaz: camera shake on scenes with fx "shake" / "glitch"
    const sc = ep.scenes.find((x) => f >= x.a * 30 && f < x.b * 30);
    const fxs = sc?.fx ?? "";
    if (fxs.includes("shake") || fxs.includes("glitch")) {
      const lt = (f - (sc as any).a * 30) / 30, k = (fxs.includes("shake") ? 0.035 : 0.012) * Math.max(0.35, 1 - lt / 1.2);
      cam.position.x += k * Math.sin(f * 2.31) * Math.cos(f * 0.77); cam.position.y += k * Math.sin(f * 1.73 + 1.3);
      cam.rotation.z += k * 0.6 * Math.sin(f * 1.19);
    }
  }
  noInkFallback(world.root);
  cam.getWorldDirection(fwd); fpt.set(...(c.focus ?? c.look));
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd)); fx.lens.cInf = c.cInf;
  return (<><primitive object={world.root} dispose={null} />{post}</>);
};

const YEL = "rgb(245,190,60)", NAVY = "rgb(14,20,40)", RED = "rgb(220,50,60)", BLUE = "rgb(52,98,200)";
const font = "Inter, 'DejaVu Sans', sans-serif";
const shadow = "3px 4px 0 rgba(0,0,0,0.86), -2px 0 0 rgba(0,0,0,0.86), 2px 0 0 rgba(0,0,0,0.86), 0 -2px 0 rgba(0,0,0,0.86), 0 2px 0 rgba(0,0,0,0.86)";
const Lines: React.FC<{ txt: string; size: number }> = ({ txt, size }) => <>{txt.split("|").map((l, i) => <div key={i} style={{ fontSize: size, lineHeight: 1.1 }}>{l}</div>)}</>;
const QCard: React.FC<{ q: string; a: string; b: string; win?: "A" | "B" }> = ({ q, a, b, win }) => (
  <AbsoluteFill style={{ background: "rgb(12,16,32)", fontFamily: font, fontWeight: 900, color: "white" }}>
    <div style={{ position: "absolute", top: 300, width: "100%", textAlign: "center", fontSize: q.length > 16 ? 76 : 96 }}>{q}</div>
    {([[520, "A", a, BLUE], [900, "B", b, RED]] as const).map(([y, k, txt, col]) => (
      <div key={k} style={{ position: "absolute", left: 110, top: y, width: 860, height: 280, borderRadius: 40, background: col, display: "flex", alignItems: "center",
        opacity: win && win !== k ? 0.45 : 1, outline: win === k ? `12px solid ${YEL}` : "none", outlineOffset: 10 }}>
        <div style={{ width: 160, height: 160, borderRadius: 80, background: "white", color: col, fontSize: 90, display: "flex", alignItems: "center", justifyContent: "center", marginLeft: 40 }}>{k}</div>
        <div style={{ flex: 1, textAlign: "center", paddingRight: 30 }}><Lines txt={txt} size={txt.length > 22 ? 58 : 70} /></div>
        {win === k && <div style={{ position: "absolute", top: -90, width: "100%", textAlign: "center", color: YEL, fontSize: 60 }}>KAZANDI</div>}
      </div>))}
  </AbsoluteFill>
);

export const ElifEpComp: React.FC = () => {
  const f = useCurrentFrame();
  const ep = useMemo(elifProps, []);
  const s = ep.scenes.find((x) => f >= x.a * 30 && f < x.b * 30) ?? ep.scenes[ep.scenes.length - 1];
  const lt = (f - s.a * 30) / 30, first = s.a === 0;
  const flash = !first && lt < 0.12 ? 0.6 * (1 - lt / 0.12) : 0;
  const subA = Math.min(1, lt / 0.25);
  const gaz = !!ep.gaz, fxs = s.fx ?? "";
  const bigFlash = fxs.includes("flash") && lt < 0.35 ? 0.95 * (1 - lt / 0.35) : 0;
  const dur = s.b - s.a, zoom = gaz && !s.card ? 1 + 0.07 * Math.min(1, lt / Math.max(dur, 0.1)) + (lt < 0.18 ? 0.05 * (1 - lt / 0.18) : 0) : 1;
  const pop = gaz ? (lt < 0.22 ? 1.35 - 0.35 * (lt / 0.22) : 1) : 1;
  const gl = fxs.includes("glitch") && (Math.floor(f / 2) % 5 < 2 || lt < 0.4);
  const gseed = Math.sin(f * 12.9898) * 43758.5453, gr = gseed - Math.floor(gseed);
  return (
    <AbsoluteFill style={{ background: "#000", fontFamily: font }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})${gl ? ` translateX(${(gr - 0.5) * 24}px)` : ""}`, transformOrigin: "50% 40%" }}>
      <ThreeCanvas width={1080} height={1920} dpr={(getInputProps() as { dpr?: number }).dpr ?? 0.667} shadows
        gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.05, far: 120 }}>
        <Inner ep={ep} />
      </ThreeCanvas>
      </AbsoluteFill>
      {gl && <AbsoluteFill style={{ pointerEvents: "none" }}>
        {[0, 1, 2].map((i) => { const r = (gr * (i + 3) * 7.13) % 1; return <div key={i} style={{ position: "absolute", left: 0, top: 160 + r * 1050, width: 1080, height: 18 + 50 * ((r * 3.7) % 1), background: i % 2 ? "rgba(255,40,80,0.28)" : "rgba(60,220,255,0.24)", mixBlendMode: "screen", transform: `translateX(${(r - 0.5) * 60}px)` }} />; })}
        <AbsoluteFill style={{ background: "repeating-linear-gradient(to bottom, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 2px, transparent 2px, transparent 6px)" }} />
      </AbsoluteFill>}
      {gaz && fxs.includes("red") && <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(200,20,40,0.45) 100%)", opacity: 0.6 + 0.4 * Math.sin(f / 4) }} />}
      {s.card === "oy" && ep.vote && <QCard {...ep.vote} />}
      {s.card === "soru" && ep.question && <QCard {...ep.question} />}
      {!first && !gaz && <div style={{ position: "absolute", left: 0, top: 1240, width: 1080, height: 480, background: `linear-gradient(to bottom, rgba(14,20,40,0) 0px, ${NAVY} 60px, ${NAVY} 420px, rgba(14,20,40,0) 480px)` }} />}
      {first && <AbsoluteFill style={{ fontWeight: 900 }}>
        <div style={{ position: "absolute", top: 300, width: "100%", textAlign: "center", transform: "translateY(-50%)", fontSize: ep.hook[0].length > 22 ? 60 : 74, color: "white", textShadow: "4px 5px 0 #000, -3px 0 0 #000, 3px 0 0 #000" }}>{ep.hook[0]}</div>
        <div style={{ position: "absolute", top: 400, width: "100%", textAlign: "center", transform: "translateY(-50%)", fontSize: ep.hook[1].length > 22 ? 58 : 70, color: YEL, textShadow: "4px 5px 0 #000, -3px 0 0 #000, 3px 0 0 #000" }}>{ep.hook[1]}</div>
      </AbsoluteFill>}
      {s.sub && !first && gaz && !s.card && <div style={{ position: "absolute", top: 1330, left: 90, width: 900, transform: "translateY(-50%)", textAlign: "center", opacity: subA, scale: String(pop) }}>
        <span style={{ display: "inline", background: "rgba(8,12,28,0.55)", borderRadius: 18, padding: "6px 22px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
          fontWeight: 900, fontSize: 62, lineHeight: "92px", WebkitTextStroke: "9px #000", paintOrder: "stroke fill", textShadow: "0 6px 10px rgba(0,0,0,0.6)" } as React.CSSProperties}>
          {s.sub.map(([t, y], i) => <span key={i} style={{ color: y ? YEL : "white", whiteSpace: "pre-wrap" }}>{String(t).split("|").map((c, j) => <React.Fragment key={j}>{j ? <br /> : null}{c}</React.Fragment>)}</span>)}
        </span>
      </div>}
      {s.sub && !first && gaz && s.card && <div style={{ position: "absolute", top: 1560, width: 1080, transform: "translateY(-50%)", textAlign: "center", fontWeight: 900, fontSize: 60, color: "white", opacity: subA }}>
        {s.sub.map(([t, y], i) => <span key={i} style={{ color: y ? YEL : "white" }}>{t}</span>)}
      </div>}
      {s.sub && !first && !gaz && <div style={{ position: "absolute", top: 1440, width: 1080, transform: "translateY(-50%)", textAlign: "center", fontWeight: 800, fontSize: gaz ? 60 : 52, lineHeight: gaz ? "76px" : "66px", opacity: subA, textShadow: shadow, scale: String(pop) }}>
        {s.sub.map(([t, y], i) => <span key={i} style={{ color: y ? YEL : "white", whiteSpace: "pre-wrap" }}>{String(t).split("|").map((c, j) => <React.Fragment key={j}>{j ? <br /> : null}{c}</React.Fragment>)}</span>)}
      </div>}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 150, background: "rgb(11,15,30)" }} />
      <div style={{ position: "absolute", left: 40, top: 40, fontSize: 30, fontWeight: 700, color: "rgb(230,230,235)" }}>LÂL KÂTİP</div>
      <div style={{ position: "absolute", left: 36, top: 84, height: 40, borderRadius: 20, background: RED, color: "white", fontWeight: 800, fontSize: 22, padding: "0 22px", display: "flex", alignItems: "center" }}>{ep.label}</div>
      {s.clock && <div style={{ position: "absolute", right: 40, top: 36, fontSize: 34, fontWeight: 700, color: RED }}>{s.clock}</div>}
      {flash > 0 && <AbsoluteFill style={{ background: "white", opacity: flash }} />}
      {bigFlash > 0 && <AbsoluteFill style={{ background: "white", opacity: bigFlash }} />}
    </AbsoluteFill>
  );
};
