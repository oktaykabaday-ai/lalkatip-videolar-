// KUMARBAZ · Bölüm 1, 3D test: four beats from bolumler.py, one slow orbiting camera per beat, hard cuts.
//  1 masa   "İçeride ne müzik vardı, ne kahkaha. Sadece tek bir masa."      wide orbit, high
//  2 felek  "Ona sadece Felek derlerdi ... Burada insan oynanır."           Felek in the dark, he smiles
//  3 fis    "Kenan güldü. Son parasını masaya fırlattı."                    over Felek's shoulder, the coin lands
//  4 kartlar "Felek ilk kartı açtı: papaz ... Kenan ... İki as."            cards flip K♠ K♥, then A♠ A♦
export const FPS = 30;
export type V3 = [number, number, number];
export type Shot = { id: string; a: number; b: number };
export const SHOTS: Shot[] = [
  { id: "masa", a: 0, b: 105 },
  { id: "felek", a: 105, b: 210 },
  { id: "fis", a: 210, b: 300 },
  { id: "kartlar", a: 300, b: 420 },
];
export const TOTAL = 420; // 14 s

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

// layout (metres): table centre at the origin, top at TABLE_Y; Felek far side (-z), Kenan near side (+z)
export const TABLE_Y = 0.8;
export const FELEK: V3 = [0, 0.28, -1.22];
export const KENAN: V3 = [0, 0.3, 1.08];
export const LAMP_Y = 2.25;

// card flips (frame of the flip start); Felek K♠ K♥, Kenan A♠ A♦
export const FLIPS = { felek: [312, 334], kenan: [366, 384] };
export const FLIP_LEN = 10;
// the last coin: thrown at COIN0, lands at COIN1, spins down by COIN2
export const COIN0 = 228, COIN1 = 246, COIN2 = 285;

type Cam = { pos: V3; look: V3; fov: number; cInf: number; focus?: V3 };
const orbit = (c: V3, r: number, h: number, deg: number): V3 => {
  const a = (deg * Math.PI) / 180;
  return [c[0] + r * Math.sin(a), h, c[2] + r * Math.cos(a)];
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** slow orbit per beat; every beat also creeps in a little (no static holds) */
export const camAt = (f: number): Cam => {
  const s = shotAt(f), t = (f - s.a) / (s.b - s.a), e = lerp(t, smooth(t), 0.35);
  switch (s.id) {
    case "masa": return { pos: orbit([0, 0, 0], lerp(4.1, 3.5, e), lerp(2.55, 2.15, e), lerp(28, 62, e)), look: [0, 0.95, -0.1], fov: 42, cInf: 0 };
    case "felek": {
      const head: V3 = [FELEK[0], 1.22, FELEK[2]];
      return { pos: orbit([FELEK[0], 0, FELEK[2]], lerp(2.15, 1.85, e), lerp(1.25, 1.3, e), lerp(32, 10, e)), look: [head[0], 1.02, head[2]], fov: 40, cInf: 12, focus: head };
    }
    case "fis": {
      const p = orbit([0, 0, 0.35], lerp(1.62, 1.45, e), lerp(1.55, 1.45, e), lerp(205, 172, e));
      return { pos: p, look: [0.03, 0.93, 0.55], fov: 42, cInf: 10, focus: [0.05, 0.95, 0.45] };
    }
    default: {
      return { pos: orbit([0, 0, 0], lerp(1.45, 1.05, e), lerp(1.95, 1.62, e), lerp(65, 112, e)), look: [0, TABLE_Y, 0.02], fov: 40, cInf: 8, focus: [0, TABLE_Y, 0] };
    }
  }
};

// expressions per beat (bridge toon.ts Expr names)
export const kenanExpr = (f: number) => (f < 210 ? "neutral" : f < 300 ? (f < 238 ? "smile" : "grin") : f < 384 + FLIP_LEN ? "stern" : "smile");
export const felekExpr = (f: number) => (f < 150 ? "neutral" : f < 300 ? "smile" : f < 384 + 6 ? "smile" : "grin");
/** blink 0..1 (4 frames) on a fixed irregular schedule */
export const blinkAt = (f: number, seed: number) => {
  const gaps = [41, 57, 29, 66, 48, 37, 61];
  let t = 11 * seed;
  for (let i = 0; t < f + 4; i++) { if (f >= t && f < t + 4) return [0.5, 1, 1, 0.5][f - t]; t += gaps[(i + seed) % gaps.length]; }
  return 0;
};
