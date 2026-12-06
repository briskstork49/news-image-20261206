// news-image-20261206 — "Sum up 6 December's world news in one image"
// Node 22, standard library only. Draws a 1024x576 newspaper-style collage
// entirely in code: a hand-rolled raster canvas, a 5x7 bitmap font and a
// hand-rolled PNG encoder. Deterministic: identical bytes on every run.
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 576;

// ---------------------------------------------------------------- palette
const NAVY = [22, 35, 63];
const NAVY2 = [30, 48, 84];
const PAPER = [246, 241, 229];
const INK = [26, 26, 26];
const RED = [176, 42, 42];
const GOLD = [201, 162, 39];
const GREY = [120, 120, 116];
const SKY = [168, 200, 224];
const SEA = [38, 92, 138];
const SAND = [214, 186, 140];

// ---------------------------------------------------------------- canvas
const px = new Uint8Array(W * H * 3);
function setPix(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) setPix(i, j, c);
}
function circle(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPix(x, y, c);
    }
}
function tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: number[]): void {
  const minX = Math.min(x1, x2, x3), maxX = Math.max(x1, x2, x3);
  const minY = Math.min(y1, y2, y3), maxY = Math.max(y1, y2, y3);
  const d = (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((x - x3) * (y2 - y3) - (x2 - x3) * (y - y3)) / d;
      const b = ((x1 - x3) * (y - y3) - (x - x3) * (y1 - y3)) / d;
      if (a >= 0 && b >= 0 && a + b <= 1) setPix(x, y, c);
    }
}
function hline(x: number, y: number, w: number, c: number[]): void { rect(x, y, w, 1, c); }
function vline(x: number, y: number, h: number, c: number[]): void { rect(x, y, 1, h, c); }

// ---------------------------------------------------------------- 5x7 font
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: number[]): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "1") rect(cx + col * scale, y + r * scale, scale, scale, c);
    cx += 6 * scale;
  }
}
function drawCentered(y: number, s: string, scale: number, c: number[], cx0 = 0, cx1 = W): void {
  const w = textWidth(s, scale);
  drawText(cx0 + Math.floor((cx1 - cx0 - w) / 2), y, s, scale, c);
}
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) { cur = w; continue; }
    if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- PNG encoder
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- scenes
// Each scene draws inside rect (x, y, w, h).

// 1. Courthouse with columns and a US flag — Fort Hood execution, Texas.
function sceneCourthouse(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  circle(x + w - 26, y + 22, 14, [250, 214, 120]);
  rect(x, y + h - 58, w, 58, [96, 96, 92]); // ground
  const bw = Math.floor(w * 0.62), bx = x + Math.floor((w - bw) / 2), by = y + h - 58 - 74;
  tri(bx - 6, by + 16, bx + bw + 6, by + 16, bx + bw / 2, by - 8, [232, 222, 200]); // pediment
  rect(bx, by + 16, bw, 58, [214, 202, 176]); // facade
  const colW = 10, gap = Math.floor((bw - 5 * colW) / 6);
  for (let i = 0; i < 5; i++)
    rect(bx + gap + i * (colW + gap), by + 20, colW, 54, [246, 240, 224]);
  rect(bx, by + 70, bw, 4, [120, 110, 92]);
  // flag pole + US flag at left
  vline(x + 12, y + 18, h - 58 - 18, [60, 60, 60]);
  rect(x + 13, y + 18, 34, 20, [178, 52, 52]);
  for (let s = 0; s < 3; s++) rect(x + 13, y + 22 + s * 7, 34, 3, [246, 246, 246]);
  rect(x + 13, y + 18, 14, 10, [40, 60, 120]);
}

// 2. Tanker on fire in the Strait of Hormuz.
function sceneTanker(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [200, 214, 226]);
  circle(x + w - 30, y + 20, 13, [250, 214, 120]);
  rect(x, y + Math.floor(h * 0.62), w, h - Math.floor(h * 0.62), SEA);
  for (let i = 0; i < 4; i++)
    rect(x + 14 + i * 46, y + Math.floor(h * 0.62) + 12 + (i % 2) * 14, 26, 3, [140, 180, 205]);
  // tanker hull and deck
  const hy = y + Math.floor(h * 0.52);
  rect(x + 18, hy, w - 36, 22, [52, 52, 54]);
  rect(x + 30, hy - 14, 30, 14, [120, 120, 116]);
  rect(x + w - 66, hy - 10, 26, 10, [200, 200, 196]);
  // flames
  const fx = x + Math.floor(w * 0.55), fy = hy - 6;
  tri(fx - 26, fy, fx + 6, fy, fx - 10, fy - 34, [232, 110, 30]);
  tri(fx - 6, fy, fx + 22, fy, fx + 8, fy - 26, [240, 170, 40]);
  tri(fx - 12, fy, fx + 12, fy, fx, fy - 44, [250, 210, 80]);
  // smoke
  circle(fx - 4, fy - 48, 9, [90, 90, 88]);
  circle(fx + 8, fy - 60, 11, [110, 110, 108]);
  circle(fx + 20, fy - 72, 8, [130, 130, 128]);
}

// 3. Mine in the mountains — Reko Diq, Pakistan.
function sceneMine(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [206, 196, 172]);
  circle(x + 26, y + 20, 13, [250, 214, 120]);
  tri(x, y + h, x + Math.floor(w * 0.42), y + 18, x + Math.floor(w * 0.8), y + h, [122, 96, 66]);
  tri(x + Math.floor(w * 0.4), y + h, x + Math.floor(w * 0.72), y + 34, x + w, y + h, [96, 76, 52]);
  tri(x + Math.floor(w * 0.42) - 22, y + 58, x + Math.floor(w * 0.42) + 22, y + 58, x + Math.floor(w * 0.42), y + 18, [246, 244, 240]);
  rect(x, y + h - 30, w, 30, [150, 122, 84]);
  // mine entrance
  const mx = x + Math.floor(w * 0.5) - 26, my = y + h - 62;
  rect(mx, my, 52, 32, [58, 48, 40]);
  tri(mx, my, mx + 26, my - 16, mx + 52, my, [58, 48, 40]);
  rect(mx + 18, my + 10, 16, 22, [20, 16, 12]);
  // dump truck silhouette
  rect(x + 14, y + h - 46, 34, 12, [178, 52, 52]);
  rect(x + 48, y + h - 52, 16, 18, [178, 52, 52]);
  circle(x + 24, y + h - 32, 5, [30, 30, 30]);
  circle(x + 54, y + h - 32, 5, [30, 30, 30]);
  // warning triangle
  tri(x + w - 34, y + h - 40, x + w - 14, y + h - 40, x + w - 24, y + h - 58, [240, 200, 40]);
  rect(x + w - 25, y + h - 52, 2, 8, [26, 26, 26]);
  rect(x + w - 25, y + h - 42, 2, 2, [26, 26, 26]);
}

// 4. City skyline with smoke — Gaza.
function sceneSkyline(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [216, 200, 178]);
  circle(x + w - 28, y + 22, 12, [240, 190, 110]);
  rect(x, y + h - 34, w, 34, [70, 66, 60]);
  const heights = [52, 78, 44, 96, 62, 84, 48, 70];
  const bw = Math.floor((w - 16) / heights.length);
  for (let i = 0; i < heights.length; i++) {
    const bx = x + 8 + i * bw, bh = heights[i];
    rect(bx, y + h - 34 - bh, bw - 4, bh, [52, 50, 48]);
    for (let wy = 0; wy < 3; wy++)
      for (let wx = 0; wx < 2; wx++)
        rect(bx + 4 + wx * 10, y + h - 34 - bh + 8 + wy * 14, 5, 6, [240, 200, 90]);
  }
  // smoke plumes
  circle(x + Math.floor(w * 0.3), y + 30, 10, [120, 116, 110]);
  circle(x + Math.floor(w * 0.3) + 8, y + 16, 12, [140, 136, 130]);
  circle(x + Math.floor(w * 0.62), y + 44, 9, [120, 116, 110]);
  circle(x + Math.floor(w * 0.62) + 6, y + 30, 11, [140, 136, 130]);
}

// 5. Blazing sun and thermometer — Australia heatwave.
function sceneHeat(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [250, 214, 150]);
  const cx = x + Math.floor(w * 0.3), cy = y + Math.floor(h * 0.42);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x2 = cx + Math.cos(a) * 52, y2 = cy + Math.sin(a) * 52;
    tri(cx - 3, cy - 3, cx + 3, cy + 3, Math.round(x2), Math.round(y2), [232, 120, 30]);
  }
  circle(cx, cy, 30, [240, 90, 30]);
  circle(cx, cy, 22, [250, 160, 50]);
  rect(x, y + h - 26, w, 26, [176, 110, 60]);
  // cracked ground
  rect(x + 20, y + h - 24, 60, 2, [90, 60, 30]);
  rect(x + 80, y + h - 24, 3, 12, [90, 60, 30]);
  rect(x + 150, y + h - 24, 70, 2, [90, 60, 30]);
  // thermometer
  const tx = x + w - 52, ty = y + 16;
  rect(tx, ty, 16, h - 52, [246, 246, 244]);
  rect(tx + 2, ty + 2, 12, h - 56, [220, 220, 218]);
  rect(tx + 5, ty + 18, 6, h - 74, [220, 60, 40]);
  circle(tx + 8, ty + h - 44, 13, [220, 60, 40]);
  circle(tx + 8, ty + h - 44, 8, [240, 90, 50]);
  drawText(tx - 30, ty + 2, "40C", 1, RED);
}

// ---------------------------------------------------------------- stories
interface Story {
  tag: string;
  headline: string;
  caption: string;
  scene: (x: number, y: number, w: number, h: number) => void;
  accent: number[];
}
const STORIES: Story[] = [
  {
    tag: "UNITED STATES",
    headline: "FIRST U.S. MILITARY EXECUTION IN 65 YEARS",
    caption: "Fort Hood gunman Nidal Hasan put to death by firing squad in Texas.",
    scene: sceneCourthouse,
    accent: NAVY2,
  },
  {
    tag: "STRAIT OF HORMUZ",
    headline: "FIRE ON THE STRAIT OF HORMUZ",
    caption: "Iran says five oil tankers ablaze; a U.S. F-16 goes down nearby and its pilot is rescued.",
    scene: sceneTanker,
    accent: SEA,
  },
  {
    tag: "PAKISTAN",
    headline: "DEADLY ATTACK ON REKO DIQ MINE",
    caption: "Gunmen storm a copper-and-gold mine in Balochistan; eight hostages killed.",
    scene: sceneMine,
    accent: [122, 96, 66],
  },
  {
    tag: "GAZA",
    headline: "ISRAEL SAYS IT KILLED HAMAS MILITARY CHIEF",
    caption: "The army reports the Hamas military chief killed in Gaza.",
    scene: sceneSkyline,
    accent: [96, 84, 70],
  },
  {
    tag: "AUSTRALIA",
    headline: "AUSTRALIA SWELTERS AS HEAT TOPS 40C",
    caption: "A severe heatwave grips many states, with a serious bushfire warning.",
    scene: sceneHeat,
    accent: [200, 90, 30],
  },
];

// ---------------------------------------------------------------- layout
function drawBlock(bx: number, by: number, bw: number, bh: number, s: Story): void {
  rect(bx, by, bw, bh, PAPER);
  rect(bx, by, bw, 3, s.accent);
  rect(bx, by, 3, bh, s.accent);
  rect(bx + bw - 3, by, 3, bh, s.accent);
  rect(bx, by + bh - 3, bw, 3, s.accent);
  const sceneH = Math.floor(bh * 0.52);
  s.scene(bx + 8, by + 8, bw - 16, sceneH - 8);
  let ty = by + sceneH + 8;
  drawText(bx + 10, ty, s.tag, 1, RED);
  ty += 12;
  const headChars = Math.floor((bw - 20) / 12);
  const headLines = wrap(s.headline, headChars);
  for (const line of headLines) {
    drawText(bx + 10, ty, line, 2, INK);
    ty += 18;
  }
  ty += 2;
  const capChars = Math.floor((bw - 20) / 6);
  const capLines = wrap(s.caption, capChars);
  for (const line of capLines) {
    drawText(bx + 10, ty, line, 1, [70, 70, 66]);
    ty += 10;
  }
}

function main(): void {
  rect(0, 0, W, H, PAPER);
  // masthead
  rect(0, 0, W, 76, NAVY);
  rect(0, 76, W, 3, GOLD);
  drawCentered(10, "SUNDAY, 6 DECEMBER 2026", 3, [246, 241, 229]);
  drawCentered(46, "THE WORLD IN ONE IMAGE", 2, GOLD);
  // top row: three stories
  const topY = 88, topH = 236, topW = 328;
  for (let i = 0; i < 3; i++)
    drawBlock(8 + i * (topW + 8), topY, topW, topH, STORIES[i]);
  // bottom row: two stories
  const botY = 332, botH = 236, botW = 496;
  for (let i = 0; i < 2; i++)
    drawBlock(8 + i * (botW + 8), botY, botW, botH, STORIES[3 + i]);
  // footer
  drawCentered(572, "FIVE STORIES FROM ONE DAY - 6 DECEMBER 2026", 1, GREY);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output/entry.png";
  mkdirSync(outDir.endsWith(".png") ? outDir.slice(0, outDir.lastIndexOf("/")) : outDir, { recursive: true });
  const target = outDir.endsWith(".png") ? outDir : outDir + "/entry.png";
  writeFileSync(target, encodePNG());
}

main();
