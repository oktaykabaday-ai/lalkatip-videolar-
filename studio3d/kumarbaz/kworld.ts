// KUMARBAZ – Son El · 3D test (Bölüm 1'den 4 sahne). Loş yeraltı kumar odası: tek lamba altında yeşil çuhalı masa,
// Felek (masanın sahibi) ve Kenan. Köprü projesinin görünüm zinciri (two-tone, ink, lens, bloom, grade) aynen kullanılır;
// dünya ve kamera bu dosyada.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { TONE, CHAR, twoTone, untone } from "../bridge/shade";
import { Actor } from "../bridge/cast";
import { Pen, bodyFront, Outfit, Expr, INK } from "../bridge/toon";
import { NOINK } from "../bridge/ink";

export const FPS = 30;
export const TOTAL = 360;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------------- shots ----------------
export type Shot = { id: number; a: number; b: number };
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: 100 },   // tepeden lambaya, oradan masaya inen kurulum planı
  { id: 2, a: 100, b: 190 }, // Felek yakın plan, sırıtıyor
  { id: 3, a: 190, b: 280 }, // masaya tepeden: kartlar açılıyor K♠K♥ vs A♠A♦
  { id: 4, a: 280, b: 360 }, // Kenan şokta, darbe sarsıntısı
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

const FELEK_P: V3 = [0.05, 0, -1.42];
const KENAN_P: V3 = [-0.55, 0, 1.05];
const TABLE_Y = 0.92;

type Cam = { pos: V3; look: V3; fov: number; roll: number; cInf: number; focus?: V3 };
const KICK = 286;
export const camAt = (f: number): Cam => {
  const s = shotAt(f), u = (f - s.a) / (s.b - s.a);
  if (s.id === 1) {
    const g = glide(u * 1.15);
    return { pos: lerp3([0.2, 3.3, 0.8], [0.3, 1.95, 3.25], g), look: lerp3([0, 2.1, 0], [-0.2, 1.1, -0.25], g), fov: 46 - 2 * u, roll: 0, cInf: 0 };
  }
  if (s.id === 2) {
    const z = 0.18 * u; // sürünen yaklaşma
    return { pos: [0.5, 1.55, 0.4 - z], look: [FELEK_P[0], 1.66, FELEK_P[2]], fov: 38 - 3 * u, roll: 4 * (Math.PI / 180), cInf: 12, focus: [FELEK_P[0], 1.7, FELEK_P[2]] };
  }
  if (s.id === 3) {
    const g = glide(u * 1.4);
    return { pos: lerp3([0.0, 2.1, 1.1], [0.0, 1.9, 0.72], g), look: [0, TABLE_Y, 0.13], fov: 48, roll: -2 * (Math.PI / 180), cInf: 9, focus: [0, TABLE_Y, 0] };
  }
  const k = f >= KICK && f < KICK + 7 ? (f % 2 ? 1 : -1) * 0.05 * (1 - (f - KICK) / 7) : 0;
  return { pos: [-0.3 + k, 1.5 + k * 0.5, -0.55 + 0.15 * u], look: [KENAN_P[0], 1.58, KENAN_P[2]], fov: 38 - 3 * u, roll: -4.5 * (Math.PI / 180), cInf: 13, focus: [KENAN_P[0], 1.72, KENAN_P[2]] };
};

// ---------------- painted textures ----------------
export const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
export const rnd = (k: number) => { const x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); };
export const floorTex = () => canvas(1024, 1024, (g) => {
  g.fillStyle = "#5a3a26"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = ["#5e3d28", "#553722", "#61402a", "#593925"][i % 4]; g.fillRect(0, i * 128, 1024, 124);
    g.fillStyle = "#1e130c"; g.fillRect(0, i * 128 + 124, 1024, 4);
    const off = rnd(i) * 1024; g.fillRect(off, i * 128, 4, 128);
    for (let k = 0; k < 14; k++) { g.strokeStyle = "rgba(40,24,14,.25)"; g.lineWidth = 2; g.beginPath(); const y = i * 128 + 10 + rnd(i * 31 + k) * 100; g.moveTo(0, y); g.bezierCurveTo(300, y + 6, 700, y - 6, 1024, y + 3); g.stroke(); }
  }
}, [3, 3]);
export const wallTex = () => canvas(512, 1024, (g) => {
  g.fillStyle = "#2f4a3e"; g.fillRect(0, 0, 512, 1024);                  // koyu yeşil duvar kâğıdı
  for (let x = 0; x < 512; x += 64) { g.fillStyle = "#2a4237"; g.fillRect(x, 0, 30, 1024); }
  for (let y = 40; y < 640; y += 96) for (let x = 32; x < 512; x += 64) { g.fillStyle = "#3a5a4a"; g.beginPath(); g.arc(x, y + (x % 128 ? 48 : 0), 9, 0, 7); g.fill(); }
  g.fillStyle = "#4a2e20"; g.fillRect(0, 640, 512, 384);                 // lambri
  g.fillStyle = "#3a2318"; for (let x = 0; x < 512; x += 128) g.fillRect(x, 640, 6, 384);
  g.fillStyle = "#1c110b"; g.fillRect(0, 636, 512, 10); g.fillRect(0, 1004, 512, 20);
}, [6, 1]);
export const feltTex = () => canvas(1024, 1024, (g) => {
  const r = g.createRadialGradient(512, 512, 60, 512, 512, 520);
  r.addColorStop(0, "#2f9a5c"); r.addColorStop(0.75, "#237a48"); r.addColorStop(1, "#18573a");
  g.fillStyle = r; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${0.05 * rnd(i)})`; g.fillRect(rnd(i * 3) * 1024, rnd(i * 7) * 1024, 2, 2); }
  g.strokeStyle = "rgba(230,214,160,.55)"; g.lineWidth = 6; g.beginPath(); g.arc(512, 512, 330, 0, 7); g.stroke();
  g.font = "bold 54px serif"; g.fillStyle = "rgba(230,214,160,.5)"; g.textAlign = "center"; g.fillText("SON EL", 512, 540);
});
const SUIT: Record<string, string> = { "♠": "#141414", "♣": "#141414", "♥": "#c8102e", "♦": "#c8102e" };
export const cardTex = (rank: string, suit: string) => canvas(256, 360, (g) => {
  g.fillStyle = "#fbf6ea"; g.beginPath(); g.roundRect(4, 4, 248, 352, 22); g.fill();
  g.lineWidth = 6; g.strokeStyle = "#241726"; g.stroke();
  g.fillStyle = SUIT[suit]; g.font = "bold 64px serif"; g.textAlign = "left"; g.fillText(rank, 22, 74); g.font = "54px serif"; g.fillText(suit, 24, 128);
  g.textAlign = "center"; g.font = "170px serif"; g.fillText(suit, 128, 262);
});
export const backTex = () => canvas(256, 360, (g) => {
  g.fillStyle = "#fbf6ea"; g.beginPath(); g.roundRect(4, 4, 248, 352, 22); g.fill(); g.lineWidth = 6; g.strokeStyle = "#241726"; g.stroke();
  g.fillStyle = "#8e1b24"; g.beginPath(); g.roundRect(22, 22, 212, 316, 12); g.fill();
  g.strokeStyle = "#d8b25a"; g.lineWidth = 3; for (let i = -10; i < 20; i++) { g.beginPath(); g.moveTo(22 + i * 22, 22); g.lineTo(22 + i * 22 + 316, 338); g.stroke(); g.beginPath(); g.moveTo(22 + i * 22 + 316, 22); g.lineTo(22 + i * 22, 338); g.stroke(); }
});

// ---------------- characters ----------------
export const FELEK: Outfit = { jacket: "#22222c", pants: "#17171d", boots: INK, hat: "tophat", moustache: "#1b120e", buttons: "#d4ad52", build: "stout", skin: "#efcfb0" };
export const KENAN: Outfit = { jacket: "#7b4a2c", pants: "#2c3340", boots: "#3a2a20", hat: "hair", hair: "#2a1c14", skin: "#f3c79c" };
export const texCache = new Map<string, THREE.CanvasTexture>();
export const charTex = (o: Outfit, key: string, expr: Expr, blink: number, seed: number) => {
  const k = `${key}|${expr}|${blink.toFixed(2)}`;
  let t = texCache.get(k);
  if (!t) {
    t = canvas(600, 1000, (g) => { bodyFront(new Pen(g), o, { mode: "stand", expr, blink, seed, light: (-150 * Math.PI) / 180 }); });
    texCache.set(k, t);
  }
  return t;
};
export const blinkAt = (f: number, seed: number) => {
  const period = 48 + Math.floor(rnd(seed) * 30), ph = (f + seed * 17) % period;
  return ph < 4 ? [0.5, 1, 1, 0.5][ph] : 0;
};

// ---------------- world ----------------
export const loadLantern = () => new GLTFLoader().loadAsync(staticFile("bridge/kenney/lantern.glb")).then((g) => g.scene).catch(() => null);

export class KWorld {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#ffd9a0", 3.0);
  felek: Actor; kenan: Actor;
  cards: { m: THREE.Mesh; flipAt: number | null }[] = [];
  lamp = new THREE.Group();
  constructor(lantern: THREE.Object3D | null) {
    const lam = (p: THREE.MeshLambertMaterialParameters, lift = 1) => twoTone(new THREE.MeshLambertMaterial(p), lift);
    // oda
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lam({ map: floorTex() }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.root.add(floor);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(9, 4.2, 9), lam({ map: wallTex(), side: THREE.BackSide }, 0.6));
    walls.position.y = 2.1; walls.receiveShadow = true; this.root.add(walls);
    // masa
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.06, 64), [lam({ color: "#4a2a18" }), lam({ map: feltTex() }), lam({ color: "#3a2012" })]);
    felt.position.y = TABLE_Y - 0.03; felt.castShadow = felt.receiveShadow = true; this.root.add(felt);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.055, 12, 64), lam({ color: "#5a321c" }));
    rim.rotation.x = Math.PI / 2; rim.position.y = TABLE_Y; rim.castShadow = true; this.root.add(rim);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, TABLE_Y - 0.06, 24), lam({ color: "#3a2012" }));
    leg.position.y = (TABLE_Y - 0.06) / 2; leg.castShadow = true; this.root.add(leg);
    // fiş yığınları
    const chipCols = ["#c8302c", "#f2ede0", "#1e2a4a", "#d8a830"];
    const chipGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.014, 24);
    const stacks: [number, number, number, number][] = [[-0.55, -0.15, 7, 0], [-0.45, 0.05, 5, 1], [0.5, -0.35, 9, 2], [0.62, -0.18, 6, 3], [0.4, 0.3, 4, 0], [0.3, 0.02, 12, 3]];
    for (const [x, z, n, c] of stacks) for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(chipGeo, lam({ color: chipCols[(c + (i % 3 === 2 ? 1 : 0)) % 4] }));
      m.position.set(x + (rnd(i + x * 10) - 0.5) * 0.006, TABLE_Y + 0.007 + i * 0.0145, z); m.castShadow = true; this.root.add(m);
    }
    // kartlar: Kenan K♠ K♥ (açık), Felek A♠ A♦ (kapalı, sahne 3'te açılır)
    const back = backTex();
    const addCard = (rank: string, suit: string, x: number, z: number, yaw: number, flipAt: number | null) => {
      const g = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.225), lam({ map: cardTex(rank, suit) }, 0.5));
      const bk = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.225), lam({ map: back }, 0.5));
      face.rotation.x = -Math.PI / 2; bk.rotation.x = Math.PI / 2; face.position.y = 0.002; bk.position.y = -0.002;
      g.add(face, bk); g.position.set(x, TABLE_Y + 0.004, z); g.rotation.y = yaw; g.castShadow = true;
      this.root.add(g); this.cards.push({ m: g as unknown as THREE.Mesh, flipAt });
    };
    addCard("K", "♠", -0.2, 0.4, 0.25, null); addCard("K", "♥", -0.01, 0.46, 0.05, null);
    addCard("A", "♠", -0.09, -0.36, 3.1, 214); addCard("A", "♦", 0.1, -0.38, 3.22, 232);
    // lamba: kablo + yeşil abajur + parlayan ampul
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.7, 8), lam({ color: "#1a1a1a" }));
    cord.position.y = 0.85; this.lamp.add(cord);
    const shadeM = lam({ color: "#1f5a3a", side: THREE.DoubleSide });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 48, 1, true), shadeM); shade.castShadow = false; this.lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 5.2, 2.6) }));
    bulb.position.y = -0.1; bulb.layers.set(NOINK); this.lamp.add(bulb);
    this.lamp.position.set(0, 2.4, 0); this.root.add(this.lamp);
    // duvar fenerleri (Kenney CC0)
    if (lantern) for (const [x, z, ry] of [[-4.3, -2.2, Math.PI / 2], [4.3, -1.8, -Math.PI / 2], [-2.4, -4.3, 0]] as V3[]) {
      const l = lantern.clone(true);
      l.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = lam({ color: "#2c2c30" }, 0.4); m.castShadow = true; } });
      l.scale.setScalar(0.9); l.position.set(x, 1.7, z); l.rotation.y = ry; this.root.add(l);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 1.0) }));
      glow.position.set(x, 1.95, z); glow.layers.set(NOINK); this.root.add(glow);
    }
    // ışık: lambadan aşağı inen tek "güneş" (two-tone'un anahtar ışığı) + gölgeler
    this.sun.position.set(0.5, 6.0, 0.9); this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -4; sc.right = sc.top = 4; sc.near = 1; sc.far = 12;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02;
    this.root.add(this.sun, this.sun.target);
    this.felek = new Actor(this.root); this.kenan = new Actor(this.root);
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    // gece içi ton: sıcak lamba ışığı, mor-lacivert gölge
    TONE.uLitCol.value.set(1.75, 1.22, 0.72); TONE.uShadeCol.value.set(0.07, 0.07, 0.15); TONE.uShadeLift.value.set(0.02, 0.025, 0.07);
    TONE.uLambert.value = 0.55; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.25; TONE.uBounce.value.set(0.03, 0.015, 0); TONE.uSat.value = 1.05;
    CHAR.uCharTint.value.set(1.0, 0.84, 0.66); CHAR.uCharShade.value = 0.8; CHAR.uGrad.value = 0.1; CHAR.uBodyGrad.value = 0.25; CHAR.uSideTint.value.set(0.8, 0.76, 0.95);
    scene.background = untone("#0b0a12"); scene.fog = new THREE.Fog(untone("#0b0a12"), 4.5, 11);
    const c = camAt(f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll); cam.fov = c.fov; cam.updateProjectionMatrix();
    // lamba hafifçe sallanır (Kenan şokunda daha çok)
    const sway = 0.035 * Math.sin(f / 22) + (f > KICK ? 0.09 * Math.exp(-(f - KICK) / 40) * Math.sin((f - KICK) / 4) : 0);
    this.lamp.rotation.z = sway;
    // kartlar
    for (const cd of this.cards) {
      if (cd.flipAt === null) continue;
      const u = glide((f - cd.flipAt) / 10);
      cd.m.rotation.z = Math.PI * (1 - u); cd.m.position.y = TABLE_Y + 0.004 + 0.12 * Math.sin(Math.PI * u);
    }
    // karakterler (kameraya dönük billboard)
    const s = shotAt(f);
    const fExpr: Expr = s.id >= 3 ? "laugh" : "grin";
    const kExpr: Expr = f < 230 ? "nervous" : "shock";
    const place = (a: Actor, o: Outfit, key: string, p: V3, expr: Expr, seed: number) => {
      const t = charTex(o, key, expr, blinkAt(f, seed), seed);
      a.mat.map = t; a.dmat.map = t;
      a.mesh.visible = true; a.mesh.position.set(...p);
      a.mesh.rotation.y = Math.atan2(cam.position.x - p[0], cam.position.z - p[2]);
    };
    place(this.felek, FELEK, "felek", FELEK_P, fExpr, 3);
    place(this.kenan, KENAN, "kenan", KENAN_P, kExpr, 7);
    return c;
  }
}
