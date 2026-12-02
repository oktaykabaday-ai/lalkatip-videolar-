// MERAK 3D — öğlen viral merak videosu (1080x1920, 30 fps). Props: inputProps.ep = MerakEp (world.ts), made by
// studio3d/merak-3d/build_merak.py from the script JSON + Kaan voice files. Post chain as the other 3D series.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, interpolate, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";
import { InkPass, noInkFallback } from "../bridge/ink";
import { LensBlur } from "../bridge/lensblur";
import { MerakEp, MScene, build, makeEnv, camFor, loadKenney, loadImg, Env } from "./world";

const SAMPLE: MerakEp = {
  series: "merak", etiket: "BUNU BİLİYOR MUYDUN?", sarki: "Kaybedenin Sesini", kaynak: "Kaynak: örnek", hook: ["PİRAMİTLER YAPILIRKEN", "MAMUTLAR HÂLÂ YAŞIYORDU"], hookEnd: 75, total: 600, ortam: "col",
  final: { soru: "SENCE NE OLDU?" },
  sahneler: [
    { a: 0, b: 150, ortam: "col", kamera: { tip: "orbit", hedef: [0, 1.2, 0], r: 7, h: 2.4, aci: [-20, 10] }, nesneler: [{ n: "piramit", x: 0, z: 0, s: 1.6 }, { n: "piramit", x: -3, z: -2, s: 1.1 }, { n: "kenney:nature-kit/cactus_tall", x: 2.5, z: 1.5, s: 1.2 }], caps: [{ a: 80, b: 140, text: "Evet, yanlış duymadın." }] },
    { a: 150, b: 300, ortam: "buz", kamera: { tip: "push", hedef: [0, 1.2, 0], r: 6, h: 2, aci: [10, 10] }, nesneler: [{ n: "kure", lat: 71, lon: 180, s: 1.3, yazi: "WRANGEL ADASI" }], caps: [{ a: 150, b: 300, text: "Wrangel Adası'nda" }] },
    { a: 300, b: 450, ortam: "studyo", kamera: { tip: "orbit", hedef: [0, 1.3, 0], r: 7, h: 2.2, aci: [-12, 12] }, nesneler: [{ n: "cubuk", x: -1.2, h: 2.8, renk: "#d9a860", yazi: "4500 YIL" }, { n: "cubuk", x: 1.2, h: 2.4, renk: "#8ab8e0", yazi: "4000 YIL" }], sayac: { deger: "500", birim: "YIL FARK" }, caps: [{ a: 300, b: 450, text: "Arada 500 yıl var." }] },
    { a: 450, b: 600, ortam: "gece", kamera: { tip: "yakin", hedef: [0, 1.4, 0], r: 6, h: 1.8, aci: [0, 20] }, nesneler: [{ n: "soru", s: 1.2 }, { n: "kum_saati", x: 1.6, s: 1 }] },
  ],
};
export const merakProps = (): MerakEp => { const e = (getInputProps() as { ep?: MerakEp }).ep; return e?.series === "merak" && e.sahneler ? e : SAMPLE; };

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.6, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();
const sceneAt = (ep: MerakEp, f: number) => ep.sahneler.find((s) => f >= s.a && f < s.b) ?? ep.sahneler[ep.sahneler.length - 1];

const Inner: React.FC<{ ep: MerakEp; assets: Map<string, any> }> = ({ ep, assets }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const root = useMemo(() => new THREE.Group(), []);
  const envs = useMemo(() => new Map<string, Env>(), []);
  const groups = useMemo(() => new Map<number, THREE.Group>(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { widthNear: 4.2, widthFar: 2.6, distNear: 3, distFar: 30 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }), bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), vig: new VignetteEffect({ offset: 0.3, darkness: 0.5 }),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} /><primitive object={fx.tone} dispose={null} /><primitive object={fx.vig} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const si = ep.sahneler.indexOf(sceneAt(ep, f)), s = ep.sahneler[si], t = (f - s.a) / Math.max(1, s.b - s.a);
  // environment
  const kind = s.ortam ?? ep.ortam ?? "studyo";
  if (!envs.has(kind)) { const e = makeEnv(kind); envs.set(kind, e); root.add(e.root); }
  for (const [k, e] of envs) e.root.visible = k === kind;
  const env = envs.get(kind)!; scene.fog = env.fog; scene.background = env.bg;
  // objects of this scene
  if (!groups.has(si)) { const g = new THREE.Group(); (s.nesneler ?? []).forEach((o) => { const m = build(o, assets); m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0); m.userData.o = o; g.add(m); }); groups.set(si, g); root.add(g); }
  for (const [k, g] of groups) g.visible = k === si;
  const cam = camera as THREE.PerspectiveCamera;
  const c = camFor(s.kamera, t);
  cam.position.set(...c.pos); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(...c.look);
  const g = groups.get(si)!;
  for (const m of g.children) {
    const o = m.userData.o, s0 = o.s ?? 1;
    const u = o.belir !== undefined ? smooth01((t - o.belir) / 0.12) : 1;
    m.scale.setScalar(Math.max(0.001, s0 * u * (1 + 0.1 * Math.sin(Math.PI * u))));
    if (o.yuru) { m.position.x = (o.x ?? 0) + (o.yuru[0] - (o.x ?? 0)) * t; m.position.z = (o.z ?? 0) + (o.yuru[1] - (o.z ?? 0)) * t; }
    m.traverse((q: any) => {
      if (q.userData.billboard) { const wp = new THREE.Vector3(); q.getWorldPosition(wp); q.rotation.y = Math.atan2(cam.position.x - wp.x, cam.position.z - wp.z) - m.rotation.y; }
      if (q.userData.spin) q.rotation.y = q.userData.face !== undefined ? q.userData.face + (1 - smooth01(t / 0.6)) * 2.5 : f * 0.01;
      if (q.userData.hand) q.rotation.z = -f * (q.userData.hand > 0.6 ? 0.2 : 0.02);
      if (q.userData.bar) q.scale.y = Math.max(0.001, q.userData.bar * smooth01(t / 0.45));
    });
  }
  for (const e of envs.values()) e.root.traverse((q: any) => { if (q.userData.sky) q.position.copy(cam.position); });
  noInkFallback(root);
  cam.getWorldDirection(fwd); fpt.set(...c.focus);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd)); fx.lens.cInf = c.cInf;
  return (<><primitive object={root} dispose={null} />{post}</>);
};
const smooth01 = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

const CX = 470, RED = "rgb(205,28,38)", GOLD = "rgb(240,190,60)", WHITE = "rgb(244,240,232)";
const ink = (w: number) => ({ WebkitTextStroke: `${w}px #000`, paintOrder: "stroke fill" as const });
const Center: React.FC<{ y: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ y, children, style }) => (
  <div style={{ position: "absolute", left: CX - 440, width: 880, top: y, transform: "translateY(-50%)", textAlign: "center", ...style }}>{children}</div>
);

const Overlay: React.FC<{ ep: MerakEp; f: number }> = ({ ep, f }) => {
  const s = sceneAt(ep, f), last = s === ep.sahneler[ep.sahneler.length - 1];
  const cap = f >= ep.hookEnd ? (s.caps ?? []).find((c) => f >= c.a && f < c.b + 4)?.text : undefined;
  const hook = f < ep.hookEnd ? Math.min(1, f / 6) * (1 - Math.max(0, Math.min(1, (f - ep.hookEnd + 8) / 8))) : 0;
  const lt = f - s.a;
  // tek sayı varsa (önek/sonek korunur: "%86", "#1") sayarak büyür; birden çok sayı ("5 : 1") ya da yazı ise olduğu gibi
  const sm = s.sayac ? String(s.sayac.deger).match(/^(\D*)(\d+)(\D*)$/) : null;
  const num = sm ? Number(sm[2]) : NaN;
  const shown = s.sayac ? (sm && num > 0 ? sm[1] + Math.round(num * Math.min(1, lt / 28)).toLocaleString("tr-TR") + sm[3] : s.sayac.deger) : "";
  const fin = last ? Math.min(1, Math.max(0, (f - (s.b - 75)) / 10)) : 0;
  return (
    <AbsoluteFill style={{ fontFamily: "Inter, 'DejaVu Sans', sans-serif" }}>
      {hook > 0 && <AbsoluteFill style={{ background: "#000", opacity: 0.55 * hook }} />}
      {ep.sarki && <div style={{ position: "absolute", left: 40, top: 62, fontSize: 28, fontWeight: 800, color: "rgb(220,210,190)", ...ink(4) }}><span style={{ color: GOLD }}>♪ </span>Müzik: Lâl Kâtip – {ep.sarki}</div>}
      <Center y={150}><span style={{ background: RED, color: WHITE, fontWeight: 900, fontSize: 36, padding: "8px 24px", borderRadius: 12 }}>{ep.etiket}</span></Center>
      <Center y={215}><span style={{ fontWeight: 900, fontSize: 32, color: WHITE, letterSpacing: 4, ...ink(6) }}>MERAK KÂTİBİ</span></Center>
      {hook > 0 && <>
        <Center y={760} style={{ opacity: hook }}><span style={{ fontWeight: 900, fontSize: ep.hook[0].length > 14 ? 74 : 96, color: WHITE, lineHeight: 1.05, ...ink(12) }}>{ep.hook[0]}</span></Center>
        <Center y={900} style={{ opacity: hook }}><span style={{ fontWeight: 900, fontSize: ep.hook[1].length > 14 ? 70 : 90, color: GOLD, lineHeight: 1.05, ...ink(12) }}>{ep.hook[1]}</span></Center>
      </>}
      {s.sayac && f >= ep.hookEnd && <Center y={470}><div style={{ fontWeight: 900, fontSize: 150, color: GOLD, lineHeight: 1, ...ink(14) }}>{shown}</div>{s.sayac.birim && <div style={{ fontWeight: 900, fontSize: 56, color: WHITE, ...ink(10) }}>{s.sayac.birim}</div>}</Center>}
      {s.kutu && f >= ep.hookEnd && fin === 0 && <Center y={1150}><span style={{ display: "inline-block", background: "rgba(8,8,14,0.82)", border: `4px solid ${GOLD}`, borderRadius: 22, padding: "16px 28px", fontWeight: 800, fontSize: 40, color: WHITE }}>{s.kutu}</span></Center>}
      {cap && fin === 0 && <Center y={1340}><span style={{ fontWeight: 900, fontSize: cap.length > 22 ? 56 : 66, color: WHITE, ...ink(12) }}>{cap}</span></Center>}
      {ep.kaynak && f >= ep.hookEnd && fin === 0 && <div style={{ position: "absolute", left: 40, top: 1392, fontSize: 22, fontWeight: 700, color: "rgba(230,225,215,0.8)", ...ink(3) }}>{ep.kaynak}</div>}
      {fin > 0 && <AbsoluteFill style={{ opacity: fin }}>
        <AbsoluteFill style={{ background: "rgba(0,0,0,0.5)" }} />
        <Center y={560}><span style={{ fontWeight: 900, fontSize: ep.final.soru.length > 20 ? 76 : 96, color: GOLD, lineHeight: 1.1, ...ink(12) }}>{ep.final.soru}</span></Center>
        <Center y={800}><span style={{ fontWeight: 900, fontSize: (ep.final.alt ?? "").length > 24 ? 46 : 54, color: WHITE, lineHeight: 1.15, ...ink(8) }}>{ep.final.alt ?? "YORUMLARA YAZ ↓"}</span></Center>
        <Center y={1080}><span style={{ display: "inline-block", background: "rgb(210,20,30)", color: WHITE, fontWeight: 900, fontSize: 46, padding: "24px 40px", borderRadius: 60, transform: `scale(${1 + 0.06 * Math.sin(f / 4)})` }}>{ep.final.buton ?? "MERAK KÂTİBİ'NE ABONE OL"}</span></Center>
      </AbsoluteFill>}
    </AbsoluteFill>
  );
};

export const MerakEpComp: React.FC = () => {
  const f = useCurrentFrame();
  const ep = useMemo(merakProps, []);
  const [assets, setAssets] = useState<Map<string, any> | null>(null);
  const [handle] = useState(() => delayRender("merak assets"));
  useEffect(() => {
    const names = new Set<string>(); ep.sahneler.forEach((s) => (s.nesneler ?? []).forEach((o) => { if (o.n.startsWith("kenney:") || o.n.startsWith("img:")) names.add(o.n); }));
    const m = new Map<string, any>();
    Promise.all([...names].map(async (n) => { const v = n.startsWith("kenney:") ? await loadKenney(n.slice(7)) : await loadImg(n.slice(4)); if (v) m.set(n, v); }))
      .then(() => { setAssets(m); continueRender(handle); });
  }, [ep, handle]);
  if (!assets) return null;
  const cut = Math.max(0, ...ep.sahneler.slice(1).map((s) => (f >= s.a && f < s.a + 4 ? 1 - (f - s.a) / 4 : 0)));
  const fade = Math.max(interpolate(f, [0, 6], [1, 0], { extrapolateRight: "clamp" }), interpolate(f, [ep.total - 15, ep.total - 1], [0, 1], { extrapolateLeft: "clamp" }), 0.7 * cut);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} dpr={(getInputProps() as { dpr?: number }).dpr ?? 0.667} shadows
        gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 42, near: 0.05, far: 200 }}>
        <Inner ep={ep} assets={assets} />
      </ThreeCanvas>
      {fade > 0 && <AbsoluteFill style={{ background: "#000", opacity: fade }} />}
      <Overlay ep={ep} f={f} />
    </AbsoluteFill>
  );
};
