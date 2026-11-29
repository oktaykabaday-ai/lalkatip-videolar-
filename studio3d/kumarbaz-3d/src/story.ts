// KUMARBAZ 3D — data-driven: an episode (props JSON from studio3d/kumarbaz-3d/build_ep.py, made from bolumler.py
// and the Kaan voice lengths) is a list of shots {tip, p, a, b, caps}. This file turns it into a plan: camera per
// shot, event frames (bet throw, deal, card flips, door, candle...), expressions.
export const FPS = 30;
export type V3 = [number, number, number];
export type Cap = { a: number; b: number; text: string };
export type ShotIn = { tip: string; p: Record<string, any>; a: number; b: number; v0: number; v1: number; cumle: string; caps: Cap[] };
export type Ep = { no: number; ad: string; hook: [string, string]; sarki: string; hookEnd: number; total: number; shots: ShotIn[] };
export type Shot = ShotIn & { i: number; k: number /* index among shots of the same tip */ };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lv = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------------- layout (metres) ----------------
export const TABLE_Y = 0.8;
export const FELEK: V3 = [0, 0.28, -1.22];
export const KENAN: V3 = [0, 0.3, 1.08];
export const LAMP_Y = 2.25;
// separate little sets far apart (fog hides them from each other)
export const X0 = 30;            // stairwell door
export const XM = 60;            // mirror
export const XA = 90;            // mother's room
export const XS = 120;           // street
export const KENAN_DOOR: V3 = [X0 + 0.62, 0, -0.3];
export const FLIP_LEN = 10;

export type Plan = {
  ep: Ep; shots: Shot[];
  bet: { f: number; kind: "coin" | "gold" | "slip"; label: string } | null;
  deal: number;
  felekCards: string[]; kenanCards: string[]; flipsF: number[]; flipsK: number[]; winner: string;
  swap: number;    // frame from which Kenan wears the white jacket and owns the table (ceket)
};

export const makePlan = (ep: Ep): Plan => {
  const cnt: Record<string, number> = {};
  const shots = ep.shots.map((s, i) => { const k = cnt[s.tip] ?? 0; cnt[s.tip] = k + 1; return { ...s, i, k }; });
  const fis = shots.find((s) => s.tip === "masa" && s.p.fis);
  const label = String(fis?.p.bahis ?? "");
  const bet = fis ? { f: fis.a + Math.round(0.35 * (fis.b - fis.a)), kind: (label === "SON PARA" ? "coin" : /ALTIN|HER ŞEY/.test(label) ? "gold" : "slip") as "coin" | "gold" | "slip", label } : null;
  const kart = shots.find((s) => s.tip === "kartlar");
  const yen = shots.find((s) => s.tip === "yen");
  const deal = yen ? yen.a + 6 : kart ? kart.a - 30 : 1e9;
  const F = (kart?.p.felek ?? []) as string[], K = (kart?.p.kenan ?? []) as string[];
  const flips = (n: number, t0: number, t1: number) => kart ? Array.from({ length: n }, (_, j) => Math.round(kart.a + (kart.b - kart.a) * (t0 + ((t1 - t0) * j) / Math.max(1, n - 1)))) : [];
  const cek = shots.find((s) => s.tip === "ceket");
  return {
    ep, shots, bet, deal, felekCards: F, kenanCards: K,
    flipsF: flips(F.length, 0.1, F.length > 2 ? 0.42 : 0.32), flipsK: flips(K.length, K.length > 2 ? 0.5 : 0.62, K.length > 2 ? 0.8 : 0.76),
    winner: String(kart?.p.kazanan ?? "kenan"),
    swap: cek ? cek.a + Math.round(0.5 * (cek.b - cek.a)) : 1e9,
  };
};
export const shotAt = (P: Plan, f: number) => P.shots.find((s) => f >= s.a && f < s.b) ?? P.shots[P.shots.length - 1];

// ---------------- cameras ----------------
type Cam = { pos: V3; look: V3; fov: number; cInf: number; focus?: V3 };
const orbit = (c: V3, r: number, h: number, deg: number): V3 => { const a = (deg * Math.PI) / 180; return [c[0] + r * Math.sin(a), h, c[2] + r * Math.cos(a)]; };
const D = (x: number, y: number, z: number): V3 => [X0 + x, y, z];

export const camAt = (P: Plan, f: number): Cam => {
  const s = shotAt(P, f), t = (f - s.a) / Math.max(1, s.b - s.a), e = lerp(t, smooth(t), 0.35), dir = s.i % 2 ? -1 : 1;
  switch (s.tip) {
    case "kapi": {
      const v = s.p.kagit ? 0 : s.p.acil ? 3 : [0, 2, 1][s.k % 3];
      if (v === 0) return { pos: lv(D(-1.5, 1.6, 3.4), D(-1.0, 1.5, 2.7), e), look: D(0.25, 1.25, -0.7), fov: 46, cInf: 0 };
      if (v === 1) return { pos: lv(D(-0.95, 1.55, 1.0), D(-0.7, 1.5, 0.75), e), look: D(0.15, 1.4, -0.9), fov: 42, cInf: 6, focus: D(0.55, 1.45, -0.93) };
      if (v === 2) return { pos: lv(D(-0.55, 1.5, 1.55), D(-0.3, 1.48, 1.25), e), look: D(0.5, 1.42, -0.4), fov: 40, cInf: 12, focus: D(0.62, 1.45, -0.3) };
      return { pos: lv(D(-1.6, 1.45, 2.6), D(-1.2, 1.4, 2.0), e), look: D(0.2, 1.2, -0.9), fov: 44, cInf: 4, focus: D(0, 1.2, -0.95) };
    }
    case "masa":
      if (s.p.fis) return { pos: orbit([0, 0, 0.35], lerp(1.62, 1.45, e), lerp(1.55, 1.45, e), 188 + dir * lerp(17, -16, e)), look: [0.03, 0.93, 0.55], fov: 42, cInf: 10, focus: [0.05, 0.95, 0.45] };
      return { pos: orbit([0, 0, 0], lerp(4.1, 3.5, e), lerp(2.55, 2.15, e), (s.k % 2 ? 300 : 28) + lerp(0, 30, e)), look: [0, 0.95, -0.1], fov: 42, cInf: 0 };
    case "felek": {
      const fh: V3 = [0, 1.22, FELEK[2]];
      if (s.p.gulumse) return { pos: orbit([FELEK[0], 0, FELEK[2]], lerp(2.1, 1.45, e), lerp(1.3, 1.27, e), dir * lerp(-14, 4, e)), look: [0, lerp(1.0, 1.1, e), FELEK[2]], fov: 40, cInf: 12, focus: fh };
      if (s.p.soz) return { pos: orbit([FELEK[0], 0, FELEK[2]], lerp(1.95, 1.7, e), lerp(1.25, 1.3, e), dir * lerp(4, -12, e)), look: [0, 1.04, FELEK[2]], fov: 40, cInf: 12, focus: fh };
      return { pos: orbit([FELEK[0], 0, FELEK[2]], lerp(2.7, 2.3, e), lerp(1.4, 1.32, e), dir * lerp(38, 16, e)), look: [0, 1.0, FELEK[2]], fov: 42, cInf: 8, focus: fh };
    }
    case "yen":
      if (s.p.ipucu === 4) return { pos: lv([0.9, 0.35, 0.2], [0.75, 0.3, 0.25], e), look: [0.1, 0.08, 0.55], fov: 42, cInf: 10, focus: [0.12, 0.08, 0.6] };
      return { pos: lv([0.62, 1.2, 0.2], [0.5, 1.12, 0.28], e), look: [0.16, 0.82, 0.55], fov: 40, cInf: 12, focus: [0.18, 0.82, 0.56] };
    case "kartlar": return { pos: orbit([0, 0, 0.02], lerp(1.3, 1.08, e), lerp(1.95, 1.72, e), lerp(78, 98, e)), look: [0, TABLE_Y, 0.02], fov: 46, cInf: 8, focus: [0, TABLE_Y, 0] };
    case "odul": return { pos: orbit([0, 0, 0.35], lerp(1.5, 1.35, e), lerp(1.6, 1.5, e), 173 + dir * lerp(-13, 13, e)), look: [0, 0.92, 0.55], fov: 44, cInf: 8, focus: [0, 0.9, 0.5] };
    case "ayna": return { pos: lv([XM - 0.3, 1.55, 2.4], [XM - 0.12, 1.5, 1.9], e), look: [XM, 1.45, 0], fov: 40, cInf: 6, focus: [XM, 1.45, 0] };
    case "anne": return { pos: lv([XA + 1.3, 2.3, 1.2], [XA + 1.1, 2.2, 1.0], e), look: [XA + 0.25, 0.75, -0.55], fov: 42, cInf: 8, focus: [XA, 0.75, 0] };
    case "golge": return s.p.kalabalik
      ? { pos: lv([XS - 2.6, 1.3, 3.2], [XS - 2.2, 1.25, 2.8], e), look: [XS, 1.1, 0], fov: 46, cInf: 4, focus: [XS, 1.1, 0] }
      : { pos: lv([XS + 0.4, 2.2, 3.4], [XS + 0.2, 2.0, 2.9], e), look: [XS, 0.6, 0], fov: 42, cInf: 0 };
    case "ceket": return { pos: orbit([0, 0, 0.7], lerp(1.8, 1.55, e), lerp(1.45, 1.4, e), lerp(200, 180, e)), look: [0, 1.15, 0.95], fov: 42, cInf: 8, focus: [0, 1.2, 1.0] };
    default: return { pos: orbit([0, 0, 0], lerp(3.8, 3.5, e), lerp(2.6, 2.4, e), lerp(130, 155, e)), look: [0, 0.9, 0], fov: 44, cInf: 0 };
  }
};

// ---------------- expressions ----------------
export const kenanExpr = (P: Plan, f: number): string => {
  const s = shotAt(P, f), t = (f - s.a) / Math.max(1, s.b - s.a);
  switch (s.tip) {
    case "kapi": return s.p.acil && t > 0.55 ? "shock" : s.k % 3 === 2 ? "stern" : "nervous";
    case "masa": return s.p.fis ? (t < 0.25 ? "smile" : "grin") : "neutral";
    case "kartlar": { const last = Math.max(...P.flipsK, ...P.flipsF, 0) + FLIP_LEN; return f < last ? "stern" : P.winner === "kenan" ? "smile" : "shock"; }
    case "odul": return s.p.karanlik ? "pained" : "laugh";
    case "anne": return "pained";
    case "golge": return s.p.kalabalik ? "shock" : "nervous";
    case "ceket": return "relief";
    default: return "neutral";
  }
};
export const felekExpr = (P: Plan, f: number): string => {
  const s = shotAt(P, f), t = (f - s.a) / Math.max(1, s.b - s.a);
  if (s.tip === "felek") return s.p.gulumse ? (t < 0.3 ? "smile" : "grin") : s.p.soz ? "smile" : "neutral";
  if (s.tip === "kartlar") return P.winner === "felek" && f > Math.max(...P.flipsK, 0) + FLIP_LEN ? "grin" : "smile";
  if (s.tip === "ceket") return "smile_closed";
  return s.tip === "oylama" || s.tip === "odul" ? "smile" : "neutral";
};
/** blink 0..1 (4 frames) on a fixed irregular schedule */
export const blinkAt = (f: number, seed: number) => {
  const gaps = [41, 57, 29, 66, 48, 37, 61];
  let t = 11 * seed;
  for (let i = 0; t < f + 4; i++) { if (f >= t && f < t + 4) return [0.5, 1, 1, 0.5][f - t]; t += gaps[(i + seed) % gaps.length]; }
  return 0;
};
