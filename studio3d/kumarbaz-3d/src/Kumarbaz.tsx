// KUMARBAZ · Bölüm 1 — 3D (1080x1920, 30 fps). Post chain as the bridge short:
// ink (own pass) -> lens blur pre + main -> bloom (emissive only) -> NEUTRAL tone map -> vignette. MSAA 4.
// The WebGL buffer is drawn at `dpr` (inputProps, default 0.667 = 720x1280) and scaled up; the DOM overlay
// (series title, captions, hook, vote card) is drawn at the full 1080x1920, same layout as kumarbaz/render.py.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, interpolate, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";
import { InkPass, noInkFallback } from "../bridge/ink";
import { LensBlur } from "../bridge/lensblur";
import { World } from "./world";
import { TOTAL, SHOTS, HOOK_END, shotAt, voiceStart, CASH } from "./story";

export const KUMARBAZ_FRAMES = TOTAL;

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.7, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { widthNear: 4.2, widthFar: 3.0, distNear: 1.5, distFar: 8 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    vig: new VignetteEffect({ offset: 0.28, darkness: 0.62 }),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.vig} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  const c = world.update(f, cam, scene);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  fpt.set(...(c.focus ?? c.look));
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = c.cInf;
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

// ---------------- overlay (render.py layout: CX 470, captions at y 1340, bottom 25 % and right 150 px kept clear) ----------------
const CX = 470;
const RED = "rgb(190,22,32)", GOLD = "rgb(222,176,70)", WHITE = "rgb(242,238,230)";
const chunks = (s: string, n = 3) => {
  const out: string[] = []; let cur: string[] = [];
  for (const x of s.split(/\s+/).filter(Boolean)) { cur.push(x); if (cur.length >= n || /[.?!,:]$/.test(x)) { out.push(cur.join(" ")); cur = []; } }
  if (cur.length) out.push(cur.join(" "));
  return out;
};
const ink = (w: number) => ({ WebkitTextStroke: `${w}px #000`, paintOrder: "stroke fill" as const });
const Center: React.FC<{ y: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ y, children, style }) => (
  <div style={{ position: "absolute", left: CX - 450, width: 900, top: y, transform: "translateY(-50%)", textAlign: "center", ...style }}>{children}</div>
);
const captionAt = (f: number) => {
  const s = shotAt(f);
  if (!s.text || s.soz || f < HOOK_END) return null;
  const v0 = voiceStart(s), vd = s.b - v0 - 10, cs = chunks(s.text), tot = cs.reduce((a, c) => a + c.length, 0);
  let acc = 0;
  for (const c of cs) {
    const c0 = v0 + (vd * acc) / tot, c1 = v0 + (vd * (acc + c.length)) / tot;
    if (f >= c0 && f < c1 + 4) return c;
    acc += c.length;
  }
  return null;
};

const Overlay: React.FC<{ f: number }> = ({ f }) => {
  const s = shotAt(f), cap = captionAt(f);
  const hook = f < HOOK_END ? Math.min(1, f / 9) * (1 - Math.min(1, Math.max(0, (f - HOOK_END + 10) / 10))) : 0;
  const font = "Inter, 'DejaVu Sans', sans-serif", serif = "'DejaVu Serif', serif";
  const sozA = s.soz ? Math.min(1, Math.max(0, (f - s.a - (s.id === "felek3" ? 55 : 45)) / 8)) : 0;
  const vote = s.id === "oylama" ? Math.min(1, (f - s.a) / 10) : 0;
  const cash = s.id === "odul" ? Math.min(1, Math.max(0, (f - CASH - 10) / 8)) : 0;
  return (
    <AbsoluteFill style={{ fontFamily: font }}>
      {hook > 0 && <AbsoluteFill style={{ background: "#000", opacity: 0.6 * hook }} />}
      <div style={{ position: "absolute", left: 40, top: 62, fontSize: 28, fontWeight: 800, color: "rgb(200,190,170)" }}><span style={{ color: GOLD, fontSize: 32 }}>♪ </span>Müzik: Lâl Kâtip – Laf-ı Güzaf</div>
      <Center y={150}><span style={{ fontFamily: serif, fontWeight: 700, fontSize: 62, color: RED, ...ink(2) }}>KUMARBAZ</span></Center>
      <Center y={220}><span style={{ background: "rgb(170,20,28)", color: WHITE, fontWeight: 800, fontSize: 34, padding: "6px 20px", borderRadius: 10 }}>BÖLÜM 1 · BAŞLANGIÇ</span></Center>
      {hook > 0 && <>
        <Center y={720} style={{ opacity: hook }}><span style={{ fontWeight: 900, fontSize: 104, color: WHITE, ...ink(12), lineHeight: 1 }}>SON PARASIYLA</span></Center>
        <Center y={860} style={{ opacity: hook }}><span style={{ fontWeight: 900, fontSize: 66, color: GOLD, whiteSpace: "nowrap", ...ink(12), lineHeight: 1 }}>FELEK'LE KUMAR OYNADI</span></Center>
      </>}
      {cap && <Center y={1340}><span style={{ fontWeight: 900, fontSize: cap.length > 22 ? 56 : 66, color: WHITE, ...ink(12) }}>{cap}</span></Center>}
      {sozA > 0 && <Center y={1340} style={{ opacity: sozA }}><span style={{ fontFamily: serif, fontWeight: 700, fontSize: 66, color: GOLD, ...ink(10) }}>“{s.soz}”</span></Center>}
      {cash > 0 && <Center y={960} style={{ opacity: cash, transform: `translateY(-50%) scale(${0.85 + 0.15 * cash})` }}><span style={{ fontFamily: serif, fontWeight: 700, fontSize: 72, color: GOLD, whiteSpace: "nowrap", ...ink(12) }}>BORCUNUN İKİ KATI</span></Center>}
      {vote > 0 && <AbsoluteFill style={{ opacity: vote }}>
        <AbsoluteFill style={{ background: "rgba(0,0,0,0.45)" }} />
        <Center y={470}><div style={{ fontFamily: serif, fontWeight: 700, fontSize: 86, color: GOLD, lineHeight: 1.15, ...ink(8) }}>BİR EL DAHA<br />OYNASIN MI?</div></Center>
        <Center y={700}><div style={{ display: "flex", gap: 60, justifyContent: "center" }}>
          {[["EVET", "rgb(40,140,70)"], ["HAYIR", "rgb(190,22,32)"]].map(([t, c]) => <div key={t} style={{ background: c, color: WHITE, fontWeight: 900, fontSize: 60, padding: "26px 70px", borderRadius: 26, border: "4px solid rgba(255,255,255,0.35)" }}>{t}</div>)}
        </div></Center>
        <Center y={860}><span style={{ fontWeight: 900, fontSize: 46, color: WHITE }}>YORUMLARA YAZ ↓</span></Center>
        <Center y={1120}><span style={{ background: "rgb(200,20,30)", color: WHITE, fontWeight: 900, fontSize: 48, padding: "22px 54px", borderRadius: 60 }}>BEĞEN & ABONE OL</span></Center>
        <Center y={1235}><span style={{ fontWeight: 800, fontSize: 38, color: WHITE }}>Yeni bölüm yarın 18:00</span></Center>
      </AbsoluteFill>}
    </AbsoluteFill>
  );
};

const dprOverride = () => (getInputProps() as { dpr?: number }).dpr ?? 0.667;

export const KumarbazTest: React.FC = () => {
  const f = useCurrentFrame();
  // fade in, 0.12 s dips at the scene cuts (as in the 2D episode), fade out
  const cutDip = Math.max(0, ...SHOTS.slice(1).map((s) => (f >= s.a && f < s.a + 4 ? 1 - (f - s.a) / 4 : 0)));
  const fade = Math.max(interpolate(f, [0, 8], [1, 0], { extrapolateRight: "clamp" }), interpolate(f, [TOTAL - 20, TOTAL - 1], [0, 1], { extrapolateLeft: "clamp" }), cutDip);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} dpr={dprOverride()} shadows
        gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.05, far: 60 }}>
        <Inner />
      </ThreeCanvas>
      {fade > 0 && <AbsoluteFill style={{ background: "#000", opacity: fade }} />}
      <Overlay f={f} />
    </AbsoluteFill>
  );
};
