// ELİF – "Sen seç" 3D: night observatory story world. Sets (each at its own x, fog keeps them apart):
//  dis (outside the domed observatory), kubbe (inside: telescope, monitor, trapdoor), bodrum (basement: 1580 star maps,
//  notebook), tunel (stone tunnel with tally marks + "E."), kapi (4-digit code door, "Hatırla.").
// A scene is {set, cam, elif: on|arka|yok, expr, state}; numeric [a,b] state values animate over the scene.
// Elif: yellow jacket, long brown hair, red hair clip (notlar.md KESİN GERÇEKLER).
import * as THREE from "three";
import { Pen, bodyFront, Outfit, Expr, INK } from "../bridge/toon";
import { NOINK } from "../bridge/ink";
import { canvasTex, rnd, woodTex } from "../kumarbaz/props";

export type V3 = [number, number, number];
export type ElifScene = { a: number; b: number; set: string; cam?: string; elif?: "on" | "arka" | "yok"; expr?: string; state?: Record<string, any>; sub?: [string, number][]; clock?: string; card?: "oy" | "soru"; fx?: string };
export type ElifEp = { series: "elif"; label: string; hook: [string, string]; dur: number; scenes: ElifScene[]; vote?: { q: string; a: string; b: string; win: "A" | "B" }; question?: { q: string; a: string; b: string }; gaz?: boolean };

export const SETX: Record<string, number> = { dis: 0, kubbe: 40, bodrum: 80, tunel: 120, kapi: 160 };
const SU = 0.00216, K = 1.4;
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, 475 * SU, 0); return g; })();
const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const val = (v: any, t: number) => (Array.isArray(v) && v.length === 2 && typeof v[0] === "number" ? v[0] + (v[1] - v[0]) * smooth(t) : v);

const ELIF: Outfit = { jacket: "#e8b234", pants: "#2c3352", boots: "#3a2a22", hat: "hair", hair: "#5c3a28", skin: "#f6d3b4", buttons: "#b8862a" };
const HAIR = "#5c3a28", HAIR_D = "#432a1c";

// ---------------- Elif card drawings ----------------
const drawElif = (g: CanvasRenderingContext2D, back: boolean, expr: string, blink: number) => {
  g.lineJoin = "round"; g.lineCap = "round";
  const ink = (w = 9) => { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
  // long hair behind (front view) / over the head (back view)
  const hairPath = () => { g.beginPath(); g.moveTo(170, 250); g.bezierCurveTo(150, 150, 450, 150, 430, 250); g.bezierCurveTo(445, 380, 450, 500, 440, 575); g.quadraticCurveTo(300, 600, 160, 575); g.bezierCurveTo(150, 500, 155, 380, 170, 250); g.closePath(); };
  if (!back) { hairPath(); g.fillStyle = HAIR_D; g.fill(); ink(); }
  if (!back) bodyFront(new Pen(g), ELIF, { mode: "stand", expr: expr as Expr, blink, light: (-95 * Math.PI) / 180, seed: 4 });
  else {
    // legs, jacket from behind, hair, clip
    g.fillStyle = "#2c3352"; for (const x of [262, 338]) { g.beginPath(); g.roundRect(x - 22, 640, 44, 310, 20); g.fill(); ink(8); }
    g.fillStyle = "#3a2a22"; for (const x of [262, 338]) { g.beginPath(); g.ellipse(x, 960, 34, 18, 0, 0, Math.PI * 2); g.fill(); ink(8); }
    g.fillStyle = "#e8b234"; g.beginPath(); g.moveTo(205, 440); g.quadraticCurveTo(300, 400, 395, 440); g.quadraticCurveTo(430, 560, 410, 680); g.quadraticCurveTo(300, 700, 190, 680); g.quadraticCurveTo(170, 560, 205, 440); g.fill(); ink();
    g.strokeStyle = "#b8862a"; g.lineWidth = 6; g.beginPath(); g.moveTo(300, 470); g.lineTo(300, 680); g.stroke();
    g.fillStyle = "#e8b234"; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(300 + s * 95, 450); g.quadraticCurveTo(300 + s * 140, 560, 300 + s * 125, 660); g.lineTo(300 + s * 100, 655); g.quadraticCurveTo(300 + s * 110, 560, 300 + s * 80, 470); g.fill(); ink(8); }
    hairPath(); g.fillStyle = HAIR; g.fill(); ink();
    g.strokeStyle = HAIR_D; g.lineWidth = 5; for (const x of [235, 280, 325, 370]) { g.beginPath(); g.moveTo(x, 230); g.quadraticCurveTo(x + 6, 400, x - 4, 560); g.stroke(); }
  }
  // red hair clip
  g.save(); g.translate(back ? 360 : 372, back ? 255 : 228); g.rotate(-0.45);
  g.fillStyle = "#e0353c"; g.beginPath(); g.roundRect(-30, -11, 60, 22, 10); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.restore();
};

class ElifCard {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; cache = new Map<string, THREE.CanvasTexture>();
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color(0.9, 0.9, 1.0) });
    this.mesh = new THREE.Mesh(BODY, this.mat); this.mesh.layers.set(NOINK); this.mesh.renderOrder = 1; parent.add(this.mesh);
  }
  pose(back: boolean, expr: string, blink: number, cam: THREE.Vector3) {
    const key = `${back}|${expr}|${blink}`;
    let t = this.cache.get(key);
    if (!t) {
      const c = document.createElement("canvas"); c.width = 600 * K; c.height = 1000 * K;
      const g = c.getContext("2d")!; g.setTransform(K, 0, 0, K, 0, 0); drawElif(g, back, expr, blink);
      t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.cache.set(key, t);
    }
    this.mat.map = t; this.mat.needsUpdate = true;
    this.mesh.rotation.y = Math.atan2(cam.x - this.mesh.position.x, cam.z - this.mesh.position.z);
  }
}

// ---------------- textures ----------------
const stoneTex = (rep: [number, number], seed = 1) => canvasTex(512, 512, (g) => {
  g.fillStyle = "#1c2236"; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
    const x = c * 128 + (r % 2 ? 64 : 0) + 10 * (rnd(seed + r * 9 + c) - 0.5), v = rnd(seed + r * 13 + c * 7);
    g.fillStyle = `rgb(${52 + 26 * v | 0},${58 + 26 * v | 0},${84 + 28 * v | 0})`;
    g.beginPath(); g.roundRect(x + 5, r * 64 + 5, 118, 54, 10); g.fill();
  }
}, rep);
const textTex = (w: number, h: number, bg: string, fg: string, lines: string[], font: string, size: number, align: CanvasTextAlign = "center") => canvasTex(w, h, (g) => {
  const bold = /^bold\s+/.test(font), fam = font.replace(/^bold\s+/, ""), mk = (sz: number) => `${bold ? "bold " : ""}${sz}px ${fam}`;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = align; g.textBaseline = "middle";
  g.font = mk(size); const widest = Math.max(...lines.map((l) => g.measureText(l).width), 1);
  if (widest > w * 0.9) { size = Math.floor((size * w * 0.9) / widest); g.font = mk(size); }
  lines.forEach((l, i) => g.fillText(l, align === "center" ? w / 2 : 40, h / 2 + (i - (lines.length - 1) / 2) * size * 1.25));
});
const starMap = (seed: number) => canvasTex(512, 640, (g) => {
  g.fillStyle = "#e9dfc4"; g.fillRect(0, 0, 512, 640); g.strokeStyle = "#7a6a4a"; g.lineWidth = 6; g.strokeRect(12, 12, 488, 616);
  g.strokeStyle = "rgba(60,50,30,0.5)"; g.lineWidth = 2; g.beginPath(); g.arc(256, 290, 210, 0, Math.PI * 2); g.stroke();
  const pts: [number, number][] = [];
  for (let i = 0; i < 40; i++) { const a = rnd(seed + i) * 6.28, r = 200 * Math.sqrt(rnd(seed + i * 3)); const p: [number, number] = [256 + r * Math.cos(a), 290 + r * Math.sin(a)]; pts.push(p); g.fillStyle = "#2a2418"; g.beginPath(); g.arc(p[0], p[1], 2 + 4 * rnd(seed + i * 5), 0, 6.28); g.fill(); }
  g.strokeStyle = "rgba(42,36,24,0.7)"; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(...pts[i]); g.stroke();
  g.fillStyle = "#8a1a22"; g.font = "bold 64px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("1580", 256, 590);
});

type Dyn = Record<string, (t: number, st: Record<string, any>, f: number) => void>;

export class ElifWorld {
  root = new THREE.Group();
  elif: ElifCard;
  dyn: Dyn = {};
  torch: THREE.SpotLight;
  fill: THREE.PointLight;

  constructor() {
    const R = this.root;
    R.add(new THREE.HemisphereLight("#4a5a98", "#0a0c18", 0.9));
    this.fill = new THREE.PointLight("#8a9ad8", 0, 0, 2); R.add(this.fill);
    this.torch = new THREE.SpotLight("#fff1c8", 0, 0, 0.42, 0.5, 2); R.add(this.torch, this.torch.target);
    this.elif = new ElifCard(R);
    // night sky with stars (follows the camera in update)
    const N = 900, sp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const a = rnd(i) * 6.28, b = 0.08 + 1.3 * rnd(i * 3.3), r = 40; sp.set([r * Math.cos(a) * Math.cos(b), r * Math.sin(b), r * Math.sin(a) * Math.cos(b)], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(2, 2, 2.2), size: 0.09, fog: false })); stars.layers.set(NOINK);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.0), fog: false })); moon.position.set(-14, 22, -30); moon.layers.set(NOINK);
    const sky = new THREE.Group(); sky.add(stars, moon); R.add(sky); this.dyn.sky = () => {}; (this as any).sky = sky;

    // ================= dis: the observatory on a hill =================
    const D = new THREE.Group(); R.add(D);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48), lam({ color: "#1a2a2a" })); ground.rotation.x = -Math.PI / 2; D.add(ground);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 14), lam({ color: "#3a3a48" })); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 9); D.add(path);
    const wallM = lam({ color: "#8e97bd" });
    const bld = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 40), wallM); bld.position.y = 1.6; D.add(bld);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.45, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), lam({ color: "#b4bcdc" })); dome.position.y = 3.2; D.add(dome);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.6, 0.2), lam({ color: "#2a3050" })); slit.position.set(0, 4.3, 1.7); slit.rotation.x = -0.75; D.add(slit);
    const ddoor = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.12), lam({ map: woodTex("#6a4428", "#2a180c", 5, [1, 1]) })); ddoor.position.set(0, 1.0, 2.38); D.add(ddoor);
    const winOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 0.7) }), winOff = new THREE.MeshBasicMaterial({ color: "#151a2c" });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), winOn); win.position.set(-1.47, 1.9, 1.97); win.rotation.y = -0.64; D.add(win);
    const winLight = new THREE.PointLight("#ffc060", 2.5, 0, 2); winLight.position.set(-1.8, 1.9, 2.6); D.add(winLight);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.55), lam({ map: textTex(512, 280, "#7a3a2a", "#e8d6b0", ["HOŞ GELDİNİZ"], "bold 'DejaVu Sans', sans-serif", 60) }));
    mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.015, 2.85); D.add(mat);
    const treeM = lam({ color: "#14261f" }), trunkM = lam({ color: "#2a1d16" });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28 + 0.3 * rnd(i), r = 7 + 6 * rnd(i * 5); if (Math.abs(a - 1.57) < 0.35) continue;
      const tr = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 10), treeM); c.position.y = 2.2; tr.add(c);
      const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.8, 8), trunkM); tk.position.y = 0.4; tr.add(tk);
      tr.position.set(r * Math.cos(a), 0, r * Math.sin(a)); tr.scale.setScalar(0.8 + 0.6 * rnd(i * 7)); D.add(tr);
    }
    const moonL = new THREE.DirectionalLight("#9fb4ff", 1.7); moonL.position.set(-8, 12, 6); R.add(moonL);
    this.dyn.dis = (t, st) => { const on = val(st.isik ?? 1, t) > 0.5; win.material = on ? winOn : winOff; winLight.intensity = on ? 2.5 : 0; };

    // ================= kubbe: inside the dome =================
    const Kb = new THREE.Group(); Kb.position.x = SETX.kubbe; R.add(Kb);
    const kfl = new THREE.Mesh(new THREE.CircleGeometry(4, 40), lam({ map: woodTex("#3a3048", "#1a1424", 12, [3, 3]) })); kfl.rotation.x = -Math.PI / 2; Kb.add(kfl);
    const kwall = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 3, 40, 1, true), lam({ color: "#3a4270", side: THREE.BackSide })); kwall.position.y = 1.5; Kb.add(kwall);
    const kdome = new THREE.Mesh(new THREE.SphereGeometry(4, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), lam({ color: "#2c3460", side: THREE.BackSide })); kdome.position.y = 3; Kb.add(kdome);
    for (let i = 0; i < 8; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(3.97, 0.04, 6, 40, Math.PI), lam({ color: "#5a64a0" })); rib.position.y = 3; rib.rotation.y = (i / 8) * Math.PI; Kb.add(rib); }
    const slitIn = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 4.4), new THREE.MeshBasicMaterial({ map: canvasTex(128, 512, (g) => { g.fillStyle = "#0a1230"; g.fillRect(0, 0, 128, 512); for (let i = 0; i < 70; i++) { g.fillStyle = "#e8ecff"; g.fillRect(rnd(i) * 128, rnd(i * 3) * 512, 2, 2); } }) }));
    slitIn.position.set(0, 5.6, -1.6); slitIn.rotation.x = 0.85; Kb.add(slitIn);
    const slitShut = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 4.5), lam({ color: "#2c3460" })); slitShut.position.set(0, 5.58, -1.58); slitShut.rotation.x = 0.85; Kb.add(slitShut);
    const tel = new THREE.Group(); tel.position.set(0.2, 0, -0.6); Kb.add(tel);
    const tpost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 1.3, 14), lam({ color: "#4a5288" })); tpost.position.y = 0.65; tel.add(tpost);
    const tube = new THREE.Group(); tube.position.y = 1.35; tel.add(tube);
    const tbody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 2.2, 24), lam({ color: "#d8dcf0" })); tbody.position.y = 0.6; tube.add(tbody);
    const tcap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.3, 24), lam({ color: "#c4c8e4" })); tcap.position.y = 1.65; tube.add(tcap);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshBasicMaterial({ color: "#0a0c18" })); lens.position.y = 1.81; lens.rotation.x = -Math.PI / 2; tube.add(lens);
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = "#f4f4f4"; g.beginPath(); g.arc(64, 64, 62, 0, 6.28); g.fill(); g.fillStyle = "#5a3a20"; g.beginPath(); g.arc(64, 64, 34, 0, 6.28); g.fill(); g.fillStyle = "#000"; g.beginPath(); g.arc(64, 64, 16, 0, 6.28); g.fill(); }) }));
    eye.position.y = 1.815; eye.rotation.x = -Math.PI / 2; eye.visible = false; tube.add(eye);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.7), lam({ color: "#2a2238" })); desk.position.set(-1.8, 0.78, 0.2); Kb.add(desk);
    for (const [x, z] of [[-2.4, -0.1], [-1.2, -0.1], [-2.4, 0.5], [-1.2, 0.5]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.06), lam({ color: "#2a2238" })); l.position.set(x, 0.39, z); Kb.add(l); }
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.06), lam({ color: "#1a1a24" })); mon.position.set(-1.8, 1.15, 0.0); mon.rotation.y = 0.5; Kb.add(mon);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.52), new THREE.MeshBasicMaterial({ color: "#ffffff" })); screen.position.set(-1.785, 1.15, 0.032); screen.rotation.y = 0.5; Kb.add(screen);
    const scrLight = new THREE.PointLight("#6a8aff", 1.2, 0, 2); scrLight.position.set(-1.5, 1.2, 0.5); Kb.add(scrLight);
    const scrCache = new Map<string, THREE.CanvasTexture>();
    const scrTex = (txt: string) => { let t = scrCache.get(txt); if (!t) { const ls = String(txt).split("|"); t = textTex(820, 520, "#06123a", "#b8c8ff", ls, "bold 'DejaVu Sans', sans-serif", ls.length > 2 ? 72 : 92); scrCache.set(txt, t); } return t; };
    const trap = new THREE.Group(); trap.position.set(1.1, 0.02, 1.1); Kb.add(trap);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: "#030308" })); hole.rotation.x = -Math.PI / 2; hole.position.set(1.55, 0.012, 1.1); Kb.add(hole);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.92), lam({ map: woodTex("#5a4030", "#22160e", 4, [1, 1]) })); lid.position.set(0.46, 0.025, 0); trap.add(lid);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16), lam({ color: "#b08a3a" })); ring.position.set(0.8, 0.055, 0); ring.rotation.x = Math.PI / 2; trap.add(ring);
    const kwin = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, 0.6) })); kwin.position.set(-3.2, 1.9, 2.3); kwin.rotation.y = 2.2; Kb.add(kwin);
    const kLamp = new THREE.PointLight("#ffd080", 3, 0, 2); kLamp.position.set(-2.4, 2.4, 1.6); Kb.add(kLamp);
    const moonBeam = new THREE.SpotLight("#a8b8ff", 0, 0, 0.35, 0.7, 2); moonBeam.position.set(0, 6.5, -2.5); moonBeam.target.position.set(0.2, 1.5, -0.5); Kb.add(moonBeam, moonBeam.target);
    this.dyn.kubbe = (t, st) => {
      const op = val(st.kubbe_acik ?? 0, t); slitShut.visible = op < 0.5; moonBeam.intensity = 25 * op;
      const tilt = val(st.teleskop ?? 0, t); tube.rotation.x = -0.45 + 1.25 * tilt; // 0 = up at the sky, 1 = turned toward the room (Elif)
      eye.visible = !!st.goz;
      screen.material = new THREE.MeshBasicMaterial({ map: scrTex(st.ekran ?? "BAĞLANTI BEKLENİYOR...") });
      trap.rotation.z = 1.9 * val(st.kapak ?? 0, t);
      const lit = val(st.isik ?? 1, t); kLamp.intensity = 3 * lit; (kwin.material as THREE.MeshBasicMaterial).color.setRGB(1.8 * lit + 0.08, 1.4 * lit + 0.1, 0.6 * lit + 0.2);
    };

    // ================= bodrum: basement with the 1580 star maps =================
    const B = new THREE.Group(); B.position.x = SETX.bodrum; R.add(B);
    const bst = stoneTex([3, 1.5], 3);
    const bfl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), lam({ map: stoneTex([4, 4], 7) })); bfl.rotation.x = -Math.PI / 2; B.add(bfl);
    for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), lam({ map: bst })); const a = (i * Math.PI) / 2; w.position.set(-3 * Math.sin(a), 1.5, -3 * Math.cos(a)); w.rotation.y = a; B.add(w); }
    const bceil = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), lam({ color: "#151a2a" })); bceil.rotation.x = Math.PI / 2; bceil.position.y = 3; B.add(bceil);
    const maps: THREE.Mesh[] = [];
    [[-1.6, -2.98, 0], [0, -2.98, 0], [1.6, -2.98, 0], [-2.98, 0.4, Math.PI / 2]].forEach(([x, z, r], i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.2), lam({ map: starMap(10 + i * 7), side: THREE.DoubleSide })); m.position.set(x, 1.65, z); m.rotation.y = r; B.add(m); maps.push(m);
    });
    const tunnelHole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), new THREE.MeshBasicMaterial({ color: "#020205" })); tunnelHole.position.set(1.6, 0.95, -2.97); B.add(tunnelHole);
    const bdesk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.7), lam({ color: "#3a2416" })); bdesk.position.set(0.6, 0.78, 0.6); B.add(bdesk);
    for (const [x, z] of [[0.05, 0.35], [1.15, 0.35], [0.05, 0.85], [1.15, 0.85]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.06), lam({ color: "#3a2416" })); l.position.set(x, 0.39, z); B.add(l); }
    const book = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.38), lam({ color: "#ffffff" })); book.rotation.x = -Math.PI / 2; book.position.set(0.6, 0.825, 0.6); B.add(book);
    const bookCache = new Map<string, THREE.CanvasTexture>();
    const bookTex = (txt: string) => { let t = bookCache.get(txt); if (!t) { t = canvasTex(840, 570, (g) => {
      g.fillStyle = "#efe6cc"; g.fillRect(0, 0, 840, 570); g.fillStyle = "#c9bc98"; g.fillRect(414, 0, 12, 570);
      g.strokeStyle = "rgba(90,110,160,0.35)"; g.lineWidth = 2; for (let y = 60; y < 560; y += 40) { g.beginPath(); g.moveTo(20, y); g.lineTo(400, y); g.moveTo(440, y); g.lineTo(820, y); g.stroke(); }
      g.fillStyle = "#22305a"; g.font = "italic 40px 'DejaVu Serif', serif"; g.textAlign = "left";
      String(txt).split("|").forEach((l, i) => g.fillText(l, 450, 100 + i * 52));
    }); bookCache.set(txt, t); } return t; };
    const stairs = new THREE.Group(); B.add(stairs);
    for (let i = 0; i < 9; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.3), lam({ color: "#4a3424" })); st.position.set(-2.1, 0.3 + i * 0.3, 1.9 - i * 0.28); stairs.add(st); }
    const bLamp = new THREE.PointLight("#ffcc88", 2.2, 0, 2); bLamp.position.set(0.6, 2.2, 0.6); B.add(bLamp);
    const candle = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8) })); candle.position.set(1.1, 0.92, 0.45); candle.layers.set(NOINK); B.add(candle);
    this.dyn.bodrum = (t, st, f) => {
      book.material = lam({ map: bookTex(st.defter ?? "Eğer bunu okuyorsan,|ben başaramadım.|— Elif") });
      book.visible = st.defter !== false;
      const sway = val(st.harita ?? 0, t); maps[2].rotation.z = 0.12 * sway * Math.sin(f * 0.5); maps[2].position.x = 1.6 + 0.0 * sway;
      tunnelHole.visible = sway > 0.5 || !!st.tunel_acik; maps[2].position.y = tunnelHole.visible ? 2.35 : 1.65;
      bLamp.intensity = 2.2 * val(st.isik ?? 1, t);
    };

    // ================= tunel =================
    const T = new THREE.Group(); T.position.x = SETX.tunel; R.add(T);
    const twm = lam({ map: stoneTex([6, 1.5], 11) });
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), twm); w.position.set(sx * 1.2, 1.2, -5); w.rotation.y = -sx * Math.PI / 2; T.add(w); }
    const tc = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 14), lam({ map: stoneTex([2, 6], 12) })); tc.rotation.x = Math.PI / 2; tc.position.set(0, 2.4, -5); T.add(tc);
    const tfl = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 14), lam({ map: stoneTex([2, 8], 13) })); tfl.rotation.x = -Math.PI / 2; tfl.position.z = -5; T.add(tfl);
    const notchCache = new Map<number, THREE.CanvasTexture>();
    const notchTex = (n: number) => { let t = notchCache.get(n); if (!t) { t = canvasTex(1024, 256, (g) => {
      g.clearRect(0, 0, 1024, 256); g.strokeStyle = "#0c0e18"; g.lineWidth = 9; g.lineCap = "round";
      for (let i = 0; i < n; i++) { const grp = Math.floor(i / 5), k = i % 5, x = 60 + grp * 150 + k * 24;
        g.beginPath(); if (k === 4) { g.moveTo(x - 100, 60); g.lineTo(x + 4, 190); } else { g.moveTo(x, 60); g.lineTo(x + 4, 190); } g.stroke(); }
      g.fillStyle = "#0c0e18"; g.font = "bold 120px 'DejaVu Serif', serif"; g.fillText("E.", 820, 175);
    }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; notchCache.set(n, t); } return t; };
    const notches = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshLambertMaterial({ transparent: true, map: notchTex(9), depthWrite: false }));
    notches.position.set(-1.18, 1.25, -2.5); notches.rotation.y = Math.PI / 2; T.add(notches);
    const endWall = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), lam({ map: stoneTex([2, 2], 17) })); endWall.position.set(0, 0.8, -11.5); T.add(endWall);
    this.dyn.tunel = (t, st) => { notches.material.map = notchTex(Math.round(val(st.centik ?? 9, t))); notches.material.needsUpdate = true; };

    // ================= kapi: the code door =================
    const C = new THREE.Group(); C.position.x = SETX.kapi; R.add(C);
    const cst = lam({ map: stoneTex([2, 1.6], 19) });
    for (const [w, h, x, y] of [[1.6, 3.2, -1.25, 1.6], [1.6, 3.2, 1.25, 1.6], [0.9, 1.0, 0, 2.7]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cst); m.position.set(x, y, 0); C.add(m); }
    const cfl = new THREE.Mesh(new THREE.PlaneGeometry(4, 5), lam({ map: stoneTex([3, 3], 23) })); cfl.rotation.x = -Math.PI / 2; cfl.position.z = 1.8; C.add(cfl);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.2), cst); w.position.set(s * 1.6, 1.6, 2.5); w.rotation.y = -s * Math.PI / 2; C.add(w); }
    const cdoor = new THREE.Group(); cdoor.position.set(-0.45, 0, 0.02); C.add(cdoor);
    const cdm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.08), lam({ color: "#4a5270" })); cdm.position.set(0.45, 1.1, 0); cdoor.add(cdm);
    for (const y of [0.5, 1.1, 1.7]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.1), lam({ color: "#2a3048" })); r.position.set(0.45, y, 0.01); cdoor.add(r); }
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.04), lam({ color: "#14182a" })); pad.position.set(0.72, 1.25, 0.06); cdoor.add(pad);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), new THREE.MeshBasicMaterial({ color: "#ffffff" })); disp.position.set(0.72, 1.25, 0.082); disp.layers.set(NOINK); cdoor.add(disp);
    const dispCache = new Map<string, THREE.CanvasTexture>();
    const dispTex = (code: string, ok: boolean) => { const k = code + ok; let t = dispCache.get(k); if (!t) { t = textTex(280, 140, "#050a08", ok ? "#5aff8a" : "#ff6a5a", [code.split("").join(" ")], "bold 'DejaVu Sans Mono', monospace", 72); dispCache.set(k, t); } return t; };
    const carve = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.25), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(512, 140, (g) => { g.fillStyle = "#0c0e18"; g.font = "italic bold 84px 'DejaVu Serif', serif"; g.textAlign = "center"; g.fillText("Hatırla.", 256, 100); }) }));
    carve.position.set(0, 2.5, 0.01); C.add(carve);
    const beyond = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.55) })); beyond.position.set(0, 1.1, -0.6); C.add(beyond);
    const cLamp = new THREE.PointLight("#ffd090", 0, 0, 2); cLamp.position.set(0, 1.4, -0.3); C.add(cLamp);
    this.dyn.kapi = (t, st) => {
      const full = String(st.kod ?? "????"), typed = st.yaz ? Math.min(4, Math.floor(t * 6)) : 4;
      const shown = full.slice(0, typed) + "????".slice(typed);
      disp.material = new THREE.MeshBasicMaterial({ map: dispTex(shown, !!st.ok && typed === 4 && t > 0.7) });
      const op = val(st.acik ?? 0, t); cdoor.rotation.y = -1.4 * op; cLamp.intensity = 6 * op;
    };
  }

  /** set the scene for frame f; returns the camera */
  update(ep: ElifEp, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const s = ep.scenes.find((x) => f >= x.a * 30 && f < x.b * 30) ?? ep.scenes[ep.scenes.length - 1];
    const t = (f - s.a * 30) / Math.max(1, (s.b - s.a) * 30), st = s.state ?? {};
    scene.fog = scene.fog ?? new THREE.Fog("#070a18", 6, 30);
    scene.background = scene.background ?? new THREE.Color("#070a18");
    const set = s.set in SETX ? s.set : "dis";
    for (const k of Object.keys(SETX)) this.dyn[k]?.(t, k === set ? st : {}, f);
    this.dyn[set]?.(t, st, f);
    const c = camFor(set, s.cam ?? "genis", t, st);
    cam.position.set(...c.pos); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(...c.look);
    (this as any).sky.position.copy(cam.position);
    (this as any).sky.visible = set === "dis";
    // Elif
    const ep0 = ELIF_AT[set], ex = val(st.elif_z ?? 0, t);
    this.elif.mesh.visible = (s.elif ?? "yok") !== "yok";
    this.elif.mesh.position.set(ep0[0] + (st.elif_x ?? 0), ep0[1], ep0[2] + ex);
    const b = blink(f);
    this.elif.pose(s.elif === "arka", s.expr ?? "neutral", b, cam.position);
    // flashlight in the dark sets
    const dark = set === "tunel" || set === "kapi" || (set === "bodrum" && val(st.isik ?? 1, t) < 0.5);
    this.torch.intensity = dark ? 30 : 0;
    this.fill.intensity = dark ? 1.2 : 0; this.fill.position.set(cam.position.x, cam.position.y + 0.3, cam.position.z + 0.3);
    this.torch.position.set(this.elif.mesh.position.x + 0.25, 1.3, this.elif.mesh.position.z - 0.1);
    this.torch.target.position.set(c.look[0], c.look[1] * 0.7, c.look[2] - 1.5);
    return c;
  }
}

const ELIF_AT: Record<string, V3> = { dis: [0.6, 0, 3.4], kubbe: [SETX.kubbe + 0.9, 0, 0.9], bodrum: [SETX.bodrum - 0.5, 0, 0.9], tunel: [SETX.tunel + 0.2, 0, -1.5], kapi: [SETX.kapi - 0.55, 0, 1.4] };
const blink = (f: number) => { const gaps = [47, 63, 31, 55, 70, 39]; let t = 20; for (let i = 0; t < f + 4; i++) { if (f >= t && f < t + 4) return f - t === 0 || f - t === 3 ? 0.5 : 1; t += gaps[i % gaps.length]; } return 0; };

type Cam = { pos: V3; look: V3; fov: number; cInf: number; focus?: V3 };
const lv = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** camera presets per set: genis (wide), yakin (closer), elif (on Elif), detay (the prop), ust (from above / behind) */
export const camFor = (set: string, c: string, t: number, st: Record<string, any>): Cam => {
  const e = 0.65 * t + 0.35 * smooth(t), X = SETX[set] ?? 0, P = (x: number, y: number, z: number): V3 => [X + x, y, z];
  const E = ELIF_AT[set] ?? [0, 0, 0];
  const C: Record<string, Record<string, Cam & { to?: V3 }>> = {
    dis: {
      genis: { pos: P(2.6, 1.9, 12), to: P(2.0, 1.8, 9.8), look: P(0, 2.4, 0), fov: 42, cInf: 0 },
      yakin: { pos: P(2.2, 1.6, 6.2), to: P(1.6, 1.55, 5.2), look: P(0, 1.4, 2.2), fov: 40, cInf: 4, focus: P(0, 1.4, 2.4) },
      elif: { pos: P(1.1, 1.45, 5.0), to: P(0.9, 1.42, 4.5), look: [E[0], 1.3, E[2]], fov: 38, cInf: 10, focus: [E[0], 1.4, E[2]] },
      detay: { pos: P(0.34, 1.74, 4.4), to: P(0.2, 1.54, 3.86), look: P(0, 0.05, 2.85), fov: 38, cInf: 8, focus: P(0, 0.05, 2.85) },
      ust: { pos: P(-3.5, 1.4, 6.5), to: P(-2.8, 1.5, 5.6), look: P(-1.45, 1.9, 1.9), fov: 36, cInf: 4, focus: P(-1.45, 1.9, 1.9) }, // the window
    },
    kubbe: {
      genis: { pos: P(2.2, 1.7, 3.2), to: P(1.8, 1.65, 2.7), look: P(-0.2, 1.8, -0.8), fov: 48, cInf: 0 },
      yakin: { pos: P(1.6, 1.55, 2.0), to: P(1.3, 1.5, 1.6), look: P(0.1, 2.0, -0.6), fov: 44, cInf: 6, focus: P(0.2, 2.0, -0.6) },
      elif: { pos: P(-0.4, 1.5, 2.4), to: P(-0.2, 1.48, 2.05), look: [E[0], 1.35, E[2]], fov: 38, cInf: 10, focus: [E[0], 1.4, E[2]] },
      detay: { pos: P(-0.85, 1.28, 1.71), to: P(-1.08, 1.21, 1.29), look: P(-1.8, 1.15, 0.0), fov: 40, cInf: 8, focus: P(-1.8, 1.15, 0) }, // monitor
      ust: { pos: P(2.3, 2.4, 2.6), to: P(2.0, 2.2, 2.3), look: P(1.4, 0.0, 1.1), fov: 42, cInf: 4, focus: P(1.5, 0, 1.1) }, // trapdoor
      goz: { pos: P(0.25, 1.5, 0.75), to: P(0.22, 1.5, 0.6), look: P(0.2, 2.2, -0.2), fov: 34, cInf: 10, focus: P(0.2, 2.2, -0.2) }, // into the telescope
    },
    bodrum: {
      genis: { pos: P(2.3, 1.8, 2.5), to: P(1.9, 1.7, 2.1), look: P(-0.3, 1.3, -2), fov: 48, cInf: 0 },
      yakin: { pos: P(0.2, 1.6, 0.2), to: P(0.4, 1.6, -0.6), look: P(0.4, 1.65, -3), fov: 42, cInf: 6, focus: P(0, 1.65, -2.98) }, // maps
      elif: { pos: P(0.6, 1.5, 2.6), to: P(0.4, 1.48, 2.2), look: [E[0], 1.35, E[2]], fov: 38, cInf: 10, focus: [E[0], 1.4, E[2]] },
      detay: { pos: P(0.6, 1.55, 1.15), to: P(0.6, 1.4, 0.95), look: P(0.6, 0.83, 0.6), fov: 38, cInf: 8, focus: P(0.6, 0.83, 0.6) }, // notebook
      ust: { pos: P(-1.4, 1.0, 0.8), to: P(-1.6, 1.1, 1.0), look: P(-2.1, 2.9, 0.3), fov: 46, cInf: 4 }, // up the stairs
    },
    tunel: {
      genis: { pos: P(0.3, 1.45, 1.5), to: P(0.2, 1.4, 0.2), look: P(0, 1.1, -8), fov: 46, cInf: 0 },
      yakin: { pos: P(0.7, 1.4, 0.4), to: P(0.5, 1.35, -0.2), look: P(-1.12, 1.25, -2.5), fov: 40, cInf: 8, focus: P(-1.1, 1.25, -2.5) }, // notches
      elif: { pos: P(0.4, 1.45, 0.2), to: P(0.3, 1.42, -0.2), look: [E[0], 1.3, E[2]], fov: 38, cInf: 10, focus: [E[0], 1.4, E[2]] },
      detay: { pos: P(-0.5, 1.3, -1.6), to: P(-0.7, 1.28, -2.0), look: P(-1.12, 1.25, -2.9), fov: 34, cInf: 8, focus: P(-1.1, 1.25, -2.9) },
      ust: { pos: P(0, 2.0, -4), to: P(0, 1.9, -6), look: P(0, 0.8, -11.5), fov: 44, cInf: 0 },
    },
    kapi: {
      genis: { pos: P(0.2, 1.5, 4.0), to: P(0.1, 1.45, 3.2), look: P(0, 1.4, 0), fov: 44, cInf: 0 },
      yakin: { pos: P(0.5, 1.45, 1.6), to: P(0.4, 1.4, 1.25), look: P(0.1, 1.5, 0), fov: 42, cInf: 6, focus: P(0.1, 1.4, 0) },
      elif: { pos: P(-0.6, 1.5, 2.8), to: P(-0.5, 1.48, 2.5), look: [E[0], 1.35, E[2]], fov: 38, cInf: 10, focus: [E[0], 1.4, E[2]] },
      detay: { pos: P(0.4, 1.35, 1.0), to: P(0.33, 1.3, 0.75), look: P(0.27, 1.25, 0.08), fov: 34, cInf: 8, focus: P(0.27, 1.25, 0.08) }, // keypad
      ust: { pos: P(0, 2.4, 1.2), to: P(0, 2.45, 0.9), look: P(0, 2.5, 0), fov: 38, cInf: 6, focus: P(0, 2.5, 0) }, // "Hatırla."
    },
  };
  const k = C[set]?.[c] ?? C[set]?.genis ?? C.dis.genis;
  return { ...k, pos: k.to ? lv(k.pos, k.to, e) : k.pos };
};
