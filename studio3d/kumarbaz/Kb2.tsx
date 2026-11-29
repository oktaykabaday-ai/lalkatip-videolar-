// KUMARBAZ · Bölüm 2 (3D). Post zinciri köprü projesinden; üstte yazı katmanları (hook, altyazı, Felek'in sözü, damga, oylama).
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, interpolate, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../bridge/ink";
import { LensBlur } from "../bridge/lensblur";
import { GradeEffect, GRADES } from "../bridge/grade";
import { loadLantern } from "./kworld";
import { KWorld2, TOTAL, SC, HOOK, HOOK_END, sceneAt } from "./kb2";

export const KB2_FRAMES = TOTAL;
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.7, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

const Inner: React.FC<{ lantern: THREE.Object3D | null }> = ({ lantern }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const world = useMemo(() => new KWorld2(lantern), [lantern]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { widthNear: 4.6, widthFar: 3.0, distNear: 2, distFar: 14, fadeNear: 12, fadeFar: 20 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.golden, 0.8),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  useEffect(() => { gl.shadowMap.type = THREE.PCFSoftShadowMap; }, [gl]);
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
      <EffectComposer multisampling={4}>
        <primitive object={fx.ink} dispose={null} />
        <primitive object={fx.lens.pre} dispose={null} />
        <primitive object={fx.lens.main} dispose={null} />
        <primitive object={fx.bloom} dispose={null} />
        <primitive object={fx.tone} dispose={null} />
        <primitive object={fx.grade} dispose={null} />
      </EffectComposer>
    </>
  );
};

const FONT = "Inter, Poppins, sans-serif";
const YEL = "#ffcc33", RED = "#ff4040";
const stroke = "0 4px 0 #000, 0 0 18px rgba(0,0,0,.9), 3px 3px 0 #000, -3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000";

const Overlay: React.FC = () => {
  const f = useCurrentFrame();
  const i = sceneAt(f), s = SC[i], lt = f - s.a;
  const fade = (a: number, d = 8) => interpolate(f, [a, a + d], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const soz = (s.params as { soz?: string }).soz;
  const capOn = s.type !== "oylama" && f >= s.vo - 2 && f < s.vo + s.vlen + 10;
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {/* üst etiket */}
      <div style={{ position: "absolute", top: 70, left: 60, color: "#fff", fontWeight: 800, fontSize: 34, letterSpacing: 3, textShadow: stroke }}>LÂL KÂTİP</div>
      <div style={{ position: "absolute", top: 120, left: 60, background: "#c8202a", color: "#fff", fontWeight: 800, fontSize: 26, padding: "6px 16px", borderRadius: 30, letterSpacing: 1 }}>KUMARBAZ · BÖLÜM 2 · ALTIN</div>
      {/* hook */}
      {f < HOOK_END + 6 && (
        <div style={{ position: "absolute", top: 330, left: 50, width: 830, textAlign: "center", opacity: 1 - fade(HOOK_END, 6) }}>
          <div style={{ color: "#fff", fontWeight: 900, fontSize: 72, lineHeight: 1.05, textShadow: stroke }}>{HOOK[0]}</div>
          <div style={{ color: YEL, fontWeight: 900, fontSize: 72, lineHeight: 1.05, textShadow: stroke, marginTop: 10 }}>{HOOK[1]}</div>
        </div>
      )}
      {/* Felek'in sözü */}
      {s.type === "felek" && soz && (
        <div style={{ position: "absolute", top: 300, left: 70, width: 790, opacity: fade(s.a + 6), transform: `scale(${0.9 + 0.1 * fade(s.a + 6)})` }}>
          <div style={{ background: "rgba(10,8,16,.86)", border: `5px solid ${i === SC.length - 2 ? RED : YEL}`, borderRadius: 28, padding: "26px 34px", color: i === SC.length - 2 ? RED : "#fff", fontWeight: 900, fontSize: 60, textAlign: "center", fontStyle: "italic" }}>“{soz}”</div>
        </div>
      )}
      {/* damgalar */}
      {s.type === "masa" && lt > 20 && (
        <div style={{ position: "absolute", top: 420, width: 930, textAlign: "center", transform: `rotate(-8deg) scale(${1.6 - 0.6 * fade(s.a + 20, 6)})`, opacity: fade(s.a + 20, 6) }}>
          <span style={{ border: `10px solid ${RED}`, color: RED, fontWeight: 900, fontSize: 120, padding: "6px 30px", borderRadius: 16, textShadow: "0 0 20px rgba(0,0,0,.8)" }}>HER ŞEY</span>
        </div>
      )}
      {s.type === "odul" && lt > 10 && (
        <div style={{ position: "absolute", top: 380, width: 930, textAlign: "center", opacity: fade(s.a + 10) }}>
          <div style={{ color: YEL, fontWeight: 900, fontSize: 96, textShadow: stroke }}>BİR ÇANTA ALTIN</div>
        </div>
      )}
      {/* altyazı */}
      {capOn && (
        <div style={{ position: "absolute", top: 1255, left: 60, width: 810, textAlign: "center", opacity: fade(s.vo - 2, 6) }}>
          <span style={{ background: "rgba(0,0,0,.62)", color: "#fff", fontWeight: 800, fontSize: 42, lineHeight: 1.32, padding: "8px 18px", borderRadius: 14, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{s.text}</span>
        </div>
      )}
      {/* oylama */}
      {s.type === "oylama" && (
        <AbsoluteFill style={{ background: `rgba(6,5,12,${0.55 * fade(s.a, 10)})` }}>
          <div style={{ position: "absolute", top: 300, left: 60, width: 810, textAlign: "center", opacity: fade(s.a) }}>
            <div style={{ color: "#fff", fontWeight: 900, fontSize: 70, lineHeight: 1.1, textShadow: stroke }}>Sence bu şans mı,<br />yoksa başka bir şey mi?</div>
            {[["A", "ŞANS", "#4670dc"], ["B", "BAŞKA BİR ŞEY", "#c8202a"]].map(([k, t, col], j) => (
              <div key={k} style={{ margin: "40px auto 0", width: 700, background: col, borderRadius: 34, padding: "26px 0", color: "#fff", fontWeight: 900, fontSize: 64, opacity: fade(s.a + 12 + j * 8) }}>{k} · {t}</div>
            ))}
            <div style={{ marginTop: 50, color: YEL, fontWeight: 900, fontSize: 52, textShadow: stroke, opacity: fade(s.a + 30) }}>Yorumlara yaz 👇</div>
            <div style={{ marginTop: 34, color: "#fff", fontWeight: 800, fontSize: 44, textShadow: stroke, opacity: fade(s.a + 40) }}>Yeni bölüm her gece 01:15</div>
            <div style={{ margin: "40px auto 0", width: 760, background: RED, borderRadius: 40, padding: "22px 0", color: "#fff", fontWeight: 900, fontSize: 40, opacity: fade(s.a + 50), transform: `scale(${1 + 0.05 * Math.sin(f / 4)})` }}>BEĞENİN VE ABONE OLMAYI UNUTMAYIN</div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

export const Kb2Short: React.FC = () => {
  const [lantern, setLantern] = useState<THREE.Object3D | null | undefined>(undefined);
  const [h] = useState(() => delayRender("lantern"));
  useEffect(() => { loadLantern().then((l) => { setLantern(l); continueRender(h); }); }, [h]);
  if (lantern === undefined) return null;
  return (
    <AbsoluteFill style={{ background: "#0b0a12" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.05, far: 80 }}>
        <Inner lantern={lantern} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 55% at 50% 45%, rgba(0,0,0,0) 45%, rgba(4,3,10,.5) 80%, rgba(2,2,6,.8) 100%)" }} />
      <Overlay />
    </AbsoluteFill>
  );
};
