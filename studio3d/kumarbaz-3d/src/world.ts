// KUMARBAZ 3D test world: an underground gambling room under one lamp. Everything is built in code (Kenney kits
// were not reachable): brick vault, plank floor, oval green-felt table, chips, cards, the last coin, Felek's
// armchair, Kenan's chair, dust in the light cone. Characters are bridge-style flat cartoon cards (toon.ts).
import * as THREE from "three";
import { Pen, bodyFront, Outfit, Expr, INK } from "../bridge/toon";
import { NOINK } from "../bridge/ink";
import {
  feltTex, woodTex, brickTex, cardFaceTex, cardBackTex, chipTopTex, chipSideTex, rnd, CW, CH, CHIP_R, CHIP_H, canvasTex,
} from "./props";
import {
  V3, TABLE_Y, FELEK, KENAN, LAMP_Y, FLIPS, FLIP_LEN, COIN0, COIN1, COIN2, camAt, kenanExpr, felekExpr, blinkAt, smooth, clamp01,
  DEAL, HINT, DOOR_OPEN, CASH, X0, KENAN_DOOR, shotAt,
} from "./story";

const KENAN_FIT: Outfit = { jacket: "#6e4b33", pants: "#38332f", boots: INK, hat: "hair", hair: "#33241b", buttons: "#2a201a", skin: "#f5c9a0" };
const FELEK_FIT: Outfit = { jacket: "#eceae2", pants: "#dcd9cf", boots: "#f4f1ea", hat: "hair", hair: "#17141a", moustache: "#17141a", buttons: "#c9a23a", build: "stout", skin: "#f0d2b4" };

const SU = 0.00216; // metres per design unit (same as the bridge cast)
const K = 1.4; // canvas px per design unit
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (1000 / 2 - 975) * -SU, 0); return g; })();

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);

class Character {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  cache = new Map<string, THREE.CanvasTexture>();
  constructor(parent: THREE.Object3D, public fit: Outfit, public at: V3, public tint: THREE.Color, public seed: number, public dim: number, public mode: "sit" | "stand" = "sit") {
    this.mat = new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, color: tint });
    this.mesh = new THREE.Mesh(BODY, this.mat);
    this.mesh.position.set(...at);
    this.mesh.layers.set(NOINK);
    this.mesh.renderOrder = 1;
    parent.add(this.mesh);
  }
  tex(expr: Expr, blink: number) {
    const key = `${expr}|${blink}`;
    let t = this.cache.get(key);
    if (!t) {
      const c = document.createElement("canvas");
      c.width = 600 * K; c.height = 1000 * K;
      const g = c.getContext("2d")!;
      g.setTransform(K, 0, 0, K, 0, 0);
      bodyFront(new Pen(g), this.fit, { mode: this.mode, expr, blink, light: (-95 * Math.PI) / 180, seed: this.seed });
      if (this.dim > 0) { // the lamp falls off down his body: darken toward the bottom of the card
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
  pose(f: number, cam: THREE.Vector3, expr: Expr) {
    const b = blinkAt(f, this.seed);
    this.mat.map = this.tex(expr, b >= 1 ? 1 : b > 0 ? 0.5 : 0);
    this.mat.needsUpdate = true;
    this.mesh.rotation.y = Math.atan2(cam.x - this.at[0], cam.z - this.at[2]);
  }
}

type Card = { mesh: THREE.Mesh; base: THREE.Vector3; yaw: number; flip: number };

export class World {
  root = new THREE.Group();
  kenan: Character;
  felek: Character;
  cards: Card[] = [];
  coin: THREE.Mesh;
  dust: THREE.Points;
  dustBase: Float32Array;
  kenanDoor: Character;
  door: THREE.Group;
  doorBulb: THREE.MeshBasicMaterial;
  doorSpot: THREE.SpotLight;
  inSpot: THREE.SpotLight;
  hand: THREE.Mesh;
  handTex: THREE.CanvasTexture[];
  cash: THREE.Group[] = [];
  deckAt = new THREE.Vector3(-0.55, TABLE_Y + 0.045, -0.15);

  constructor() {
    const R = this.root;
    // ---------------- room ----------------
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: woodTex("#4a2f1e", "#1c110a", 10, [4, 4]) }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; R.add(floor);
    const wallM = lam({ map: brickTex([3, 1.4]) });
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.6), wallM);
      const a = (i * Math.PI) / 2;
      w.position.set(-4.5 * Math.sin(a), 1.8, -4.5 * Math.cos(a)); w.rotation.y = a; R.add(w);
    }
    // vaulted ceiling: half cylinder
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 9, 24, 1, true, -Math.PI / 2, Math.PI), lam({ map: brickTex([6, 2]), side: THREE.BackSide }));
    vault.rotation.z = Math.PI / 2; vault.scale.set(1, 1, 0.35); vault.position.y = 3.6; R.add(vault);
    // wooden beams
    const beamM = lam({ color: "#2b1a10" });
    for (const z of [-2.6, 0, 2.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(9, 0.22, 0.22), beamM); b.position.set(0, 3.5, z); R.add(b); }

    // door with warm light leaking under it (the door "that opened by itself")
    const doorM = lam({ map: woodTex("#3b2416", "#140b06", 5, [1, 1]) });
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.08), doorM); door.position.set(-1.6, 1.1, -4.45); R.add(door);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.4, 0.06), lam({ color: "#1a110b" })); frame.position.set(-1.6, 1.2, -4.48); R.add(frame);
    const leak = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.6) }));
    leak.position.set(-1.6, 0.02, -4.40); R.add(leak);

    // barrels and a crate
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
    // shelf with bottles on the right wall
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

    // ---------------- table ----------------
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 64), [lam({ color: "#1a4a2c" }), lam({ map: feltTex() }), lam({ color: "#1a4a2c" })]);
    felt.scale.set(1.1, 1, 0.68); felt.position.y = TABLE_Y - 0.025; felt.receiveShadow = true; R.add(felt);
    const railM = lam({ map: woodTex("#5b2f1a", "#200f07", 16, [8, 1]) });
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 12, 72), railM);
    rail.rotation.x = Math.PI / 2; rail.scale.set(1.1, 0.68, 1); rail.position.y = TABLE_Y + 0.01; rail.castShadow = true; R.add(rail);
    // stretch the rail tube back to round (scale only the ring, not the tube): good enough at this size
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.96, 0.16, 64), lam({ color: "#2a160b" }));
    apron.scale.set(1.1, 1, 0.68); apron.position.y = TABLE_Y - 0.13; R.add(apron);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, TABLE_Y - 0.2, 16), lam({ color: "#2a160b" })); ped.position.y = (TABLE_Y - 0.2) / 2 + 0.06; R.add(ped);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.08, 24), lam({ color: "#2a160b" })); foot.position.y = 0.04; foot.receiveShadow = true; R.add(foot);

    // Felek's high-backed armchair (red velvet) and Kenan's plain chair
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

    // ---------------- lamp ----------------
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3.6 - LAMP_Y, 6), lam({ color: "#1b1b1b" }));
    chain.position.y = (3.6 + LAMP_Y) / 2; R.add(chain);
    const shadeOut = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.26, 32, 1, true), lam({ color: "#1f3d2a", side: THREE.FrontSide }));
    shadeOut.position.y = LAMP_Y + 0.08; R.add(shadeOut);
    const shadeIn = new THREE.Mesh(new THREE.ConeGeometry(0.355, 0.255, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.8), side: THREE.BackSide }));
    shadeIn.position.y = LAMP_Y + 0.08; R.add(shadeIn);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.6, 2.6) }));
    bulb.position.y = LAMP_Y - 0.02; bulb.layers.set(NOINK); R.add(bulb);
    const spot = new THREE.SpotLight("#ffc98a", 11, 0, 0.82, 0.55, 2);
    spot.position.set(0, LAMP_Y - 0.03, 0); spot.target.position.set(0, 0, 0);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004; spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 4;
    R.add(spot, spot.target);
    // a little bounce from the felt + cold room fill + the warm door glow
    const bounce = new THREE.PointLight("#5fae74", 0.6, 0, 2); bounce.position.set(0, TABLE_Y + 0.25, 0); R.add(bounce);
    R.add(new THREE.HemisphereLight("#2b3550", "#1a0f0a", 0.35));
    const doorGlow = new THREE.PointLight("#ff9a4a", 1.4, 0, 2); doorGlow.position.set(-1.6, 0.3, -4.1); R.add(doorGlow);

    // ---------------- chips ----------------
    const COLS = ["#b3202c", "#1d3f8a", "#17141a", "#e8e2d2"];
    const chipGeo = new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 28);
    const stacks: { x: number; z: number; n: number; c: number }[] = [];
    // Felek: a wall of chips; the pot in the middle stays empty until the coin lands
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

    // ---------------- cards ----------------
    const backM = lam({ map: cardBackTex() }), edgeM = lam({ color: "#f3eee0" });
    const deal = (code: string, x: number, z: number, yaw: number, flip: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.003, CH), [edgeM, edgeM, backM, lam({ map: cardFaceTex(code) }), edgeM, edgeM]);
      mesh.castShadow = true;
      const base = new THREE.Vector3(x, TABLE_Y + 0.002, z);
      R.add(mesh);
      this.cards.push({ mesh, base, yaw, flip });
    };
    deal("K♠", -0.065, -0.24, Math.PI + 0.1, FLIPS.felek[0]); deal("K♥", 0.065, -0.24, Math.PI - 0.12, FLIPS.felek[1]);
    deal("A♠", -0.065, 0.3, 0.08, FLIPS.kenan[0]); deal("A♦", 0.065, 0.3, -0.1, FLIPS.kenan[1]);
    // the deck, face down, by Felek's hand
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.003, CH), [edgeM, edgeM, backM, backM, edgeM, edgeM]);
      d.position.set(-0.55 + 0.002 * rnd(i), TABLE_Y + 0.0015 + i * 0.003, -0.15); d.rotation.y = 0.5 + 0.03 * rnd(i * 7); d.castShadow = true; R.add(d);
    }

    // ---------------- the last coin ----------------
    this.coin = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.007, 32), lam({ color: "#d9a83a", emissive: "#3a2508" }));
    this.coin.castShadow = true; R.add(this.coin);

    // ---------------- dust in the light cone ----------------
    const N = 110, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const y = TABLE_Y + 0.45 + (LAMP_Y - TABLE_Y - 0.6) * rnd(i * 1.7), r = (0.12 + 0.55 * (LAMP_Y - y) / (LAMP_Y - TABLE_Y)) * Math.sqrt(rnd(i * 2.9)), a = 6.283 * rnd(i * 4.1);
      pos.set([r * Math.cos(a), y, r * Math.sin(a)], i * 3);
    }
    this.dustBase = pos.slice();
    const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: new THREE.Color(1.4, 1.1, 0.75), size: 0.006, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.dust.layers.set(NOINK); R.add(this.dust);

    // ---------------- Kenan's hand + the hidden ace (yen) ----------------
    const handDraw = (ace: boolean) => canvasTex(800, 520, (g) => {
      g.lineJoin = "round"; g.lineCap = "round";
      // sleeve
      g.fillStyle = "#6e4b33"; g.strokeStyle = "#241726"; g.lineWidth = 12;
      g.beginPath(); g.moveTo(820, 120); g.lineTo(470, 190); g.quadraticCurveTo(440, 300, 480, 400); g.lineTo(820, 470); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#4e3322"; g.beginPath(); g.moveTo(470, 190); g.quadraticCurveTo(440, 300, 480, 400); g.lineTo(530, 390); g.quadraticCurveTo(495, 300, 520, 200); g.closePath(); g.fill(); g.stroke();
      if (ace) { // ace corner peeking out of the cuff
        g.save(); g.translate(395, 175); g.rotate(-1.15); g.scale(0.8, 0.8);
        g.fillStyle = "#fbf6ea"; g.strokeStyle = "#241726"; g.lineWidth = 9;
        g.beginPath(); g.roundRect(-70, -95, 150, 200, 18); g.fill(); g.stroke();
        g.fillStyle = "#16131a"; g.font = "bold 70px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("A", -25, -28);
        g.beginPath(); g.moveTo(-25, -10); g.bezierCurveTo(-55, 20, -40, 45, -25, 30); g.bezierCurveTo(-10, 45, 5, 20, -25, -10); g.fill();
        g.restore();
      }
      // hand, flat and calm
      g.fillStyle = "#f5c9a0";
      g.beginPath(); g.moveTo(470, 215); g.quadraticCurveTo(330, 200, 210, 230);
      for (let i = 0; i < 4; i++) { const y = 230 + i * 38; g.quadraticCurveTo(110, y + 4, 115, y + 22); g.quadraticCurveTo(120, y + 38, 215, y + 36); }
      g.quadraticCurveTo(330, 390, 475, 385); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(300, 225); g.quadraticCurveTo(240, 150, 200, 165); g.quadraticCurveTo(185, 185, 260, 245); g.fill(); g.stroke();
    });
    this.handTex = [handDraw(false), handDraw(true)];
    this.hand = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshBasicMaterial({ map: this.handTex[0], alphaTest: 0.5, color: new THREE.Color(0.95, 0.85, 0.72) }));
    this.hand.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 + 0.35); this.hand.position.set(0.2, TABLE_Y + 0.012, 0.58);
    this.hand.layers.set(NOINK); R.add(this.hand);

    // ---------------- winnings: banknote bricks ----------------
    const noteTex = canvasTex(256, 128, (g) => {
      g.fillStyle = "#8fae7a"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#3f5a35"; g.lineWidth = 6; g.strokeRect(8, 8, 240, 112);
      g.fillStyle = "#e9e2c4"; g.fillRect(108, 0, 40, 128); g.fillStyle = "#3f5a35"; g.font = "bold 44px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("₺", 60, 80); g.fillText("₺", 196, 80);
    });
    const noteSide = lam({ color: "#d8d3b8" }), noteTop = lam({ map: noteTex });
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const h = 0.05 + 0.03 * rnd(i * 5);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, h, 0.085), [noteSide, noteSide, noteTop, noteSide, noteSide, noteSide]); m.position.y = h / 2; m.castShadow = true; g.add(m);
      g.position.set(-0.26 + (i % 3) * 0.2 + 0.03 * rnd(i), TABLE_Y + (i >= 6 ? 0.075 : 0), 0.5 + Math.floor((i % 6) / 3) * 0.11);
      g.rotation.y = 0.2 * (rnd(i * 3) - 0.5); g.visible = false; R.add(g); this.cash.push(g);
    }

    // ---------------- the stairwell door (scenes 1-4), a separate little set at X0 ----------------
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
    // the hidden room beyond: warm red-orange glow, seen only when the door opens
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.45, 0.16) }));
    glow.position.set(0, 1.15, -1.9); D.add(glow);
    const stepM = lam({ color: "#2a1d16" });
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.3), stepM); st.position.set(0, -0.09 - i * 0.18, -1.15 - i * 0.3); D.add(st); }
    this.door = new THREE.Group(); this.door.position.set(-0.55, 0, -0.97); D.add(this.door);
    const dmesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.18, 0.06), lam({ map: woodTex("#4a2d1b", "#170d07", 5, [1, 1]) }));
    dmesh.position.set(0.55, 1.09, 0); dmesh.castShadow = true; this.door.add(dmesh);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), lam({ color: "#b08a3a" })); knob.position.set(1.0, 1.05, 0.05); this.door.add(knob);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.46), lam({ map: canvasTex(340, 460, (g) => {
      g.fillStyle = "#efe9d8"; g.fillRect(0, 0, 340, 460);
      g.fillStyle = "#2a2626"; g.font = "bold 46px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("HACİZ", 170, 70);
      g.fillRect(40, 92, 260, 4);
      for (let i = 0; i < 9; i++) g.fillRect(40, 125 + i * 26, 260 * (0.6 + 0.4 * rnd(i)), 7);
      g.save(); g.translate(225, 385); g.rotate(-0.25); g.strokeStyle = "#b0222c"; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 52, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#b0222c"; g.font = "bold 24px 'DejaVu Sans', sans-serif"; g.fillText("İCRA", 0, 9); g.restore();
    }) }));
    paper.position.set(0.55, 1.45, 0.035); paper.rotation.z = 0.06; this.door.add(paper);
    // bare bulb over the door
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 5), lam({ color: "#111" })); cord.position.set(0, 3.15, -0.7); D.add(cord);
    this.doorBulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.2, 1.2) });
    const dbulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), this.doorBulb); dbulb.position.set(0, 2.68, -0.7); dbulb.layers.set(NOINK); D.add(dbulb);
    this.doorSpot = new THREE.SpotLight("#ff8a5a", 12, 0, 1.0, 0.7, 2); this.doorSpot.position.set(0, 2.62, -0.7); this.doorSpot.target.position.set(0.2, 0, 0.2);
    D.add(this.doorSpot, this.doorSpot.target);
    this.inSpot = new THREE.SpotLight("#ff9a50", 0, 0, 0.6, 0.6, 2); this.inSpot.position.set(0, 1.4, -2.2); this.inSpot.target.position.set(0.4, 0.6, 1.5);
    D.add(this.inSpot, this.inSpot.target);
    this.kenanDoor = new Character(R, KENAN_FIT, KENAN_DOOR, new THREE.Color(0.92, 0.72, 0.62), 3, 0.25, "stand");

    // ---------------- cast ----------------
    this.kenan = new Character(R, KENAN_FIT, KENAN, new THREE.Color(1.0, 0.9, 0.78), 3, 0.35);
    this.felek = new Character(R, FELEK_FIT, FELEK, new THREE.Color(0.42, 0.37, 0.34), 7, 0.8);
  }

  /** pose everything for frame f; returns the camera look target and lens settings */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    scene.fog = scene.fog ?? new THREE.Fog("#08070a", 3.5, 10);
    scene.background = scene.background ?? new THREE.Color("#060508");
    const c = camAt(f);
    cam.position.set(...c.pos); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(...c.look);

    this.kenan.pose(f, cam.position, kenanExpr(f) as Expr);
    this.felek.pose(f, cam.position, felekExpr(f) as Expr);

    this.kenanDoor.pose(f, cam.position, kenanExpr(f) as Expr);
    const od = smooth((f - DOOR_OPEN) / 26);
    this.door.rotation.y = 1.35 * od;
    this.inSpot.intensity = 9 * od;
    const flick = shotAt(f).id === "kapi2" && (f % 37 < 3 || f % 53 < 2) ? 0.35 : 1;
    this.doorBulb.color.setRGB(5 * flick, 2.2 * flick, 1.2 * flick); this.doorSpot.intensity = 12 * flick;

    this.hand.visible = f >= 1040 && f < 1200;
    (this.hand.material as THREE.MeshBasicMaterial).map = this.handTex[f >= HINT[0] && f < HINT[1] ? 1 : 0];
    this.cash.forEach((g, i) => { const u = smooth((f - CASH - i * 3) / 7); g.visible = u > 0; g.scale.setScalar(Math.max(0.001, u * (1 + 0.15 * Math.sin(Math.PI * u)))); });

    this.cards.forEach((cd, i) => {
      const t = clamp01((f - cd.flip) / FLIP_LEN), e = smooth(t);
      const dl = smooth((f - DEAL - i * 7) / 12);
      cd.mesh.visible = f >= DEAL + i * 7;
      cd.mesh.position.lerpVectors(this.deckAt, cd.base, dl); cd.mesh.position.y += 0.07 * Math.sin(Math.PI * e) + 0.0035 * e;
      cd.mesh.rotation.set(0, 0, 0); cd.mesh.rotation.order = "YXZ";
      cd.mesh.rotation.y = cd.yaw + (1 - dl) * 1.2; cd.mesh.rotation.z = Math.PI * e;
    });

    // the coin: flat in Kenan's pocket (hidden) -> arc -> wobble -> rest
    const land = new THREE.Vector3(0.04, TABLE_Y + 0.0035, 0.06);
    if (f < COIN0) this.coin.visible = false;
    else {
      this.coin.visible = true;
      const from = new THREE.Vector3(0.2, 1.08, 0.9);
      if (f < COIN1) {
        const u = (f - COIN0) / (COIN1 - COIN0);
        this.coin.position.lerpVectors(from, land, u); this.coin.position.y += 0.32 * 4 * u * (1 - u);
        this.coin.rotation.set(u * 9.5, 0.3, 0);
      } else {
        const u = clamp01((f - COIN1) / (COIN2 - COIN1)), tilt = 0.55 * Math.pow(1 - u, 1.6), spin = 14 * Math.sqrt(u);
        this.coin.position.copy(land); this.coin.position.y += Math.sin(tilt) * 0.038;
        this.coin.rotation.set(0, 0, 0); this.coin.rotation.order = "YXZ"; this.coin.rotation.y = spin; this.coin.rotation.x = tilt;
      }
    }

    const p = this.dust.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const b = this.dustBase, t = f / 30;
      p.setXYZ(i, b[i * 3] + 0.03 * Math.sin(t * 0.7 + i), b[i * 3 + 1] + 0.02 * Math.sin(t * 0.5 + i * 1.3) - 0.01 * t * rnd(i), b[i * 3 + 2] + 0.03 * Math.cos(t * 0.6 + i * 0.7));
    }
    p.needsUpdate = true;
    return c;
  }
}
