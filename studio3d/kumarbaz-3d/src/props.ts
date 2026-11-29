// KUMARBAZ 3D test: painted canvas textures (felt, wood, brick, cards, chips) and small helpers.
import * as THREE from "three";

export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};

/** deterministic pseudo random */
export const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, cols: string[], r0: number, r1: number, seed = 1) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = 0.05 + 0.12 * rnd(seed + i * 3.1);
    g.beginPath();
    g.arc(rnd(seed + i) * w, rnd(seed + i * 7.7) * h, r0 + (r1 - r0) * rnd(seed + i * 1.3), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
};

export const feltTex = () => canvasTex(1024, 1024, (g) => {
  const gr = g.createRadialGradient(512, 512, 60, 512, 512, 560);
  gr.addColorStop(0, "#2f8a4e"); gr.addColorStop(1, "#1d5f37");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  speckle(g, 1024, 1024, 5000, ["#123d23", "#3fa063"], 0.6, 2.2, 3);
  // printed betting line
  g.strokeStyle = "rgba(230,214,150,0.55)"; g.lineWidth = 7;
  g.beginPath(); g.ellipse(512, 512, 380, 380, 0, 0, Math.PI * 2); g.stroke();
});

export const woodTex = (base = "#5a3a24", dark = "#2c1a10", planks = 8, rep: [number, number] = [3, 3]) => canvasTex(512, 512, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  const pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    g.fillStyle = `rgba(0,0,0,${0.05 + 0.14 * rnd(i + 4)})`; g.fillRect(i * pw, 0, pw, 512);
    for (let k = 0; k < 14; k++) { // grain
      g.strokeStyle = `rgba(30,15,5,${0.12 + 0.1 * rnd(i * 20 + k)})`; g.lineWidth = 1.2;
      const x = i * pw + pw * rnd(i * 31 + k);
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, 170, x - 6, 340, x + 3, 512); g.stroke();
    }
    g.fillStyle = dark; g.fillRect(i * pw, 0, 3, 512); // seam
    const cut = 512 * rnd(i * 9.3); g.fillRect(i * pw, cut, pw, 3);
  }
}, rep);

export const brickTex = (rep: [number, number]) => canvasTex(512, 512, (g) => {
  g.fillStyle = "#2a1c18"; g.fillRect(0, 0, 512, 512);
  const bh = 512 / 10, bw = 512 / 4;
  for (let r = 0; r < 10; r++) for (let c = -1; c < 5; c++) {
    const x = c * bw + (r % 2 ? bw / 2 : 0), v = rnd(r * 17 + c * 5);
    const R = 112 + 40 * v, G = 58 + 20 * v, B = 44 + 14 * v;
    g.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
    g.fillRect(x + 4, r * bh + 4, bw - 8, bh - 8);
  }
  speckle(g, 512, 512, 1500, ["#000000", "#c9a27e"], 0.8, 3, 9);
}, rep);

// ---------------- playing cards ----------------
const suitPath = (g: CanvasRenderingContext2D, s: string, x: number, y: number, r: number) => {
  g.beginPath();
  if (s === "♥" || s === "♠") {
    const k = s === "♠" ? -1 : 1; // spade = upside-down heart + stem
    const cy = y - k * 0.15 * r;
    g.moveTo(x, cy + k * 0.95 * r);
    g.bezierCurveTo(x - 1.4 * r, cy - k * 0.1 * r, x - 0.8 * r, cy - k * 1.1 * r, x, cy - k * 0.45 * r);
    g.bezierCurveTo(x + 0.8 * r, cy - k * 1.1 * r, x + 1.4 * r, cy - k * 0.1 * r, x, cy + k * 0.95 * r);
    if (s === "♠") { g.moveTo(x, y + 0.2 * r); g.lineTo(x - 0.45 * r, y + 1.15 * r); g.lineTo(x + 0.45 * r, y + 1.15 * r); g.closePath(); }
  } else if (s === "♦") {
    g.moveTo(x, y - r); g.quadraticCurveTo(x + 0.25 * r, y - 0.25 * r, x + 0.75 * r, y); g.quadraticCurveTo(x + 0.25 * r, y + 0.25 * r, x, y + r);
    g.quadraticCurveTo(x - 0.25 * r, y + 0.25 * r, x - 0.75 * r, y); g.quadraticCurveTo(x - 0.25 * r, y - 0.25 * r, x, y - r);
  } else { // ♣
    for (const [dx, dy] of [[0, -0.5], [-0.5, 0.1], [0.5, 0.1]]) { g.moveTo(x + dx * r + 0.42 * r, y + dy * r); g.arc(x + dx * r, y + dy * r, 0.42 * r, 0, Math.PI * 2); }
    g.moveTo(x, y); g.lineTo(x - 0.35 * r, y + 1.05 * r); g.lineTo(x + 0.35 * r, y + 1.05 * r); g.closePath();
  }
  g.fill();
};
const rrect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};
export const CW = 0.1, CH = 0.14; // card size in metres (cartoon scale, ~1.6x a real card)

export const cardFaceTex = (code: string) => canvasTex(360, 504, (g) => {
  const rank = code.slice(0, -1), s = code.slice(-1), red = s === "♥" || s === "♦", col = red ? "#c8222e" : "#16131a";
  g.fillStyle = "#16131a"; g.fillRect(0, 0, 360, 504);
  rrect(g, 6, 6, 348, 492, 30); g.fillStyle = "#fbf6ea"; g.fill();
  g.fillStyle = col;
  g.font = "bold 88px 'DejaVu Serif', serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(rank, 62, 72); suitPath(g, s, 62, 150, 30);
  g.save(); g.translate(360, 504); g.rotate(Math.PI); g.fillText(rank, 62, 72); suitPath(g, s, 62, 150, 30); g.restore();
  if (rank === "K") { // simple crown
    g.fillStyle = "#e1b33a"; g.strokeStyle = "#16131a"; g.lineWidth = 6;
    g.beginPath(); g.moveTo(120, 230); g.lineTo(140, 150); g.lineTo(165, 200); g.lineTo(180, 130); g.lineTo(195, 200); g.lineTo(220, 150); g.lineTo(240, 230); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = col; suitPath(g, s, 180, 320, 70);
  } else suitPath(g, s, 180, 260, 95);
});
export const cardBackTex = () => canvasTex(360, 504, (g) => {
  g.fillStyle = "#16131a"; g.fillRect(0, 0, 360, 504);
  rrect(g, 6, 6, 348, 492, 30); g.fillStyle = "#fbf6ea"; g.fill();
  rrect(g, 26, 26, 308, 452, 18); g.fillStyle = "#7d1420"; g.fill();
  g.strokeStyle = "rgba(240,200,150,0.5)"; g.lineWidth = 3;
  for (let i = -500; i < 900; i += 34) { g.beginPath(); g.moveTo(i, 26); g.lineTo(i + 452, 478); g.stroke(); g.beginPath(); g.moveTo(i + 452, 26); g.lineTo(i, 478); g.stroke(); }
  g.lineWidth = 10; g.strokeStyle = "#fbf6ea"; rrect(g, 26, 26, 308, 452, 18); g.stroke();
});

// ---------------- chips ----------------
export const CHIP_R = 0.045, CHIP_H = 0.014;
export const chipTopTex = (col: string) => canvasTex(256, 256, (g) => {
  g.fillStyle = col; g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f4efe2";
  for (let i = 0; i < 6; i++) { g.save(); g.translate(128, 128); g.rotate((i * Math.PI) / 3); g.fillRect(-14, -128, 28, 34); g.restore(); }
  g.strokeStyle = "rgba(244,239,226,0.8)"; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 70, 0, Math.PI * 2); g.stroke();
});
export const chipSideTex = (col: string) => canvasTex(256, 16, (g) => {
  g.fillStyle = col; g.fillRect(0, 0, 256, 16);
  g.fillStyle = "#f4efe2"; for (let i = 0; i < 6; i++) g.fillRect(i * 42.7 + 4, 0, 14, 16);
});
