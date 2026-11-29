// KUMARBAZ · Bölüm 2 "ALTIN" — 3D dünya. Zaman çizelgesi b2.json (sahne, anlatım, kare aralıkları).
// İki set: KUMAR ODASI (orijin) ve SOKAK/KAPI (x = 40). Görünüm zinciri köprü projesinden (two-tone, ink, lens, bloom, grade).
import * as THREE from "three";
import { TONE, CHAR, twoTone, untone } from "../bridge/shade";
import { Actor } from "../bridge/cast";
import { Pen, bodyFront, Outfit, Expr } from "../bridge/toon";
import { NOINK } from "../bridge/ink";
import {
  V3, glide, lerp3, canvas, rnd, floorTex, wallTex, feltTex, cardTex, backTex, FELEK, KENAN, blinkAt,
} from "./kworld";
import TL from "./b2.json";

export type Scene = { type: string; params: Record<string, unknown>; text: string; a: number; b: number; vo: number; vlen: number };
export const SC = TL.scenes as Scene[];
export const TOTAL = TL.total;
export const HOOK = TL.hook as string[];
export const HOOK_END = TL.hookEnd;
export const sceneAt = (f: number) => { const i = SC.findIndex((s) => f >= s.a && f < s.b); return i < 0 ? SC.length - 1 : i; };
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const TABLE_Y = 0.92;
const FELEK_P: V3 = [0.05, 0, -1.42];
const KENAN_P: V3 = [-0.55, 0, 1.05];
const AX = 40; // sokak setinin x'i

type Cam = { pos: V3; look: V3; fov: number; roll: number; cInf: number; focus?: V3; kick?: number };
const deg = Math.PI / 180;

// ---------------- karakter dokuları ----------------
const cache = new Map<string, THREE.CanvasTexture>();
const tex = (o: Outfit, key: string, expr: Expr, blink: number, mode: "stand" | "stroll" = "stand", phase = 0, seed = 1) => {
  const ph = Math.round(phase * 8) / 8, k = `${key}|${expr}|${blink}|${mode}|${ph}`;
  let t = cache.get(k);
  if (!t) { t = canvas(600, 1000, (g) => bodyFront(new Pen(g), o, { mode, phase: ph, expr, blink, seed, light: -150 * deg })); cache.set(k, t); }
  return t;
};
const THUG1: Outfit = { jacket: "#3a3d46", pants: "#22242a", boots: "#1a1a1a", hat: "cap", cap: "#2a2a30", skin: "#e8c09a", moustache: "#2a1d14", build: "stout" };
const THUG2: Outfit = { jacket: "#4a2f2a", pants: "#2a2622", boots: "#1a1a1a", hat: "hair", hair: "#141010", skin: "#d9a77e" };

// ---------------- dokular ----------------
const brickTex = () => canvas(512, 512, (g) => {
  g.fillStyle = "#3a1f1a"; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) {
    const x = c * 64 + (r % 2) * 32, y = r * 32, k = rnd(r * 13 + c);
    g.fillStyle = ["#6a3528", "#5e2f25", "#733c2c", "#552b22"][Math.floor(k * 4)]; g.fillRect(x + 2, y + 2, 60, 28);
  }
}, [4, 2]);
const cobbleTex = () => canvas(512, 512, (g) => {
  g.fillStyle = "#1c1c22"; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 12; r++) for (let c = 0; c < 12; c++) {
    const k = rnd(r * 31 + c); g.fillStyle = ["#3d3e48", "#35363f", "#44454f"][Math.floor(k * 3)];
    g.beginPath(); g.ellipse(c * 44 + (r % 2) * 22 + 22, r * 44 + 22, 19, 17, k, 0, 7); g.fill();
  }
}, [3, 12]);
const handTex = () => canvas(512, 512, (g) => {
  g.lineJoin = "round"; g.lineCap = "round";
  const skin = "#f3c79c", ink = "#241726";
  const draw = (col: string, w: number) => {
    g.strokeStyle = col; g.lineWidth = w;
    for (const [x, y, l] of [[150, 260, 150], [205, 240, 175], [260, 245, 165], [312, 268, 130]] as V3[]) { g.beginPath(); g.moveTo(x, y + 60); g.lineTo(x + 10, y - l + 60); g.stroke(); }
    g.beginPath(); g.moveTo(120, 380); g.lineTo(60, 300); g.stroke();
  };
  draw(ink, 70); draw(skin, 50);
  g.fillStyle = ink; g.beginPath(); g.ellipse(230, 400, 125, 100, 0, 0, 7); g.fill();
  g.fillStyle = skin; g.beginPath(); g.ellipse(230, 400, 113, 88, 0, 0, 7); g.fill();
  g.fillStyle = "#7b4a2c"; g.fillRect(130, 470, 200, 60); // ceket kolu
});
const glintTex = () => canvas(128, 128, (g) => {
  g.translate(64, 64); g.fillStyle = "#fff";
  for (const r of [0, Math.PI / 2]) { g.save(); g.rotate(r); g.beginPath(); g.ellipse(0, 0, 60, 6, 0, 0, 7); g.fill(); g.restore(); }
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 30); rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
});

// ---------------- dünya ----------------
type CardObj = { g: THREE.Group; flipAt: number; set: string };
export class KWorld2 {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#ffd9a0", 3.0);
  felek: Actor; kenan: Actor; thug1: Actor; thug2: Actor;
  lamp = new THREE.Group();
  cards: CardObj[] = [];
  kChips: THREE.Mesh[] = []; kChip0: THREE.Vector3[] = [];
  deck = new THREE.Group(); shuffle: THREE.Group[] = [];
  hand: THREE.Mesh; scratch: THREE.Mesh;
  bag = new THREE.Group(); glints: THREE.Sprite[] = [];
  doorLight: THREE.Mesh; doorGlow: THREE.Sprite;
  constructor(lantern: THREE.Object3D | null) {
    const lam = (p: THREE.MeshLambertMaterialParameters, lift = 1) => twoTone(new THREE.MeshLambertMaterial(p), lift);
    // ===== KUMAR ODASI =====
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lam({ map: floorTex() }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.root.add(floor);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(9, 4.2, 9), lam({ map: wallTex(), side: THREE.BackSide }, 0.6));
    walls.position.y = 2.1; walls.receiveShadow = true; this.root.add(walls);
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.06, 64), [lam({ color: "#4a2a18" }), lam({ map: feltTex() }), lam({ color: "#3a2012" })]);
    felt.position.y = TABLE_Y - 0.03; felt.castShadow = felt.receiveShadow = true; this.root.add(felt);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.055, 12, 64), lam({ color: "#5a321c" }));
    rim.rotation.x = Math.PI / 2; rim.position.y = TABLE_Y; rim.castShadow = true; this.root.add(rim);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, TABLE_Y - 0.06, 24), lam({ color: "#3a2012" }));
    leg.position.y = (TABLE_Y - 0.06) / 2; leg.castShadow = true; this.root.add(leg);
    // fişler: Felek'in (sabit) + Kenan'ın (sahne 3'te ortaya itilir)
    const chipCols = ["#c8302c", "#f2ede0", "#1e2a4a", "#d8a830"];
    const chipGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.014, 24);
    const stack = (x: number, z: number, n: number, c: number, kenan: boolean) => {
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(chipGeo, lam({ color: chipCols[(c + (i % 3 === 2 ? 1 : 0)) % 4] }));
        m.position.set(x, TABLE_Y + 0.007 + i * 0.0145, z); m.castShadow = true; this.root.add(m);
        if (kenan) { this.kChips.push(m); this.kChip0.push(m.position.clone()); }
      }
    };
    stack(0.45, -0.55, 9, 2, false); stack(0.62, -0.38, 7, 3, false); stack(-0.4, -0.6, 6, 0, false);
    stack(-0.45, 0.55, 10, 0, true); stack(-0.25, 0.68, 8, 3, true); stack(-0.62, 0.38, 7, 1, true); stack(-0.05, 0.62, 6, 2, true);
    // deste
    const back = backTex();
    const deckBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.225), [lam({ color: "#efe8d8" }), lam({ color: "#efe8d8" }), lam({ map: back }, 0.5), lam({ color: "#efe8d8" }), lam({ color: "#efe8d8" }), lam({ color: "#efe8d8" })]);
    deckBox.castShadow = true; this.deck.add(deckBox); this.root.add(this.deck);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.225), lam({ map: back, side: THREE.DoubleSide }, 0.5));
      m.rotation.x = -Math.PI / 2; g.add(m); g.visible = false; this.root.add(g); this.shuffle.push(g);
    }
    // el (yen sahnesi) + gizli çizik ipucu
    this.hand = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), new THREE.MeshBasicMaterial({ map: handTex(), transparent: true, alphaTest: 0.4, color: new THREE.Color(0.85, 0.78, 0.7) }));
    this.hand.layers.set(NOINK); this.hand.visible = false; this.root.add(this.hand);
    this.scratch = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.25, 0.2) }));
    this.scratch.layers.set(NOINK); this.scratch.visible = false; this.root.add(this.scratch);
    // kartlar: Felek Q♣ Q♦ Q♠, Kenan 7♥ 7♦ 7♣ 7♠ (kartlar sahnesinde sırayla açılır)
    const kart = SC.find((s) => s.type === "kartlar")!;
    const addCard = (rank: string, suit: string, x: number, z: number, yaw: number, flipAt: number, set: string) => {
      const g = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.225), lam({ map: cardTex(rank, suit) }, 0.5));
      const bk = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.225), lam({ map: back }, 0.5));
      face.rotation.x = -Math.PI / 2; bk.rotation.x = Math.PI / 2; face.position.y = 0.002; bk.position.y = -0.002;
      g.add(face, bk); g.position.set(x, TABLE_Y + 0.004, z); g.rotation.y = yaw; g.visible = false;
      this.root.add(g); this.cards.push({ g, flipAt, set });
    };
    const F = kart.a, sec = 30;
    ["♣", "♦", "♠"].forEach((s, i) => addCard("Q", s, -0.19 + i * 0.19, -0.34, Math.PI + (i - 1) * 0.06, F + 0.5 * sec + i * 9, "q"));
    ["♥", "♦", "♣", "♠"].forEach((s, i) => addCard("7", s, -0.285 + i * 0.19, 0.38, (i - 1.5) * 0.05, F + [4.7, 5.4, 6.1, 7.3][i] * sec, "s"));
    // altın çantası
    const sackPts = [[0, 0], [0.16, 0.01], [0.21, 0.08], [0.22, 0.17], [0.18, 0.26], [0.1, 0.31], [0.08, 0.34], [0.11, 0.38], [0.0, 0.39]].map(([x, y]) => new THREE.Vector2(x, y));
    const sack = new THREE.Mesh(new THREE.LatheGeometry(sackPts, 40), lam({ color: "#8a5a32" }));
    sack.castShadow = true; this.bag.add(sack);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 32), lam({ color: "#d8a830" })); tie.rotation.x = Math.PI / 2; tie.position.y = 0.335; this.bag.add(tie);
    const goldM = lam({ color: "#f0c040" });
    const coinGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.006, 20);
    for (let i = 0; i < 26; i++) {
      const c = new THREE.Mesh(coinGeo, goldM); const a = rnd(i) * 6.28, r = 0.22 + rnd(i + 50) * 0.22;
      c.position.set(Math.cos(a) * r, 0.004 + (i % 4) * 0.006, Math.sin(a) * r * 0.8 + 0.08); c.rotation.set((rnd(i + 9) - 0.5) * 0.5, 0, (rnd(i + 7) - 0.5) * 0.5); c.castShadow = true; this.bag.add(c);
    }
    const gt = glintTex();
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: new THREE.Color(5, 4, 2), transparent: true, depthWrite: false })); s.layers.set(NOINK); this.glints.push(s); this.bag.add(s); }
    this.bag.position.set(-0.05, TABLE_Y, 0.05); this.bag.visible = false; this.root.add(this.bag);
    // lamba
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.7, 8), lam({ color: "#1a1a1a" })); cord.position.y = 0.85; this.lamp.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 48, 1, true), lam({ color: "#1f5a3a", side: THREE.DoubleSide })); this.lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 5.2, 2.6) }));
    bulb.position.y = -0.1; bulb.layers.set(NOINK); this.lamp.add(bulb);
    this.lamp.position.set(0, 2.4, 0); this.root.add(this.lamp);
    const lant = (x: number, y: number, z: number, ry: number) => {
      if (!lantern) return;
      const l = lantern.clone(true);
      l.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = lam({ color: "#2c2c30" }, 0.4); m.castShadow = true; } });
      l.scale.setScalar(0.9); l.position.set(x, y, z); l.rotation.y = ry; this.root.add(l);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 1.0) }));
      glow.position.set(x, y + 0.25, z); glow.layers.set(NOINK); this.root.add(glow);
    };
    lant(-4.3, 1.7, -2.2, Math.PI / 2); lant(4.3, 1.7, -1.8, -Math.PI / 2); lant(-2.4, 1.7, -4.3, 0);
    // ===== SOKAK / KAPI (x = 40) =====
    const street = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 30), lam({ map: cobbleTex() }));
    street.rotation.x = -Math.PI / 2; street.position.set(AX, 0.001, -6); street.receiveShadow = true; this.root.add(street);
    const bt = brickTex();
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 30), lam({ map: bt }, 0.6));
      w.position.set(AX + sx * 2.4, 3, -6); w.receiveShadow = true; this.root.add(w);
    }
    // kapı (sol duvarda, z = 0)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 1.25), lam({ color: "#1c120c" })); frame.position.set(AX - 2.17, 1.17, 0); this.root.add(frame);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.15, 1.0), lam({ color: "#4a2a18" })); door.position.set(AX - 2.1, 1.08, 0); door.castShadow = true; this.root.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), lam({ color: "#d8a830" })); knob.position.set(AX - 2.03, 1.05, 0.38); this.root.add(knob);
    this.doorLight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.15, 0.1) }));
    this.doorLight.position.set(AX - 2.12, 2.5, 0); this.doorLight.layers.set(NOINK); this.root.add(this.doorLight);
    this.doorGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: new THREE.Color(3, 2, 1), transparent: true, depthWrite: false, opacity: 0 }));
    this.doorGlow.position.copy(this.doorLight.position); this.doorGlow.scale.setScalar(0.9); this.doorGlow.layers.set(NOINK); this.root.add(this.doorGlow);
    lant(AX + 2.12, 2.1, -3.5, -Math.PI / 2); lant(AX - 2.12, 2.1, -7, Math.PI / 2); lant(AX + 2.12, 2.1, -11, -Math.PI / 2);
    // ışık
    this.sun.position.set(0.5, 6.0, 0.9); this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -4; sc.right = sc.top = 4; sc.near = 1; sc.far = 14;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02;
    this.root.add(this.sun, this.sun.target);
    this.felek = new Actor(this.root); this.kenan = new Actor(this.root); this.thug1 = new Actor(this.root); this.thug2 = new Actor(this.root);
  }

  camAt(f: number): Cam {
    const i = sceneAt(f), s = SC[i], u = clamp01((f - s.a) / (s.b - s.a)), g = glide(u);
    const fl = SC.filter((x) => x.type === "felek"), fi = fl.indexOf(s);
    const fe: V3 = [FELEK_P[0], 1.7, FELEK_P[2]];
    switch (s.type) {
      case "kapi":
        if (i === 0) return { pos: lerp3([AX + 1.4, 1.5, 5.2], [AX + 0.9, 1.6, 3.2], g), look: [AX - 0.9, 1.45, -0.2], fov: 44, roll: 0, cInf: 0 };
        return { pos: lerp3([AX + 0.2, 1.55, 4.8], [AX + 0.2, 1.55, 3.6], g), look: [AX, 1.35, -3], fov: 42, roll: 0, cInf: 6, focus: [AX, 1.6, 2.2 - 4.0 * (1 - u)] };
      case "felek": {
        const side = [1, -1, 1, 1][fi] ?? 1, near = [0.4, 0.15, 0.55, 0.85][fi] ?? 0.4;
        if (s.params && (s.params as { soz?: string }).soz === "") // deste uzatılıyor: masa üstü iki kişilik
          return { pos: lerp3([-0.15, 1.95, 1.75], [-0.05, 1.8, 1.45], g), look: [0, 1.05, -0.55], fov: 46, roll: 0, cInf: 5, focus: [0, TABLE_Y, -0.1] };
        return { pos: [0.55 * side, 1.5 + (fi === 3 ? -0.1 : 0), 1.25 + near * 0.3 - 0.25 * u], look: [fe[0], 1.42, fe[2]], fov: 40 - 4 * u, roll: side * 4 * deg, cInf: 12, focus: fe };
      }
      case "masa":
        return { pos: lerp3([0.35, 2.5, 1.95], [0.2, 2.25, 1.55], g), look: [-0.1, TABLE_Y, 0.15], fov: 46, roll: -3 * deg, cInf: 6, focus: [-0.1, TABLE_Y, 0.2] };
      case "yen":
        return { pos: lerp3([-0.05, 1.32, 1.2], [-0.12, 1.25, 1.05], g), look: [-0.32, TABLE_Y + 0.03, 0.45], fov: 36, roll: 5 * deg, cInf: 14, focus: [-0.32, TABLE_Y + 0.03, 0.45] };
      case "kartlar": {
        const k = (f - s.a) / 30;
        const kick = SC && [4.7, 5.4, 6.1, 7.3].some((t) => k >= t && k < t + 0.23) ? 1 : 0;
        return { pos: lerp3([0.0, 2.15, 1.05], [0.0, 1.85, 0.62], glide(u * 1.2)), look: [0, TABLE_Y, 0.1], fov: 48, roll: -2 * deg, cInf: 8, focus: [0, TABLE_Y, 0], kick };
      }
      case "odul":
        return { pos: lerp3([0.8, 1.55, 1.45], [0.62, 1.42, 1.12], g), look: [-0.05, TABLE_Y + 0.15, 0.05], fov: 40, roll: 3 * deg, cInf: 10, focus: [-0.05, TABLE_Y + 0.15, 0.05] };
      default: // oylama
        return { pos: [0.3, 1.95, 3.0], look: [-0.1, 1.1, -0.3], fov: 46, roll: 0, cInf: 22 };
    }
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    TONE.uLitCol.value.set(1.75, 1.22, 0.72); TONE.uShadeCol.value.set(0.07, 0.07, 0.15); TONE.uShadeLift.value.set(0.02, 0.025, 0.07);
    TONE.uLambert.value = 0.55; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.25; TONE.uBounce.value.set(0.03, 0.015, 0); TONE.uSat.value = 1.05;
    CHAR.uCharTint.value.set(1.0, 0.84, 0.66); CHAR.uCharShade.value = 0.8; CHAR.uGrad.value = 0.1; CHAR.uBodyGrad.value = 0.25; CHAR.uSideTint.value.set(0.8, 0.76, 0.95);
    scene.background = untone("#0b0a12");
    const i = sceneAt(f), s = SC[i], lt = f - s.a, street = s.type === "kapi";
    scene.fog = new THREE.Fog(untone(street ? "#0d0f1c" : "#0b0a12"), street ? 6 : 4.5, street ? 18 : 11);
    // güneş = sahnedeki anahtar ışık (sokakta ay ışığı gibi soğuk)
    if (street) { this.sun.position.set(AX + 1.5, 7, 2); this.sun.target.position.set(AX, 0, -1); this.sun.color.set("#c8d4ff");
      TONE.uLitCol.value.set(0.95, 1.0, 1.35); TONE.uShadeCol.value.set(0.05, 0.06, 0.13); CHAR.uCharTint.value.set(0.85, 0.9, 1.05); }
    else { this.sun.position.set(0.5, 6, 0.9); this.sun.target.position.set(0, 0, 0); this.sun.color.set("#ffd9a0"); }
    const c = this.camAt(f);
    const kk = c.kick ? (f % 2 ? 1 : -1) * 0.015 : 0;
    cam.position.set(c.pos[0] + kk, c.pos[1] + kk, c.pos[2]); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll); cam.fov = c.fov; cam.updateProjectionMatrix();
    this.lamp.rotation.z = 0.035 * Math.sin(f / 22);
    // kapı ışığı (ilk sahne: yanar)
    const on = i === 0 ? clamp01((lt - 70) / 12) * (lt > 76 && lt < 80 ? 0.3 : 1) : 1;
    (this.doorLight.material as THREE.MeshBasicMaterial).color.setRGB(0.2 + 6 * on, 0.15 + 4.2 * on, 0.1 + 2 * on);
    (this.doorGlow.material as THREE.SpriteMaterial).opacity = on;
    // fişler: masa sahnesinde ortaya itilir
    const masa = SC.find((x) => x.type === "masa")!;
    const push = glide((f - masa.a - 25) / 40);
    this.kChips.forEach((m, k) => { const p0 = this.kChip0[k]; m.position.set(p0.x + (0.3 - p0.x) * push * 0.85, p0.y, p0.z + (0.02 - p0.z) * push * 0.85); });
    // deste: Felek'ten Kenan'a, karıştırma
    const dS = SC.find((x) => x.type === "felek" && (x.params as { soz?: string }).soz === "")!;
    const dg = glide((f - dS.a - 10) / 30);
    this.deck.position.set(-0.05 + -0.27 * dg, TABLE_Y + 0.025, -0.45 + 0.9 * dg);
    const yen = SC.find((x) => x.type === "yen")!;
    const shuffling = f > dS.a + 45 && f < yen.b;
    this.shuffle.forEach((g, k) => {
      g.visible = shuffling && f < yen.a; if (!g.visible) return;
      const ph = ((f - dS.a) / 14 + k / 3) % 1;
      g.position.set(this.deck.position.x + (ph - 0.5) * 0.12, TABLE_Y + 0.06 + 0.12 * Math.sin(Math.PI * ph), this.deck.position.z); g.rotation.z = (ph - 0.5) * 1.2;
    });
    const showDeck = f >= dS.a && f < SC.find((x) => x.type === "kartlar")!.a;
    this.deck.visible = showDeck;
    // el ve çizik (yen)
    this.hand.visible = i === SC.indexOf(yen);
    if (this.hand.visible) {
      const u = (f - yen.a) / (yen.b - yen.a);
      this.hand.position.set(this.deck.position.x - 0.12 + 0.24 * u, TABLE_Y + 0.09, this.deck.position.z + 0.02);
      this.hand.lookAt(cam.position);
    }
    const sf = f - yen.a; this.scratch.visible = sf > 58 && sf < 76;
    this.scratch.position.set(this.deck.position.x + 0.081, TABLE_Y + 0.03, this.deck.position.z - 0.02); this.scratch.rotation.y = Math.PI / 2;
    // kartlar
    const kartIdx = SC.findIndex((x) => x.type === "kartlar");
    for (const cd of this.cards) {
      cd.g.visible = i >= kartIdx && i < SC.length - 1 && !street;
      const u = glide((f - cd.flipAt) / 9);
      cd.g.rotation.z = Math.PI * (1 - u); cd.g.position.y = TABLE_Y + 0.004 + 0.1 * Math.sin(Math.PI * u);
    }
    // altın
    const odulIdx = SC.findIndex((x) => x.type === "odul");
    this.bag.visible = i === odulIdx || (i > odulIdx && !street && SC[i].type !== "oylama");
    if (i === odulIdx) { const d = glide(lt / 14); this.bag.position.y = TABLE_Y + 0.5 * (1 - d); this.bag.scale.setScalar(0.9 + 0.1 * d); }
    this.glints.forEach((g, k) => {
      const ph = (f / 20 + k * 0.37) % 1, a = rnd(k + 3) * 6.28, r = 0.15 + rnd(k + 11) * 0.25;
      g.position.set(Math.cos(a) * r, 0.03 + rnd(k) * 0.3, Math.sin(a) * r * 0.8 + 0.06); g.scale.setScalar(0.09 * Math.sin(Math.PI * ph));
    });
    // karakterler
    const yaw = (a: Actor, p: V3) => { a.mesh.position.set(...p); a.mesh.rotation.y = Math.atan2(cam.position.x - p[0], cam.position.z - p[2]); a.mesh.visible = true; };
    const put = (a: Actor, t: THREE.Texture) => { a.mat.map = t; a.dmat.map = t; };
    [this.felek, this.kenan, this.thug1, this.thug2].forEach((a) => (a.mesh.visible = false));
    if (street) {
      if (i === 0) { put(this.kenan, tex(KENAN, "kenan", lt > 80 ? "nervous" : "neutral", blinkAt(f, 7), "stand", 0, 7)); yaw(this.kenan, [AX - 0.9, 0, 0.9]); }
      else {
        const u = (f - s.a) / (s.b - s.a), kz = -4.5 + 6.2 * u;
        put(this.kenan, tex(KENAN, "kenan", "smile", blinkAt(f, 7), "stroll", (f / 30) % 1, 7)); yaw(this.kenan, [AX - 0.1, 0, kz]);
        const step = glide((kz + 1.6) / 1.4);
        put(this.thug1, tex(THUG1, "t1", step > 0.3 ? "nervous" : "stern", blinkAt(f, 11), "stand", 0, 11)); yaw(this.thug1, [AX - 0.5 - 0.5 * step, 0, -0.6]);
        put(this.thug2, tex(THUG2, "t2", step > 0.3 ? "nervous" : "stern", blinkAt(f, 13), "stand", 0, 13)); yaw(this.thug2, [AX + 0.45 + 0.5 * step, 0, -0.1]);
      }
    } else {
      const fi = SC.filter((x) => x.type === "felek").indexOf(s);
      const fExpr: Expr = s.type === "kartlar" && lt > 4.7 * 30 ? "stern" : fi === 3 ? "stern" : fi === 2 ? "grin" : s.type === "odul" ? "smile_closed" : "smile";
      put(this.felek, tex(FELEK, "felek", fExpr, blinkAt(f, 3), "stand", 0, 3)); yaw(this.felek, FELEK_P);
      const kExpr: Expr = s.type === "masa" ? "stern" : s.type === "kartlar" ? (lt > 7.3 * 30 ? "grin" : "nervous") : "neutral";
      put(this.kenan, tex(KENAN, "kenan", kExpr, blinkAt(f, 7), "stand", 0, 7)); yaw(this.kenan, KENAN_P);
    }
    return c;
  }
}
