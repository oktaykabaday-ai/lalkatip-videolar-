// KUMARBAZ · Bölüm 1 — full 3D episode timed to the 2D episode's audio track (Kaan + Laf-ı Güzaf, 59.13 s).
// Scene starts were measured from the 2D video (the 0.12 s dip at each scene start). Scene list = bolumler.py B1.
export const FPS = 30;
export type V3 = [number, number, number];
export type Shot = { id: string; a: number; b: number; text: string; soz?: string };
const S = [0, 6.1, 10.43, 15.63, 18.77, 22.57, 28.67, 32.47, 35.27, 39.43, 46.9, 49.7, 54.5].map((t) => Math.round(t * FPS));
export const HOOK_END = 66; // the hook (0-2.2 s) plays over the first scene
export const TOTAL = 1774; // 59.133 s
const T: [string, string, string?][] = [
  ["kapi0", "Gece üçtü. Kenan'ın kapısına yine bir haciz kâğıdı yapışmıştı."],
  ["kapi1", "Borcu, ömründen büyüktü. Cebinde ise tek bir para kalmıştı."],
  ["kapi2", "Biri ona bir adres fısıldamıştı: İstanbul'un altında, kapısı olmayan bir kumarhane."],
  ["kapi3", "Kenan kapıyı çalmadı bile. Kapı kendiliğinden açıldı."],
  ["masa", "İçeride ne müzik vardı, ne kahkaha. Sadece tek bir masa."],
  ["felek", "Masada beyaz takımlı bir adam oturuyordu. Kimse adını bilmezdi. Ona sadece Felek derlerdi."],
  ["felek2", "Burada para oynanmaz Kenan, dedi Felek. Burada insan oynanır.", "Burada insan oynanır."],
  ["fis", "Kenan güldü. Son parasını masaya fırlattı."],
  ["yen", "Kartlar dağıtıldı. Kenan'ın elleri titremiyordu. Hiç titremiyordu."],
  ["kartlar", "Felek ilk kartı açtı: papaz. İkincisi... yine papaz. Kenan yavaşça kartlarını çevirdi. İki as."],
  ["odul", "Kenan kazandı. Borcunun tam iki katını."],
  ["felek3", "Felek o gece ilk kez gülümsedi. Ve sordu: Bir el daha?", "Bir el daha?"],
  ["oylama", ""],
];
export const SHOTS: Shot[] = T.map(([id, text, soz], i) => ({ id, a: S[i], b: i + 1 < S.length ? S[i + 1] : TOTAL, text, soz }));
/** where the narration of a shot starts (the hook shares shot 0) */
export const voiceStart = (s: Shot) => (s.a === 0 ? HOOK_END : s.a);

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

// layout (metres): table centre at the origin, Felek far side (-z), Kenan near side (+z); the stairwell door set at X0
export const TABLE_Y = 0.8;
export const FELEK: V3 = [0, 0.28, -1.22];
export const KENAN: V3 = [0, 0.3, 1.08];
export const LAMP_Y = 2.25;
export const X0 = 30;
export const KENAN_DOOR: V3 = [X0 + 0.62, 0, -0.3];

export const DEAL = 1064; // cards slide from the deck
export const FLIPS = { felek: [1206, 1268], kenan: [1322, 1356] };
export const FLIP_LEN = 10;
export const COIN0 = 998, COIN1 = 1016, COIN2 = 1052;
export const HINT = [1107, 1125]; // ipucu: the ace's corner in Kenan's sleeve at 0:37 (B7 sends viewers here)
export const DOOR_OPEN = 520;
export const CASH = 1416;

type Cam = { pos: V3; look: V3; fov: number; cInf: number; focus?: V3 };
const orbit = (c: V3, r: number, h: number, deg: number): V3 => {
  const a = (deg * Math.PI) / 180;
  return [c[0] + r * Math.sin(a), h, c[2] + r * Math.cos(a)];
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lv = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const D = (x: number, y: number, z: number): V3 => [X0 + x, y, z];

/** one slow move per scene (orbit or push); every scene creeps, cuts between scenes */
export const camAt = (f: number): Cam => {
  const s = shotAt(f), t = (f - s.a) / (s.b - s.a), e = lerp(t, smooth(t), 0.35);
  switch (s.id) {
    case "kapi0": return { pos: lv(D(-1.5, 1.6, 3.4), D(-1.0, 1.5, 2.7), e), look: D(0.25, 1.25, -0.7), fov: 46, cInf: 0 };
    case "kapi1": return { pos: lv(D(-0.95, 1.55, 1.0), D(-0.7, 1.5, 0.75), e), look: D(0.15, 1.4, -0.9), fov: 42, cInf: 6, focus: D(0.55, 1.45, -0.93) };
    case "kapi2": return { pos: lv(D(-0.55, 1.5, 1.55), D(-0.3, 1.48, 1.25), e), look: D(0.5, 1.42, -0.4), fov: 40, cInf: 12, focus: D(0.62, 1.45, -0.3) };
    case "kapi3": return { pos: lv(D(-1.6, 1.45, 2.6), D(-1.2, 1.4, 2.0), e), look: D(0.2, 1.2, -0.9), fov: 44, cInf: 4, focus: D(0, 1.2, -0.95) };
    case "masa": return { pos: orbit([0, 0, 0], lerp(4.1, 3.5, e), lerp(2.55, 2.15, e), lerp(28, 58, e)), look: [0, 0.95, -0.1], fov: 42, cInf: 0 };
    case "felek": return { pos: orbit([FELEK[0], 0, FELEK[2]], lerp(2.7, 2.3, e), lerp(1.4, 1.32, e), lerp(38, 16, e)), look: [0, 1.0, FELEK[2]], fov: 42, cInf: 8, focus: [0, 1.22, FELEK[2]] };
    case "felek2": return { pos: orbit([FELEK[0], 0, FELEK[2]], lerp(1.95, 1.7, e), lerp(1.25, 1.3, e), lerp(4, -12, e)), look: [0, 1.04, FELEK[2]], fov: 40, cInf: 12, focus: [0, 1.22, FELEK[2]] };
    case "fis": return { pos: orbit([0, 0, 0.35], lerp(1.62, 1.45, e), lerp(1.55, 1.45, e), lerp(205, 172, e)), look: [0.03, 0.93, 0.55], fov: 42, cInf: 10, focus: [0.05, 0.95, 0.45] };
    case "yen": return { pos: lv([0.62, 1.2, 0.2], [0.5, 1.12, 0.28], e), look: [0.16, 0.82, 0.55], fov: 40, cInf: 12, focus: [0.18, 0.82, 0.56] };
    case "kartlar": return { pos: orbit([0, 0, 0.02], lerp(1.3, 1.08, e), lerp(1.95, 1.72, e), lerp(78, 98, e)), look: [0, TABLE_Y, 0.02], fov: 44, cInf: 8, focus: [0, TABLE_Y, 0] };
    case "odul": return { pos: orbit([0, 0, 0.35], lerp(1.5, 1.35, e), lerp(1.6, 1.5, e), lerp(160, 186, e)), look: [0, 0.92, 0.55], fov: 44, cInf: 8, focus: [0, 0.9, 0.5] };
    case "felek3": return { pos: orbit([FELEK[0], 0, FELEK[2]], lerp(2.1, 1.45, e), lerp(1.3, 1.27, e), lerp(-14, 4, e)), look: [0, lerp(1.0, 1.1, e), FELEK[2]], fov: 40, cInf: 12, focus: [0, 1.22, FELEK[2]] };
    default: return { pos: orbit([0, 0, 0], lerp(3.8, 3.5, e), lerp(2.6, 2.4, e), lerp(130, 155, e)), look: [0, 0.9, 0], fov: 44, cInf: 0 };
  }
};

export const kenanExpr = (f: number) => {
  const id = shotAt(f).id;
  if (id === "kapi3") return f < DOOR_OPEN + 4 ? "nervous" : "shock";
  if (id.startsWith("kapi")) return id === "kapi2" ? "stern" : "nervous";
  if (id === "fis") return f < 994 ? "smile" : "grin";
  if (id === "kartlar") return f < FLIPS.kenan[1] + FLIP_LEN ? "stern" : "smile";
  if (id === "odul") return "laugh";
  return "neutral";
};
export const felekExpr = (f: number) => {
  const id = shotAt(f).id;
  if (id === "felek2") return "smile";
  if (id === "felek3") return f < 1520 ? "smile" : "grin";
  if (id === "kartlar" || id === "odul" || id === "oylama") return "smile";
  return "neutral";
};
/** blink 0..1 (4 frames) on a fixed irregular schedule */
export const blinkAt = (f: number, seed: number) => {
  const gaps = [41, 57, 29, 66, 48, 37, 61];
  let t = 11 * seed;
  for (let i = 0; t < f + 4; i++) { if (f >= t && f < t + 4) return [0.5, 1, 1, 0.5][f - t]; t += gaps[(i + seed) % gaps.length]; }
  return 0;
};
