// MERAK 3D (öğlen viral merak videoları): a small toolbox world. Every scene lists objects to place; each object is a
// code primitive (piramit, kule, dag, kure+pin, gezegen, saat, kum_saati, kitap, sandik, ev, cubuk, pano, soru, insan),
// a Kenney CC0 model ("kenney:nature-kit/tree_oak") or a PNG sprite drawn by the task ("img:mamut.png", billboard).
// Environments: studyo, gece, col, buz, orman, deniz. Cameras: orbit, push, dolly, ust, yakin around a target.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Pen, bodyFront, townsfolk } from "../bridge/toon";
import { NOINK } from "../bridge/ink";
import { canvasTex, rnd } from "../kumarbaz/props";

export type V3 = [number, number, number];
export type Obj = { n: string; x?: number; y?: number; z?: number; s?: number; rot?: number; renk?: string; yazi?: string; h?: number; belir?: number; yuru?: [number, number]; lat?: number; lon?: number; v?: number };
export type Kam = { tip?: string; hedef?: V3; r?: number; h?: number; aci?: [number, number]; fov?: number; blur?: number };
export type MScene = { a: number; b: number; ortam?: string; kamera?: Kam; nesneler?: Obj[]; caps?: { a: number; b: number; text: string }[]; sayac?: { deger: string; birim?: string }; kutu?: string; cumle?: string };
export type MerakEp = { series: "merak"; etiket: string; sarki: string; kaynak?: string; hook: [string, string]; hookEnd: number; total: number; ortam?: string; sahneler: MScene[]; final: { soru: string; alt?: string; buton?: string } };

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (t * 6 - 15) + 10); };
const col = (c: string | undefined, d: string) => new THREE.Color(c ?? d);

// ---------------- primitives ----------------
const textCard = (txt: string, color = "#ffffff", bg = "rgba(0,0,0,0)", w = 1024, h = 256, size = 120) => canvasTex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.font = `900 ${size}px Inter, 'DejaVu Sans', sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = size / 7; g.strokeStyle = "#000"; g.lineJoin = "round"; g.strokeText(txt, w / 2, h / 2); g.fillStyle = color; g.fillText(txt, w / 2, h / 2);
});
const label = (txt: string, color = "#ffffff", width = 2) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({ map: textCard(txt, color), transparent: true, depthWrite: false }));
  m.layers.set(NOINK); m.userData.billboard = true; m.renderOrder = 3; return m;
};
const earthTex = () => canvasTex(1024, 512, (g) => {
  g.fillStyle = "#1f4f8f"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "#4f8a4a";
  const blob = (x: number, y: number, rx: number, ry: number, n: number, s: number) => { for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(x + rx * (rnd(s + i) - 0.5) * 1.6, y + ry * (rnd(s + i * 3) - 0.5) * 1.6, rx * (0.3 + 0.4 * rnd(s + i * 7)), ry * (0.3 + 0.4 * rnd(s + i * 9)), 0, 0, 6.28); g.fill(); } };
  // rough equirectangular continents (x = (lon+180)/360*1024, y = (90-lat)/180*512)
  blob(250, 140, 90, 60, 14, 1); blob(310, 330, 50, 90, 12, 2); blob(545, 120, 110, 45, 16, 3); blob(560, 280, 70, 95, 14, 4);
  blob(760, 140, 150, 70, 18, 5); blob(880, 360, 55, 35, 10, 6); blob(420, 50, 40, 20, 6, 7); blob(512, 480, 300, 20, 10, 8);
  g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 2; for (let i = 0; i <= 1024; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); } for (let j = 0; j <= 512; j += 64) { g.beginPath(); g.moveTo(0, j); g.lineTo(1024, j); g.stroke(); }
});

const gltfCache = new Map<string, Promise<THREE.Group | null>>();
export const loadKenney = (path: string) => {
  if (!gltfCache.has(path)) gltfCache.set(path, new Promise((res) => new GLTFLoader().load(staticFile(`kenney/${path}.glb`), (g) => res(g.scene), undefined, () => res(null))));
  return gltfCache.get(path)!;
};
const texLoader = new THREE.TextureLoader();
const imgCache = new Map<string, Promise<THREE.Texture | null>>();
export const loadImg = (file: string) => {
  if (!imgCache.has(file)) imgCache.set(file, new Promise((res) => texLoader.load(staticFile(`merak/${file}`), (t) => { t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, () => res(null))));
  return imgCache.get(file)!;
};

/** builds one object (sync; kenney/img fill in when loaded — the composition waits for them with delayRender) */
export const build = (o: Obj, assets: Map<string, any>): THREE.Object3D => {
  const g = new THREE.Group(), s = o.s ?? 1, c = o.renk;
  const add = (m: THREE.Object3D, y = 0) => { m.position.y += y; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const n = o.n;
  if (n === "piramit") { add(new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.8, 4, 1), lam({ color: col(c, "#d9a860"), flatShading: true })), 0.9).rotation.y = Math.PI / 4; }
  else if (n === "kule") { add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 3, 12), lam({ color: col(c, "#9a8a7a") })), 1.5); add(new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.8, 12), lam({ color: "#7a2a2a" })), 3.4); }
  else if (n === "sutun") { add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 2.6, 16), lam({ color: col(c, "#e4dccb") })), 1.3); for (const y of [0.05, 2.65]) add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.7), lam({ color: col(c, "#e4dccb") })), y); }
  else if (n === "dag") { add(new THREE.Mesh(new THREE.ConeGeometry(2, 2.6, 7, 1), lam({ color: col(c, "#5a6070"), flatShading: true })), 1.3); add(new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.95, 7, 1), lam({ color: "#f4f6fa", flatShading: true })), 2.15); }
  else if (n === "kure") {
    const e = add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), lam({ map: earthTex() })), 1.2);
    if (o.lat !== undefined && o.lon !== undefined) {
      const la = (o.lat * Math.PI) / 180, lo = (o.lon * Math.PI) / 180, p = new THREE.Vector3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo));
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.3) })); pin.position.copy(p.clone().multiplyScalar(1.03)); e.add(pin);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 6), lam({ color: "#eee" })); stick.position.copy(p.clone().multiplyScalar(1.12)); stick.lookAt(p.clone().multiplyScalar(3)); stick.rotateX(Math.PI / 2); e.add(stick);
      e.userData.face = -lo; // rotate so the pin faces +z (camera side)
      e.rotation.x = la * 0.8;
    }
    e.userData.spin = true;
  }
  else if (n === "gezegen") { add(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), lam({ color: col(c, "#d8a870") })), 1.2); const r = add(new THREE.Mesh(new THREE.RingGeometry(1.35, 1.9, 64), lam({ color: "#e8d2a0", side: THREE.DoubleSide })), 1.2); r.rotation.x = -1.2; }
  else if (n === "ay" || n === "gunes") { add(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshBasicMaterial({ color: n === "gunes" ? new THREE.Color(3.5, 2.6, 1.0) : new THREE.Color(1.6, 1.6, 1.5) })), 1.2).layers.set(NOINK); }
  else if (n === "saat") { const f = add(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 40), [lam({ color: "#3a2a1a" }), lam({ map: canvasTex(256, 256, (q) => { q.fillStyle = "#f4eedc"; q.beginPath(); q.arc(128, 128, 124, 0, 6.28); q.fill(); q.fillStyle = "#222"; for (let i = 0; i < 12; i++) { const a = i * 0.5236; q.fillRect(128 + 100 * Math.sin(a) - 4, 128 - 100 * Math.cos(a) - 4, 8, 8); } }) }), lam({ color: "#3a2a1a" })]), 1.2); f.rotation.x = Math.PI / 2;
    for (const [L, w] of [[0.5, 0.05], [0.65, 0.03]] as const) { const h = new THREE.Mesh(new THREE.BoxGeometry(w, L, 0.02), lam({ color: "#111" })); h.geometry.translate(0, L / 2, 0); h.position.set(0, 1.2, 0.08); h.userData.hand = L; g.add(h); } }
  else if (n === "kum_saati") { for (const y of [0.05, 1.55]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 20), lam({ color: "#5a3a20" })), y); add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.04, 0.7, 20), lam({ color: "#cfe6f0", transparent: true, opacity: 0.6 })), 1.15); add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.45, 0.7, 20), lam({ color: "#cfe6f0", transparent: true, opacity: 0.6 })), 0.45); add(new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.3, 20), lam({ color: "#e0b860" })), 0.25); }
  else if (n === "kitap") { add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.2, 0.75), [lam({ color: "#f0e8d0" }), lam({ color: col(c, "#7a1a22") }), lam({ color: col(c, "#7a1a22") }), lam({ color: col(c, "#7a1a22") }), lam({ color: "#f0e8d0" }), lam({ color: "#f0e8d0" })]), 0.1); }
  else if (n === "sandik") { add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.7), lam({ color: col(c, "#7a4a24") })), 0.3); add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 16, 1, false, 0, Math.PI), lam({ color: col(c, "#6a3e1e") })), 0.6).rotation.z = Math.PI / 2; }
  else if (n === "ev") { add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.4), lam({ color: col(c, "#d8c8a8") })), 0.6); const r = add(new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.9, 4), lam({ color: "#8a3a2a", flatShading: true })), 1.65); r.rotation.y = Math.PI / 4; }
  else if (n === "cubuk") { const h = o.h ?? 1; const b = add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 1, 0.8), lam({ color: col(c, "#e0a030") })), 0) as THREE.Mesh; b.geometry.translate(0, 0.5, 0); b.scale.y = h; b.userData.bar = h; }
  else if (n === "pano") { const p = add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 0.08), [lam({ color: "#3a2a1a" }), lam({ color: "#3a2a1a" }), lam({ color: "#3a2a1a" }), lam({ color: "#3a2a1a" }), new THREE.MeshLambertMaterial({ map: textCard(o.yazi ?? "", "#2a1a0a", "#e8d6a8", 1024, 372, 110) }), lam({ color: "#3a2a1a" })]), 1.6); p.userData.noLabel = true; add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), lam({ color: "#3a2a1a" })), 0.65); }
  else if (n === "soru") { const q = label("?", c ?? "#f5be3c", 3); q.scale.setScalar(1.4); q.position.y = 1.4; g.add(q); }
  else if (n === "insan") { const cv = document.createElement("canvas"); cv.width = 600; cv.height = 1000; bodyFront(new Pen(cv.getContext("2d")!), townsfolk(o.v ?? 0), { mode: "stand", expr: "neutral" as any, light: -1.66, seed: 5 + (o.v ?? 0) });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.16), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide })); m.geometry.translate(0, 1.026, 0); m.layers.set(NOINK); m.userData.billboard = true; g.add(m); }
  else if (n.startsWith("kenney:")) { const path = n.slice(7); const slot = new THREE.Group(); g.add(slot); const src = assets.get(n); if (src) { const cl = src.clone(true); cl.traverse((q: any) => { if (q.isMesh) { q.castShadow = q.receiveShadow = true; } }); slot.add(cl); } else loadKenney(path); }
  else if (n.startsWith("img:")) { const h = o.h ?? 2; const t = assets.get(n) as THREE.Texture | undefined; const asp = t?.image ? t.image.width / t.image.height : 1;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h * asp, h), new THREE.MeshBasicMaterial({ map: t ?? null, alphaTest: 0.4, side: THREE.DoubleSide, transparent: false })); m.geometry.translate(0, h / 2, 0); m.layers.set(NOINK); m.userData.billboard = true; g.add(m); }
  if (o.yazi && n !== "pano") {
    const box = new THREE.Box3().setFromObject(g); const top = Number.isFinite(box.max.y) ? box.max.y : 2;
    const l = label(o.yazi, "#ffffff", 1.7); l.position.y = top + 0.35; g.add(l);
  }
  g.scale.setScalar(s); g.rotation.y = ((o.rot ?? 0) * Math.PI) / 180;
  return g;
};

// ---------------- environments ----------------
const skyTex = (top: string, bot: string) => canvasTex(16, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 16, 256); });
export type Env = { root: THREE.Group; fog: THREE.Fog; bg: THREE.Color };
export const makeEnv = (kind: string): Env => {
  const root = new THREE.Group();
  const E: Record<string, { ground: string; top: string; bot: string; fog: string; hemi: [string, string, number]; sun: [string, number, V3]; stars?: boolean; tex?: "dune" | "snow" | "grass" | "water" }> = {
    studyo: { ground: "#16141c", top: "#0a0a12", bot: "#1c1a26", fog: "#12101a", hemi: ["#6a6a90", "#1a1420", 0.6], sun: ["#ffe2b0", 2.2, [3, 8, 5]] },
    gece: { ground: "#141c2c", top: "#050a1c", bot: "#1a2a4a", fog: "#0e1830", hemi: ["#5a6aa8", "#0a0c18", 0.8], sun: ["#a8b8ff", 1.6, [-6, 10, 4]], stars: true },
    col: { ground: "#d6a868", top: "#3a7ac8", bot: "#f4c88a", fog: "#f0c890", hemi: ["#a8c8f0", "#a07040", 0.9], sun: ["#fff0d0", 3.2, [6, 9, 3]], tex: "dune" },
    buz: { ground: "#dce8f2", top: "#3a5a8a", bot: "#c8dcec", fog: "#c0d4e6", hemi: ["#c0d8f0", "#8090a8", 1.0], sun: ["#ffffff", 2.4, [-4, 8, 6]], tex: "snow" },
    orman: { ground: "#3a6a34", top: "#3a78c0", bot: "#bcd8e8", fog: "#9ac0d0", hemi: ["#a8d0f0", "#3a4a2a", 0.9], sun: ["#fff4d8", 2.8, [5, 10, 4]], tex: "grass" },
    deniz: { ground: "#1e5a8a", top: "#2a6ab8", bot: "#cfe6f4", fog: "#b8d6ea", hemi: ["#b0d0f0", "#204060", 0.9], sun: ["#fff6e0", 2.8, [-5, 9, 5]], tex: "water" },
  };
  const e = E[kind] ?? E.studyo;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), lam({ color: e.ground, map: e.tex ? canvasTex(256, 256, (g) => {
    g.fillStyle = e.ground; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${e.tex === "water" ? "255,255,255" : "0,0,0"},${0.04 + 0.06 * rnd(i)})`; g.fillRect(rnd(i * 3) * 256, rnd(i * 7) * 256, 2 + 6 * rnd(i * 5), 1 + 2 * rnd(i * 9)); }
  }, [20, 20]) : null }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; root.add(ground);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex(e.top, e.bot), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.layers.set(NOINK); sky.userData.sky = true; root.add(sky);
  if (e.stars) { const N = 700, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = rnd(i) * 6.28, b = 0.1 + 1.3 * rnd(i * 3), r = 70; p.set([r * Math.cos(a) * Math.cos(b), r * Math.sin(b), r * Math.sin(a) * Math.cos(b)], i * 3); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.BufferAttribute(p, 3)); const st = new THREE.Points(gg, new THREE.PointsMaterial({ color: new THREE.Color(2, 2, 2.2), size: 0.16, fog: false })); st.layers.set(NOINK); st.userData.sky = true; root.add(st); }
  if (kind === "studyo") { const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 3.7, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.3) })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; root.add(ring); }
  root.add(new THREE.HemisphereLight(e.hemi[0], e.hemi[1], e.hemi[2]));
  const sun = new THREE.DirectionalLight(e.sun[0], e.sun[1]); sun.position.set(...e.sun[2]); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40 }); sun.shadow.bias = -0.0005; root.add(sun);
  if (kind === "studyo") { const sp = new THREE.SpotLight("#ffd9a0", 40, 0, 0.6, 0.5, 2); sp.position.set(0, 7, 2); root.add(sp); }
  return { root, fog: new THREE.Fog(e.fog, 18, 70), bg: new THREE.Color(e.bot) };
};

// ---------------- camera ----------------
export const camFor = (k: Kam | undefined, t: number) => {
  const c = k ?? {}, e = 0.6 * t + 0.4 * smooth(t), T: V3 = c.hedef ?? [0, 1.2, 0], r = 1.8 * (c.r ?? 6), h = c.h ?? 2.2, [a0, a1] = c.aci ?? [-15, 15];
  const tip = c.tip ?? "orbit", fov = c.fov ?? 42;
  const at = (rr: number, hh: number, deg: number): V3 => { const a = (deg * Math.PI) / 180; return [T[0] + rr * Math.sin(a), hh, T[2] + rr * Math.cos(a)]; };
  let pos: V3;
  if (tip === "push") pos = at(r * (1 - 0.3 * e), h - 0.2 * e, a0);
  else if (tip === "dolly") pos = [T[0] - r * 0.6 + r * 1.2 * e, h, T[2] + r];
  else if (tip === "ust") pos = at(r * 0.6, h + r * 0.9 - 0.5 * e, a0 + (a1 - a0) * e);
  else if (tip === "yakin") pos = at(r * 0.55 * (1 - 0.15 * e), h, a0 + (a1 - a0) * e * 0.5);
  else pos = at(r * (1 - 0.08 * e), h, a0 + (a1 - a0) * e);
  const look: V3 = tip === "dolly" ? [T[0] - r * 0.3 + r * 0.6 * e, T[1], T[2]] : T;
  return { pos, look, fov, cInf: c.blur ?? (tip === "yakin" ? 10 : 4), focus: look };
};
