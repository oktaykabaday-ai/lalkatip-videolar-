// KUMARBAZ 3D world (all episodes): the underground gambling room under one lamp, plus small separate sets for the
// other scene types of bolumler.py — stairwell door (kapi), mirror (ayna), mother's room (anne), night street (golge).
// Everything is built in code. Characters are bridge-style flat cartoon cards (toon.ts), yaw-only billboards.
import * as THREE from "three";
import { Pen, bodyFront, Outfit, Expr, INK, townsfolk } from "../bridge/toon";
import { NOINK } from "../bridge/ink";
import {
  feltTex, woodTex, brickTex, cardFaceTex, cardBackTex, chipTopTex, chipSideTex, rnd, CW, CH, CHIP_R, CHIP_H, canvasTex,
} from "./props";
import {
  V3, Plan, TABLE_Y, FELEK, KENAN, LAMP_Y, FLIP_LEN, X0, XM, XA, XS, KENAN_DOOR, camAt, kenanExpr, felekExpr, blinkAt, smooth, clamp01, shotAt,
} from "./story";

const KENAN_FIT: Outfit = { jacket: "#6e4b33", pants: "#38332f", boots: INK, hat: "hair", hair: "#33241b", buttons: "#2a201a", skin: "#f5c9a0" };
const KENAN_WHITE: Outfit = { ...KENAN_FIT, jacket: "#eceae2", buttons: "#c9a23a" };
const KENAN_OLD: Outfit = { ...KENAN_FIT, hair: "#c9c6c0", moustache: "#bdb9b2" };
const FELEK_FIT: Outfit = { jacket: "#eceae2", pants: "#dcd9cf", boots: "#f4f1ea", hat: "hair", hair: "#17141a", moustache: "#17141a", buttons: "#c9a23a", build: "stout", skin: "#f0d2b4" };
const FELEK_SHIRT: Outfit = { ...FELEK_FIT, jacket: "#2d2a33", buttons: "#8a8a8a" };
const ANNE_FIT: Outfit = { jacket: "#7d6a86", pants: "#5a4a5f", boots: "#3a2a2a", hat: "hair", hair: "#d2cec7", skin: "#f2d6c0", dress: "#7a5f80" };
const STRANGER: Outfit = { jacket: "#4a5468", pants: "#2e323c", boots: INK, hat: "hair", hair: "#5a4632", skin: "#ecd0b6" };

const SU = 0.00216; // metres per design unit (same as the bridge cast)
const K = 1.4; // canvas px per design unit
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (1000 / 2 - 975) * -SU, 0); return g; })();
const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const LIGHT = (-95 * Math.PI) / 180;

type Mode = "sit" | "stand" | "stroll";
class Character {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  cache = new Map<string, THREE.CanvasTexture>();
  flat = false;
  constructor(parent: THREE.Object3D, public fit: Outfit, public at: V3, tint: THREE.Color, public seed: number, public dim: number, public mode: Mode = "sit") {
    this.mat = new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, color: tint });
    this.mesh = new THREE.Mesh(BODY, this.mat);
    this.mesh.position.set(...at);
    this.mesh.layers.set(NOINK);
    this.mesh.renderOrder = 1;
    parent.add(this.mesh);
  }
  tex(fit: Outfit, fk: string, expr: Expr, blink: number, phase = 0) {
    const key = `${fk}|${expr}|${blink}|${phase}`;
    let t = this.cache.get(key);
    if (!t) {
      const c = document.createElement("canvas");
      c.width = 600 * K; c.height = 1000 * K;
      const g = c.getContext("2d")!;
      g.setTransform(K, 0, 0, K, 0, 0);
      bodyFront(new Pen(g), fit, { mode: this.mode, expr, blink, light: LIGHT, seed: this.seed, phase });
      if (this.dim > 0) { // the light falls off down the body
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = "source-atop";
        const gr = g.createLinearGradient(0, 0, 0, c.height);
        gr.addColorStop(0, `rgba(8,6,12,${0.15 * this.dim})`); gr.addColorStop(0.45, `rgba(8,6,12,${0.35 * this.dim})`); gr.addColorStop(1, `rgba(8,6,12,${0.85 * this.dim})`);
        g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      }
      t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      this.cache.set(key, t);
    }
    return t;
  }
  pose(f: number, cam: THREE.Vector3, expr: string, fit: Outfit = this.fit, fk = "a", phase = 0) {
    const b = blinkAt(f, this.seed);
    this.mat.map = this.tex(fit, fk, expr as Expr, b >= 1 ? 1 : b > 0 ? 0.5 : 0, phase);
    this.mat.needsUpdate = true;
    if (!this.flat) this.mesh.rotation.y = Math.atan2(cam.x - this.mesh.position.x, cam.z - this.mesh.position.z);
  }
}

type Card = { mesh: THREE.Mesh; base: THREE.Vector3; yaw: number; flip: number };

export class World {
  root = new THREE.Group();
  P: Plan;
  kenan: Character; felek: Character; kenanDoor: Character; felekStand: Character; stranger: Character;
  mirrorKenan: Character; anne: Character; kenanBed: Character; kenanStreet: Character; crowd: Character[] = [];
  crowdBlobs: THREE.Mesh[] = [];
  cards: Card[] = [];
  deckAt = new THREE.Vector3(-0.55, TABLE_Y + 0.045, -0.15);
  bet: THREE.Group; betKind: string;
  dust: THREE.Points; dustBase: Float32Array;
  spot: THREE.SpotLight;
  door: THREE.Group; paper: THREE.Mesh; doorBulb: THREE.MeshBasicMaterial; doorSpot: THREE.SpotLight; inSpot: THREE.SpotLight;
  hand: THREE.Mesh; handTex: Record<string, THREE.CanvasTexture> = {};
  shoes: THREE.Group;
  items: Record<string, THREE.Group> = {};
  flame: THREE.Mesh; candleLight: THREE.PointLight; candleOut: number;

  constructor(P: Plan) {
    this.P = P;
    const R = this.root;
    // ================= the gambling room =================
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: woodTex("#4a2f1e", "#1c110a", 10, [4, 4]) }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; R.add(floor);
    const wallM = lam({ map: brickTex([3, 1.4]) });
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.6), wallM);
      const a = (i * Math.PI) / 2;
      w.position.set(-4.5 * Math.sin(a), 1.8, -4.5 * Math.cos(a)); w.rotation.y = a; R.add(w);
    }
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 9, 24, 1, true, -Math.PI / 2, Math.PI), lam({ map: brickTex([6, 2]), side: THREE.BackSide }));
    vault.rotation.z = Math.PI / 2; vault.scale.set(1, 1, 0.35); vault.position.y = 3.6; R.add(vault);
    const beamM = lam({ color: "#2b1a10" });
    for (const z of [-2.6, 0, 2.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(9, 0.22, 0.22), beamM); b.position.set(0, 3.5, z); R.add(b); }
    const doorM = lam({ map: woodTex("#3b2416", "#140b06", 5, [1, 1]) });
    const rdoor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.08), doorM); rdoor.position.set(-1.6, 1.1, -4.45); R.add(rdoor);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.4, 0.06), lam({ color: "#1a110b" })); frame.position.set(-1.6, 1.2, -4.48); R.add(frame);
    const leak = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.6) }));
    leak.position.set(-1.6, 0.02, -4.40); R.add(leak);
    const barrelM = lam({ map: woodTex("#6b4426", "#24150b", 12, [2, 1]) }), hoopM = lam({ color: "#2a2a2e" });
    const barrel = (x: number, z: number, s = 1) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 18), barrelM); body.position.y = 0.475; g.add(body);
      for (const y of [0.18, 0.77]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.05, 18), hoopM); h.position.y = y; g.add(h); }
      g.position.set(x, 0, z); g.scale.setScalar(s); R.add(g);
    };
    barrel(3.6, -3.6); barrel(2.85, -3.75, 0.9); barrel(-3.7, 3.4); barrel(3.7, 3.3, 1.05);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), lam({ map: woodTex("#7a5432", "#2a180c", 4, [1, 1]) }));
    crate.position.set(-3.6, 0.35, -3.5); crate.rotation.y = 0.4; R.add(crate);
    const shelfM = lam({ color: "#3a2416" });
    for (const y of [1.2, 1.75]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 2.2), shelfM); s.position.set(4.32, y, 0.2); R.add(s);
      for (let i = 0; i < 7; i++) {
        const col = ["#1f4a2a", "#5a2a12", "#2a3a4a", "#4a1a22"][(i + (y > 1.5 ? 1 : 0)) % 4];
        const h = 0.26 + 0.1 * rnd(i + y * 10);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, h, 10), lam({ color: col }));
        b.position.set(4.3, y + 0.025 + h / 2, -0.7 + i * 0.3 + 0.05 * rnd(i * 3 + y)); R.add(b);
      }
    }
    // table
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 64), [lam({ color: "#1a4a2c" }), lam({ map: feltTex() }), lam({ color: "#1a4a2c" })]);
    felt.scale.set(1.1, 1, 0.68); felt.position.y = TABLE_Y - 0.025; felt.receiveShadow = true; R.add(felt);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 12, 72), lam({ map: woodTex("#5b2f1a", "#200f07", 16, [8, 1]) }));
    rail.rotation.x = Math.PI / 2; rail.scale.set(1.1, 0.68, 1); rail.position.y = TABLE_Y + 0.01; rail.castShadow = true; R.add(rail);
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.96, 0.16, 64), lam({ color: "#2a160b" }));
    apron.scale.set(1.1, 1, 0.68); apron.position.y = TABLE_Y - 0.13; R.add(apron);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, TABLE_Y - 0.2, 16), lam({ color: "#2a160b" })); ped.position.y = (TABLE_Y - 0.2) / 2 + 0.06; R.add(ped);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.08, 24), lam({ color: "#2a160b" })); foot.position.y = 0.04; foot.receiveShadow = true; R.add(foot);
    // Felek's armchair, Kenan's chair
    const velvet = lam({ color: "#5c1220" }), dark = lam({ color: "#24120a" });
    const arm = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.7), velvet); seat.position.y = 0.48; arm.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.18), velvet); back.position.set(0, 1.08, -0.3); arm.add(back);
    for (const x of [-0.46, 0.46]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.7), velvet); a.position.set(x, 0.68, 0); arm.add(a); }
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.75), dark); base.position.y = 0.2; arm.add(base);
    arm.position.set(FELEK[0], 0, FELEK[2] - 0.15); R.add(arm);
    const chair = new THREE.Group();
    const cs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.5), dark); cs.position.y = 0.48; chair.add(cs);
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.05), dark); cb.position.set(0, 0.8, 0.24); chair.add(cb);
    for (const [x, z] of [[-0.24, -0.21], [0.24, -0.21], [-0.24, 0.21], [0.24, 0.21]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), dark); l.position.set(x, 0.23, z); chair.add(l); }
    chair.position.set(KENAN[0], 0, KENAN[2] + 0.2); R.add(chair);
    // lamp
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3.6 - LAMP_Y, 6), lam({ color: "#1b1b1b" }));
    chain.position.y = (3.6 + LAMP_Y) / 2; R.add(chain);
    const shadeOut = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.26, 32, 1, true), lam({ color: "#1f3d2a" }));
    shadeOut.position.y = LAMP_Y + 0.08; R.add(shadeOut);
    const shadeIn = new THREE.Mesh(new THREE.ConeGeometry(0.355, 0.255, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.8), side: THREE.BackSide }));
    shadeIn.position.y = LAMP_Y + 0.08; R.add(shadeIn);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.6, 2.6) }));
    bulb.position.y = LAMP_Y - 0.02; bulb.layers.set(NOINK); R.add(bulb);
    this.spot = new THREE.SpotLight("#ffc98a", 11, 0, 0.82, 0.55, 2);
    this.spot.position.set(0, LAMP_Y - 0.03, 0); this.spot.target.position.set(0, 0, 0);
    this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024); this.spot.shadow.bias = -0.0004; this.spot.shadow.camera.near = 0.3; this.spot.shadow.camera.far = 4;
    R.add(this.spot, this.spot.target);
    const bounce = new THREE.PointLight("#5fae74", 0.6, 0, 2); bounce.position.set(0, TABLE_Y + 0.25, 0); R.add(bounce);
    R.add(new THREE.HemisphereLight("#2b3550", "#1a0f0a", 0.35));
    const doorGlow = new THREE.PointLight("#ff9a4a", 1.4, 0, 2); doorGlow.position.set(-1.6, 0.3, -4.1); R.add(doorGlow);
    // chips (Felek's wall)
    const COLS = ["#b3202c", "#1d3f8a", "#17141a", "#e8e2d2"];
    const chipGeo = new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 28);
    const stacks: { x: number; z: number; n: number; c: number }[] = [];
    for (let i = 0; i < 7; i++) stacks.push({ x: -0.42 + i * 0.105 + 0.01 * rnd(i), z: -0.5 + 0.02 * rnd(i * 3), n: 8 + Math.floor(9 * rnd(i * 5)), c: i % 4 });
    for (let i = 0; i < 5; i++) stacks.push({ x: -0.3 + i * 0.12, z: -0.62, n: 5 + Math.floor(7 * rnd(i * 11)), c: (i + 2) % 4 });
    stacks.push({ x: 0.62, z: -0.3, n: 4, c: 0 }, { x: 0.68, z: -0.2, n: 6, c: 1 });
    for (let c = 0; c < 4; c++) {
      const list = stacks.filter((s) => s.c === c), n = list.reduce((a, s) => a + s.n, 0);
      const m = new THREE.InstancedMesh(chipGeo, [lam({ map: chipSideTex(COLS[c]) }), lam({ map: chipTopTex(COLS[c]) }), lam({ color: COLS[c] })], n);
      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1);
      let k = 0;
      for (const s of list) for (let j = 0; j < s.n; j++) {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(k * 3 + c) * 6);
        M.compose(new THREE.Vector3(s.x + 0.004 * (rnd(k + j) - 0.5), TABLE_Y + CHIP_H * (j + 0.5), s.z + 0.004 * (rnd(k * 2 + j) - 0.5)), q, s1);
        m.setMatrixAt(k++, M);
      }
      m.castShadow = true; m.receiveShadow = true; R.add(m);
    }
    // cards of this episode + the deck
    const backM = lam({ map: cardBackTex() }), edgeM = lam({ color: "#f3eee0" });
    const deal = (code: string, x: number, z: number, yaw: number, flip: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.003, CH), [edgeM, edgeM, backM, lam({ map: cardFaceTex(code) }), edgeM, edgeM]);
      mesh.castShadow = true; mesh.visible = false; R.add(mesh);
      this.cards.push({ mesh, base: new THREE.Vector3(x, TABLE_Y + 0.002, z), yaw, flip });
    };
    const row = (n: number, j: number) => (j - (n - 1) / 2) * 0.115;
    P.felekCards.forEach((c, j) => deal(c, row(P.felekCards.length, j), -0.25, Math.PI + 0.12 * (rnd(j) - 0.5), P.flipsF[j]));
    P.kenanCards.forEach((c, j) => deal(c, row(P.kenanCards.length, j), 0.3, 0.12 * (rnd(j + 7) - 0.5), P.flipsK[j]));
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.003, CH), [edgeM, edgeM, backM, backM, edgeM, edgeM]);
      d.position.set(-0.55 + 0.002 * rnd(i), TABLE_Y + 0.0015 + i * 0.003, -0.15); d.rotation.y = 0.5 + 0.03 * rnd(i * 7); d.castShadow = true; R.add(d);
    }
    // the bet Kenan throws (coin / gold coins / a slip with what he bets)
    this.betKind = P.bet?.kind ?? "coin";
    this.bet = new THREE.Group(); this.bet.visible = false; R.add(this.bet);
    const goldM = lam({ color: "#d9a83a", emissive: "#3a2508" });
    if (this.betKind === "slip") {
      const lbl = P.bet!.label;
      const slip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.002, 0.12), [edgeM, edgeM, lam({ map: canvasTex(400, 240, (g) => {
        g.fillStyle = "#efe6cf"; g.fillRect(0, 0, 400, 240); g.strokeStyle = "#7a1420"; g.lineWidth = 8; g.strokeRect(10, 10, 380, 220);
        g.fillStyle = "#7a1420"; g.font = "bold 30px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("SENET", 200, 60);
        g.fillStyle = "#16131a"; g.font = `bold ${lbl.length > 8 ? 44 : 58}px 'DejaVu Serif', serif`; g.fillText(lbl, 200, 150);
        g.font = "italic 26px 'DejaVu Serif', serif"; g.fillText("— Kenan", 300, 210);
      }) }), edgeM, edgeM, edgeM]);
      slip.castShadow = true; this.bet.add(slip);
    } else {
      const n = this.betKind === "gold" ? 9 : 1;
      for (let i = 0; i < n; i++) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.007, 28), goldM);
        c.position.set(i ? 0.09 * (rnd(i) - 0.5) : 0, i ? 0.007 * (i % 3) : 0, i ? 0.09 * (rnd(i * 3) - 0.5) : 0); c.castShadow = true; this.bet.add(c);
      }
    }
    // Kenan's hand on the table (yen) with the trick of the episode
    const handDraw = (hint: string) => canvasTex(800, 520, (g) => {
      g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = "#241726"; g.lineWidth = 12;
      const card = (x: number, y: number, r: number, s: number, col = "#fbf6ea", txt = "A") => {
        g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s);
        g.fillStyle = col; g.lineWidth = 9; g.beginPath(); g.roundRect(-70, -95, 150, 200, 18); g.fill(); g.stroke();
        if (txt) { g.fillStyle = "#16131a"; g.font = "bold 70px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText(txt, -25, -28); }
        g.restore(); g.lineWidth = 12;
      };
      if (hint === "deck") { card(250, 300, 0.15, 1.1, "#7d1420", ""); card(275, 285, 0.05, 1.1, "#1d3f8a", ""); }
      if (hint === "mark") { card(250, 330, 0.1, 1.1, "#7d1420", ""); g.strokeStyle = "#f4efe2"; g.lineWidth = 5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(330 + i * 7, 230 + i * 12); g.lineTo(345 + i * 7, 236 + i * 12); g.stroke(); } g.strokeStyle = "#241726"; g.lineWidth = 12; }
      g.fillStyle = "#6e4b33";
      g.beginPath(); g.moveTo(820, 120); g.lineTo(470, 190); g.quadraticCurveTo(440, 300, 480, 400); g.lineTo(820, 470); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#4e3322"; g.beginPath(); g.moveTo(470, 190); g.quadraticCurveTo(440, 300, 480, 400); g.lineTo(530, 390); g.quadraticCurveTo(495, 300, 520, 200); g.closePath(); g.fill(); g.stroke();
      if (hint === "ace") card(395, 175, -1.15, 0.8);
      if (hint === "open") card(330, 120, -0.3, 1.0);
      g.fillStyle = "#f5c9a0";
      g.beginPath(); g.moveTo(470, 215); g.quadraticCurveTo(330, 200, 210, 230);
      for (let i = 0; i < 4; i++) { const y = 230 + i * 38; g.quadraticCurveTo(110, y + 4, 115, y + 22); g.quadraticCurveTo(120, y + 38, 215, y + 36); }
      g.quadraticCurveTo(330, 390, 475, 385); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(300, 225); g.quadraticCurveTo(240, 150, 200, 165); g.quadraticCurveTo(185, 185, 260, 245); g.fill(); g.stroke();
      if (hint === "ring") { // a mirror ring that shows a card
        g.fillStyle = "#d9a83a"; g.beginPath(); g.ellipse(250, 290, 34, 22, 0.2, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = "#cfe0f0"; g.beginPath(); g.ellipse(250, 290, 22, 13, 0.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#c8222e"; g.font = "bold 20px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("Q", 250, 297);
      }
    });
    for (const h of ["none", "ace", "mark", "ring", "deck", "open"]) this.handTex[h] = handDraw(h);
    this.hand = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshBasicMaterial({ map: this.handTex.none, alphaTest: 0.5, color: new THREE.Color(0.95, 0.85, 0.72) }));
    this.hand.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 + 0.35); this.hand.position.set(0.2, TABLE_Y + 0.012, 0.58);
    this.hand.layers.set(NOINK); this.hand.visible = false; R.add(this.hand);
    // shoes under the table (ipucu 4: the accomplice taps twice)
    this.shoes = new THREE.Group(); this.shoes.visible = false; R.add(this.shoes);
    const shoeM = lam({ color: "#1c1816" });
    for (const [x, z, r] of [[0.12, 0.62, 0.3], [-0.25, 0.1, 2.6]] as const) {
      const s = new THREE.Group();
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.28), shoeM); sole.position.set(0, 0.025, 0.1); s.add(sole);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), shoeM); top.scale.set(1, 0.7, 1.4); top.position.set(0, 0.05, 0.18); s.add(top);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.45, 10), lam({ color: "#38332f" })); leg.position.set(0, 0.27, 0); s.add(leg);
      s.position.set(x, 0, z); s.rotation.y = r; this.shoes.add(s);
    }
    // winnings / items (odul): one group per item, on the table in front of Kenan
    const noteTex = canvasTex(256, 128, (g) => {
      g.fillStyle = "#8fae7a"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#3f5a35"; g.lineWidth = 6; g.strokeRect(8, 8, 240, 112);
      g.fillStyle = "#e9e2c4"; g.fillRect(108, 0, 40, 128); g.fillStyle = "#3f5a35"; g.font = "bold 44px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("₺", 60, 80); g.fillText("₺", 196, 80);
    });
    const it = (name: string) => { const g = new THREE.Group(); g.visible = false; g.position.set(0, TABLE_Y, 0.55); R.add(g); this.items[name] = g; return g; };
    { const g = it("para"); const side = lam({ color: "#d8d3b8" }), top = lam({ map: noteTex });
      for (let i = 0; i < 9; i++) { const h = 0.05 + 0.03 * rnd(i * 5); const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, h, 0.085), [side, side, top, side, side, side]);
        m.position.set(-0.2 + (i % 3) * 0.2, h / 2 + (i >= 6 ? 0.075 : 0), -0.05 + Math.floor((i % 6) / 3) * 0.11); m.rotation.y = 0.2 * (rnd(i * 3) - 0.5); m.castShadow = true; g.add(m); } }
    { const g = it("altin"); const bar = new THREE.BoxGeometry(0.16, 0.05, 0.07);
      for (let i = 0; i < 10; i++) { const lv = i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3, n = [4, 3, 2, 1][lv], j = i - [0, 4, 7, 9][lv];
        const m = new THREE.Mesh(bar, goldM); m.position.set((j - (n - 1) / 2) * 0.17, 0.025 + lv * 0.05, 0); m.castShadow = true; g.add(m); }
      const bag = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), lam({ color: "#6b4a2a" })); bag.scale.set(1, 0.8, 1); bag.position.set(0.45, 0.1, 0.05); g.add(bag); }
    { const g = it("isim"); const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.04), [goldM, goldM, goldM, goldM, lam({ map: canvasTex(512, 134, (c) => {
        c.fillStyle = "#c99a35"; c.fillRect(0, 0, 512, 134); c.strokeStyle = "#5a3d10"; c.lineWidth = 8; c.strokeRect(8, 8, 496, 118);
        c.fillStyle = "#2a1a08"; c.font = "bold 64px 'DejaVu Serif', serif"; c.textAlign = "center"; c.fillText("KENAN BEY", 256, 90); }) }), goldM]);
      plate.position.set(0, 0.07, 0); plate.rotation.x = -0.25; plate.castShadow = true; g.add(plate);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.12), lam({ color: "#2a160b" })); stand.position.y = 0.015; g.add(stand); }
    { const g = it("gul"); const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 6), lam({ color: "#2f6a2a" })); stem.rotation.z = Math.PI / 2; stem.position.set(0.05, 0.02, 0); g.add(stem);
      const red = lam({ color: "#b0182a" });
      for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.04 - i * 0.003, 10, 8), red); p.scale.set(1, 0.7, 1); p.position.set(-0.17 + 0.012 * Math.cos(i * 2.4), 0.035 + i * 0.004, 0.012 * Math.sin(i * 2.4)); g.add(p); }
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lam({ color: "#2f6a2a" })); leaf.scale.set(1.6, 0.3, 0.8); leaf.position.set(0.02, 0.02, 0.03); g.add(leaf); }
    { const g = it("taht"); const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.1, 8, 1, true), new THREE.MeshLambertMaterial({ color: "#d9a83a", emissive: "#3a2508", side: THREE.DoubleSide }));
      crown.position.y = 0.05; g.add(crown); }

    // dust in the light cone
    const N = 110, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const y = TABLE_Y + 0.45 + (LAMP_Y - TABLE_Y - 0.6) * rnd(i * 1.7), r = (0.12 + 0.55 * (LAMP_Y - y) / (LAMP_Y - TABLE_Y)) * Math.sqrt(rnd(i * 2.9)), a = 6.283 * rnd(i * 4.1);
      pos.set([r * Math.cos(a), y, r * Math.sin(a)], i * 3);
    }
    this.dustBase = pos.slice();
    const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: new THREE.Color(1.4, 1.1, 0.75), size: 0.006, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.dust.layers.set(NOINK); R.add(this.dust);

    // ================= stairwell door set (kapi) =================
    const D = new THREE.Group(); D.position.x = X0; R.add(D);
    const cfloor = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), lam({ map: woodTex("#3a3230", "#1a1513", 6, [3, 3]) })); cfloor.rotation.x = -Math.PI / 2; cfloor.position.z = 1; cfloor.receiveShadow = true; D.add(cfloor);
    const cwall = lam({ map: brickTex([1.2, 1.4]) });
    for (const [w, h, x, y] of [[2.6, 3.6, -1.9, 1.8], [2.6, 3.6, 1.9, 1.8], [1.2, 1.4, 0, 2.9]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cwall); m.position.set(x, y, -1); m.receiveShadow = true; D.add(m);
    }
    const side = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.6), lam({ map: brickTex([2.5, 1.4]) })); side.position.set(-3.2, 1.8, 1.8); side.rotation.y = Math.PI / 2; D.add(side);
    const jamb = lam({ color: "#1a110b" });
    for (const [w, h, x, y] of [[0.1, 2.3, -0.62, 1.15], [0.1, 2.3, 0.62, 1.15], [1.34, 0.1, 0, 2.25]] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), jamb); m.position.set(x, y, -0.98); D.add(m);
    }
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.45, 0.16) }));
    glow.position.set(0, 1.15, -1.9); D.add(glow);
    const stepM = lam({ color: "#2a1d16" });
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.3), stepM); st.position.set(0, -0.09 - i * 0.18, -1.15 - i * 0.3); D.add(st); }
    this.door = new THREE.Group(); this.door.position.set(-0.55, 0, -0.97); D.add(this.door);
    const dmesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.18, 0.06), lam({ map: woodTex("#4a2d1b", "#170d07", 5, [1, 1]) }));
    dmesh.position.set(0.55, 1.09, 0); dmesh.castShadow = true; this.door.add(dmesh);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), lam({ color: "#b08a3a" })); knob.position.set(1.0, 1.05, 0.05); this.door.add(knob);
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.46), lam({ map: canvasTex(340, 460, (g) => {
      g.fillStyle = "#efe9d8"; g.fillRect(0, 0, 340, 460);
      g.fillStyle = "#2a2626"; g.font = "bold 46px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("HACİZ", 170, 70);
      g.fillRect(40, 92, 260, 4);
      for (let i = 0; i < 9; i++) g.fillRect(40, 125 + i * 26, 260 * (0.6 + 0.4 * rnd(i)), 7);
      g.save(); g.translate(225, 385); g.rotate(-0.25); g.strokeStyle = "#b0222c"; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 52, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#b0222c"; g.font = "bold 24px 'DejaVu Sans', sans-serif"; g.fillText("İCRA", 0, 9); g.restore();
    }) }));
    this.paper.position.set(0.55, 1.45, 0.035); this.paper.rotation.z = 0.06; this.door.add(this.paper);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 5), lam({ color: "#111" })); cord.position.set(0, 3.15, -0.7); D.add(cord);
    this.doorBulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.2, 1.2) });
    const dbulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), this.doorBulb); dbulb.position.set(0, 2.68, -0.7); dbulb.layers.set(NOINK); D.add(dbulb);
    this.doorSpot = new THREE.SpotLight("#ff8a5a", 12, 0, 1.0, 0.7, 2); this.doorSpot.position.set(0, 2.62, -0.7); this.doorSpot.target.position.set(0.2, 0, 0.2);
    D.add(this.doorSpot, this.doorSpot.target);
    this.inSpot = new THREE.SpotLight("#ff9a50", 0, 0, 0.6, 0.6, 2); this.inSpot.position.set(0, 1.4, -2.2); this.inSpot.target.position.set(0.4, 0.6, 1.5);
    D.add(this.inSpot, this.inSpot.target);

    // ================= mirror set (ayna) =================
    const M = new THREE.Group(); M.position.x = XM; R.add(M);
    const tile = lam({ map: canvasTex(256, 256, (g) => { g.fillStyle = "#3d4a52"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#1e262b"; g.lineWidth = 4; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }, [6, 4]) });
    for (const [w, h, x, y] of [[2.11, 3.5, -1.445, 1.75], [2.11, 3.5, 1.445, 1.75], [0.78, 1.465, 0, 2.7675], [0.78, 0.985, 0, 0.4925]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tile); m.position.set(x, y, -0.1); M.add(m); }
    const behind = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), lam({ map: canvasTex(256, 256, (g) => { g.fillStyle = "#26323a"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#141b20"; g.lineWidth = 4; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }, [4, 4]) }));
    behind.position.set(0, 1.5, -1.6); M.add(behind);
    const mlight2 = new THREE.PointLight("#dfe8f0", 1.6, 0, 2); mlight2.position.set(0, 1.9, -0.9); M.add(mlight2);
    const mf = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), lam({ color: "#2a2826" })); mf.rotation.x = -Math.PI / 2; mf.position.z = 1.5; M.add(mf);
    const frM = lam({ color: "#8a7346" });
    for (const [w, h, x, y] of [[0.9, 0.06, 0, 2.045], [0.9, 0.06, 0, 0.955], [0.06, 1.15, -0.42, 1.5], [0.06, 1.15, 0.42, 1.5]] as const) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), frM); m.position.set(x, y, -0.07); M.add(m); }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.03), new THREE.MeshBasicMaterial({ color: "#1c2a33", transparent: true, opacity: 0.35, depthWrite: false })); glass.position.set(0, 1.5, -0.035); glass.layers.set(NOINK); M.add(glass);
        const sink = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.42), lam({ color: "#e8e6e0" })); sink.position.set(0, 0.85, 0.15); M.add(sink);
    const mlamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 1.8) })); mlamp.position.set(0, 2.15, 0); M.add(mlamp);
    const mlight = new THREE.PointLight("#f2eee0", 2.2, 0, 2); mlight.position.set(0, 2.0, 0.6); M.add(mlight);
    // ================= mother's room (anne) =================
    const A = new THREE.Group(); A.position.x = XA; R.add(A);
    const af = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), lam({ map: woodTex("#5a4030", "#22160e", 8, [3, 3]) })); af.rotation.x = -Math.PI / 2; A.add(af);
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), lam({ color: "#4a4256" })); aw.position.set(0, 1.6, -1.2); A.add(aw);
    const bedF = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 2.1), lam({ color: "#3a2416" })); bedF.position.set(0, 0.2, 0); A.add(bedF);
    const matt = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 2.0), lam({ color: "#e9e4da" })); matt.position.set(0, 0.48, 0); A.add(matt);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.05, 1.25), lam({ color: "#7a3a46" })); blanket.position.set(0, 0.585, 0.35); A.add(blanket);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.32), lam({ color: "#f4f1ea" })); pillow.position.set(0, 0.61, -0.8); A.add(pillow);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 0.08), lam({ color: "#3a2416" })); head.position.set(0, 0.65, -1.05); A.add(head);
    const ns = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.4), lam({ color: "#3a2416" })); ns.position.set(-0.85, 0.275, -0.7); A.add(ns);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 12), lam({ color: "#efe8d6" })); candle.position.set(-0.85, 0.63, -0.7); A.add(candle);
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8) })); this.flame.position.set(-0.85, 0.74, -0.7); this.flame.layers.set(NOINK); A.add(this.flame);
    this.candleLight = new THREE.PointLight("#ffb060", 2.2, 0, 2); this.candleLight.position.set(-0.85, 0.85, -0.6); A.add(this.candleLight);
    const anneLast = [...P.shots].reverse().find((s) => s.tip === "anne" && s.p.son);
    this.candleOut = anneLast ? anneLast.a + Math.round(0.35 * (anneLast.b - anneLast.a)) : 1e9;
    // ================= night street (golge) =================
    const S = new THREE.Group(); S.position.x = XS; R.add(S);
    const cob = lam({ map: canvasTex(256, 256, (g) => { g.fillStyle = "#22252b"; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 40 + 25 * rnd(x * 9 + y); g.fillStyle = `rgb(${v},${v + 3},${v + 8})`; g.beginPath(); g.ellipse(x * 32 + 16 + (y % 2) * 16, y * 32 + 16, 13, 12, 0, 0, Math.PI * 2); g.fill(); } }, [10, 10]) });
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), cob); sf.rotation.x = -Math.PI / 2; S.add(sf);
    for (const z of [-2.2]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), lam({ map: brickTex([5, 2]) })); b.position.set(0, 3, z); S.add(b); }
    const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.95, 0.5) });
    for (let i = 0; i < 6; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), winM); w.position.set(-5 + i * 2.1, 2.6 + (i % 2) * 1.6, -2.18); S.add(w); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 10), lam({ color: "#1b1d20" })); pole.position.set(0.9, 1.6, -0.4); S.add(pole);
    const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), lam({ color: "#1b1d20" })); lampArm.position.set(0.55, 3.15, -0.4); S.add(lampArm);
    const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.2, 1.8) })); lampHead.position.set(0.2, 3.05, -0.4); lampHead.layers.set(NOINK); S.add(lampHead);
    const sl = new THREE.SpotLight("#ffcf8a", 16, 0, 0.75, 0.6, 2); sl.position.set(0.2, 3.0, -0.4); sl.target.position.set(0, 0, 0.2); S.add(sl, sl.target);
    S.add(new THREE.PointLight("#3a5a9a", 1.5, 0, 2).translateY(4).translateZ(3));

    // ================= cast =================
    this.kenan = new Character(R, KENAN_FIT, KENAN, new THREE.Color(1.0, 0.9, 0.78), 3, 0.35);
    this.felek = new Character(R, FELEK_FIT, FELEK, new THREE.Color(0.42, 0.37, 0.34), 7, 0.8);
    this.kenanDoor = new Character(R, KENAN_FIT, KENAN_DOOR, new THREE.Color(0.92, 0.72, 0.62), 3, 0.25, "stand");
    this.felekStand = new Character(R, FELEK_FIT, [0.42, 0, 1.25], new THREE.Color(0.7, 0.64, 0.58), 7, 0.3, "stand");
    this.stranger = new Character(R, STRANGER, KENAN, new THREE.Color(0.95, 0.86, 0.76), 11, 0.35);
    this.mirrorKenan = new Character(R, KENAN_FIT, [XM, 0.55, -0.55], new THREE.Color(0.85, 0.88, 0.92), 3, 0.1, "stand");
    this.mirrorKenan.mesh.scale.setScalar(0.72); // seen in the mirror: head and shoulders fill it
    this.anne = new Character(R, ANNE_FIT, [XA, 0.675, 0.68], new THREE.Color(0.9, 0.78, 0.66), 5, 0.1, "stand");
    this.anne.flat = true; this.anne.mesh.rotation.set(-Math.PI / 2, 0, 0); this.anne.mesh.scale.setScalar(0.9);
    this.kenanBed = new Character(R, KENAN_FIT, [XA + 0.8, 0, -0.2], new THREE.Color(0.9, 0.74, 0.6), 3, 0.3);
    this.kenanStreet = new Character(R, KENAN_FIT, [XS, 0, 0], new THREE.Color(0.95, 0.85, 0.7), 3, 0.2, "stand");
    const blobM = new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.45, depthWrite: false });
    for (let i = 0; i < 7; i++) {
      const c = new Character(R, townsfolk(i), [XS, 0, 0], new THREE.Color(0.8, 0.76, 0.72), 20 + i, 0.25, "stroll");
      this.crowd.push(c);
      const b = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), blobM); b.rotation.x = -Math.PI / 2; b.scale.set(1, 0.45, 1); b.layers.set(NOINK); R.add(b); this.crowdBlobs.push(b);
    }
  }

  /** pose everything for frame f; returns the camera (look target and lens) */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const P = this.P;
    scene.fog = scene.fog ?? new THREE.Fog("#08070a", 3.5, 10);
    scene.background = scene.background ?? new THREE.Color("#060508");
    const s = shotAt(P, f), t = (f - s.a) / Math.max(1, s.b - s.a);
    const c = camAt(P, f);
    // the throne shot looks at the empty armchair
    if (s.tip === "odul" && s.p.esya === "taht") { c.pos = [0.9 - 0.3 * t, 1.5, 0.3]; c.look = [0, 1.0, -1.35]; c.focus = [0, 1.0, -1.35]; }
    cam.position.set(...c.pos); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(...c.look);
    const swapped = f >= P.swap;

    // room characters
    const kFit = swapped ? KENAN_WHITE : KENAN_FIT, kfk = swapped ? "w" : "a";
    const afterCeket = swapped && s.tip !== "ceket";
    this.kenan.mesh.position.set(...(afterCeket ? FELEK : KENAN));
    this.kenan.pose(f, cam.position, kenanExpr(P, f), kFit, kfk);
    this.felek.mesh.visible = !(afterCeket && s.tip !== "felek") && s.tip !== "ceket" && !(s.tip === "odul" && s.p.esya === "taht");
    this.felek.pose(f, cam.position, felekExpr(P, f), swapped ? FELEK_SHIRT : FELEK_FIT, swapped ? "s" : "a");
    this.stranger.mesh.visible = afterCeket && s.tip === "masa";
    if (this.stranger.mesh.visible) this.stranger.pose(f, cam.position, "nervous");
    this.felekStand.mesh.visible = s.tip === "ceket";
    if (s.tip === "ceket") { this.felekStand.pose(f, cam.position, "smile_closed", swapped ? FELEK_SHIRT : FELEK_FIT, swapped ? "s" : "a"); this.felekStand.mesh.position.set(0.42 + 0.6 * smooth((t - 0.6) / 0.4), 0, 1.25 - 1.2 * smooth((t - 0.6) / 0.4)); }
    this.spot.intensity = s.tip === "odul" && s.p.karanlik ? 4.5 : 11;

    // cards: dealt from the deck, flipped in the kartlar shot
    this.cards.forEach((cd, i) => {
      const e = smooth(clamp01((f - cd.flip) / FLIP_LEN)), dl = smooth((f - P.deal - i * 7) / 12);
      cd.mesh.visible = f >= P.deal + i * 7 && !afterCeket;
      cd.mesh.position.lerpVectors(this.deckAt, cd.base, dl); cd.mesh.position.y += 0.07 * Math.sin(Math.PI * e) + 0.0035 * e;
      cd.mesh.rotation.set(0, 0, 0); cd.mesh.rotation.order = "YXZ";
      cd.mesh.rotation.y = cd.yaw + (1 - dl) * 1.2; cd.mesh.rotation.z = Math.PI * e;
    });
    // the bet: thrown from Kenan's hand, lands, settles
    if (!P.bet || f < P.bet.f || afterCeket) this.bet.visible = false;
    else {
      const T0 = P.bet.f, T1 = T0 + 18, T2 = T1 + 36;
      this.bet.visible = true;
      const land = new THREE.Vector3(0.04, TABLE_Y + 0.0035, 0.06), from = new THREE.Vector3(0.2, 1.08, 0.9);
      if (f < T1) {
        const u = (f - T0) / 18;
        this.bet.position.lerpVectors(from, land, u); this.bet.position.y += 0.32 * 4 * u * (1 - u);
        this.bet.rotation.set(u * (this.betKind === "slip" ? 6.28 : 9.5), 0.3, 0);
      } else {
        const u = clamp01((f - T1) / (T2 - T1)), tilt = (this.betKind === "coin" ? 0.55 : 0.12) * Math.pow(1 - u, 1.6), spin = (this.betKind === "coin" ? 14 : 1.5) * Math.sqrt(u);
        this.bet.position.copy(land); this.bet.position.y += Math.sin(tilt) * 0.038;
        this.bet.rotation.set(0, 0, 0); this.bet.rotation.order = "YXZ"; this.bet.rotation.y = spin; this.bet.rotation.x = tilt;
      }
    }
    // yen: Kenan's hand + the trick flash (0.6 s at 40 % of the shot; ipucu 6 = every trick in turn)
    const yen = s.tip === "yen";
    this.hand.visible = yen && s.p.ipucu !== 4;
    this.shoes.visible = yen && s.p.ipucu === 4;
    if (yen) {
      const h0 = s.a + Math.round(0.4 * (s.b - s.a)), on = f >= h0 && f < h0 + (s.p.ipucu === 6 ? 24 : s.p.ipucu === 5 ? 15 : 18);
      const kinds: Record<number, string> = { 1: "ace", 2: "mark", 3: "ring", 5: "deck" };
      let h = "none";
      if (s.p.acik) h = f >= s.a + 0.35 * (s.b - s.a) ? "open" : "ace";
      else if (on) h = s.p.ipucu === 6 ? ["ace", "mark", "ring", "deck"][Math.floor((f - h0) / 6) % 4] : kinds[s.p.ipucu] ?? "ace";
      (this.hand.material as THREE.MeshBasicMaterial).map = this.handTex[h];
      if (s.p.ipucu === 4) { const tap = on ? Math.abs(Math.sin(((f - h0) / 18) * Math.PI * 2)) : 0; (this.shoes.children[1] as THREE.Group).rotation.x = -0.35 * tap; }
    }
    // odul items: pop in for their own shot
    for (const [k, g] of Object.entries(this.items)) {
      const on = s.tip === "odul" && (s.p.esya ?? "para") === k;
      const u = on ? smooth((f - s.a - 8) / 8) : 0;
      g.visible = u > 0; g.scale.setScalar(Math.max(0.001, u * (1 + 0.12 * Math.sin(Math.PI * u))));
      if (k === "taht") g.position.set(0, 1.62, -1.4);
    }
    // door
    const open = s.tip === "kapi" && s.p.acil ? smooth((t - 0.5) / 0.25) : 0;
    this.door.rotation.y = 1.35 * open; this.inSpot.intensity = 9 * open;
    this.paper.visible = !!(s.tip === "kapi" && s.p.kagit);
    const lit = s.tip !== "kapi" || s.p.isik || s.p.kagit ? 1 : 0.45;
    const flick = s.tip === "kapi" && s.k === 2 && (f % 37 < 3 || f % 53 < 2) ? 0.35 : 1;
    this.doorBulb.color.setRGB(5 * flick * lit, 2.2 * flick * lit, 1.2 * flick * lit); this.doorSpot.intensity = 12 * flick * lit;
    this.kenanDoor.pose(f, cam.position, kenanExpr(P, f), kFit, kfk);
    // mirror
    if (s.tip === "ayna") { const old = s.p.yas === "yasli"; this.mirrorKenan.pose(f, cam.position, old ? "nervous" : "grin", old ? KENAN_OLD : kFit, old ? "o" : kfk); this.mirrorKenan.mesh.rotation.y = 0; }
    // mother's room
    if (s.tip === "anne") {
      const son = !!s.p.son;
      this.anne.pose(f, cam.position, son ? "neutral" : "relief", ANNE_FIT, "a");
      this.kenanBed.pose(f, cam.position, "pained", kFit, kfk);
      const out = f >= this.candleOut, fl = 1 + 0.12 * Math.sin(f * 0.9) * Math.sin(f * 0.37);
      this.flame.visible = !out; this.candleLight.intensity = out ? 0 : 2.2 * fl; this.flame.scale.set(1, fl, 1);
    }
    // street
    if (s.tip === "golge") {
      this.kenanStreet.pose(f, cam.position, kenanExpr(P, f), kFit, kfk);
      this.crowd.forEach((c, i) => {
        const vis = !!s.p.kalabalik;
        c.mesh.visible = vis; this.crowdBlobs[i].visible = vis;
        if (!vis) return;
        const dirn = i % 2 ? -1 : 1, sp = 0.035 + 0.008 * rnd(i), lane = (i % 3 - 1) * 0.5 + 0.15 * rnd(i * 5);
        const x = XS + dirn * (-4 + ((f * sp + 9 * rnd(i * 3)) % 8));
        c.mesh.position.set(x, 0, lane + (Math.abs(x - XS) < 0.5 ? 0.6 * Math.sign(lane + 0.01) : 0));
        c.pose(f, cam.position, "neutral", c.fit, "a", Math.floor(((f * sp * 3) % 1) * 8) / 8);
        this.crowdBlobs[i].position.set(c.mesh.position.x, 0.01, c.mesh.position.z);
      });
    }

    const p = this.dust.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const b = this.dustBase, tt = f / 30;
      p.setXYZ(i, b[i * 3] + 0.03 * Math.sin(tt * 0.7 + i), b[i * 3 + 1] + 0.02 * Math.sin(tt * 0.5 + i * 1.3) - 0.01 * tt * rnd(i), b[i * 3 + 2] + 0.03 * Math.cos(tt * 0.6 + i * 0.7));
    }
    p.needsUpdate = true;
    return c;
  }
}
