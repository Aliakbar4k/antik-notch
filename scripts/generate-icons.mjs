#!/usr/bin/env node
/**
 * Generates crisp, 4x supersampled SDF app icons for Antik (Windows 11 / macOS squircle)
 * Outputs: 32x32.png, 128x128.png, 128x128@2x.png (256x256), and multi-size icon.ico (16, 32, 48, 256)
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const OUT_DIR = path.resolve("src-tauri/icons");
fs.mkdirSync(OUT_DIR, { recursive: true });

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ -1) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSquircle(px, py, radius, power = 4.4) {
  const ax = Math.pow(Math.abs(px) / radius, power);
  const ay = Math.pow(Math.abs(py) / radius, power);
  return (Math.pow(ax + ay, 1 / power) - 1) * radius;
}

function mixColor(dst, src, a) {
  const t = clamp(a);
  return [
    dst[0] * (1 - t) + src[0] * t,
    dst[1] * (1 - t) + src[1] * t,
    dst[2] * (1 - t) + src[2] * t,
  ];
}

// Evaluate icon color at normalized coords u, v in [-1, 1]
function sampleIcon(u, v) {
  // Squircle outer silhouette (fills ~88% of canvas cleanly like Windows 11 / macOS icons)
  const dOuter = sdSquircle(u, v, 0.88, 4.4);
  const aaOuter = 1 - smoothstep(-0.012, 0.012, dOuter);
  if (aaOuter <= 0.001) return [0, 0, 0, 0];

  // Rich luminous Samarkand Obsidian-Cyan-Indigo base gradient (pops brightly on dark wallpapers!)
  let col = [14, 24, 52];
  // Top-left cyan aurora glow
  const g1 = Math.exp(-((u + 0.35) ** 2 + (v + 0.45) ** 2) * 1.65);
  col = mixColor(col, [20, 184, 166], g1 * 0.65);
  // Bottom-right vibrant sky-violet glow
  const g2 = Math.exp(-((u - 0.38) ** 2 + (v - 0.48) ** 2) * 1.45);
  col = mixColor(col, [99, 102, 241], g2 * 0.72);
  // Bottom-center turquoise sheen
  const g3 = Math.exp(-((u) ** 2 * 1.4 + (v - 0.62) ** 2 * 2.2));
  col = mixColor(col, [34, 211, 238], g3 * 0.58);

  // Subtle top specular glass gloss
  const topGloss = smoothstep(0.15, -0.88, v) * 0.22;
  col = mixColor(col, [186, 230, 253], topGloss);

  // Crisp smooth gradient border rim around squircle edge
  const rim = smoothstep(-0.048, -0.012, dOuter) * (1 - smoothstep(-0.008, 0.012, dOuter));
  const rimColor = mixColor([103, 232, 249], [139, 92, 246], smoothstep(-0.75, 0.75, v));
  col = mixColor(col, rimColor, rim * 0.85);

  // Center-top pure-black Dynamic Island / Notch pill
  const pillY = -0.14;
  const dPill = sdRoundedBox(u, v - pillY, 0.58, 0.25, 0.24);
  const pillGlow = Math.exp(-Math.max(0, dPill) * 7.5) * 0.48;
  col = mixColor(col, [34, 211, 238], pillGlow);

  const pillMask = 1 - smoothstep(-0.012, 0.012, dPill);
  if (pillMask > 0) {
    let pillCol = [7, 10, 18];
    const pillRim = smoothstep(-0.032, -0.008, dPill) * (1 - smoothstep(-0.006, 0.01, dPill));
    pillCol = mixColor(pillCol, [103, 232, 249], pillRim * 0.62);
    col = mixColor(col, pillCol, pillMask);
  }

  // Two bright crisp glowing Antik eyes inside the Dynamic Island pill
  const eyeY = pillY;
  const dEyeL = sdRoundedBox(u + 0.175, v - eyeY, 0.072, 0.112, 0.068);
  const dEyeR = sdRoundedBox(u - 0.175, v - eyeY, 0.072, 0.112, 0.068);
  const dEye = Math.min(dEyeL, dEyeR);

  // Soft cyan-mint eye halo
  const eyeHalo = Math.exp(-Math.max(0, dEye) * 10.5) * 0.72;
  col = mixColor(col, [45, 212, 191], eyeHalo * pillMask);

  // Crisp pure white-mint eye core
  const eyeMask = 1 - smoothstep(-0.01, 0.01, dEye);
  col = mixColor(col, [235, 255, 250], eyeMask);

  // Three crisp luminous HUD micro-tiles beneath the notch (Antik's Bento signature)
  const tileY = 0.41;
  const dTile1 = sdRoundedBox(u + 0.31, v - tileY, 0.19, 0.135, 0.065);
  const dTile2 = sdRoundedBox(u - 0.05, v - tileY, 0.13, 0.135, 0.065);
  const dTile3 = sdRoundedBox(u - 0.36, v - tileY, 0.13, 0.135, 0.065);

  const m1 = 1 - smoothstep(-0.01, 0.01, dTile1);
  const m2 = 1 - smoothstep(-0.01, 0.01, dTile2);
  const m3 = 1 - smoothstep(-0.01, 0.01, dTile3);

  col = mixColor(col, [56, 189, 248], m1 * 0.78);
  col = mixColor(col, [45, 212, 191], m2 * 0.72);
  col = mixColor(col, [251, 191, 36], m3 * 0.78);

  return [col[0], col[1], col[2], aaOuter * 255];
}

function renderSupersampled(size, ss = 4) {
  const rgba = Buffer.alloc(size * size * 4);
  const invN = 1 / (ss * ss);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / size) * 2 - 1;
          const v = ((y + (sy + 0.5) / ss) / size) * 2 - 1;
          const s = sampleIcon(u, v);
          r += s[0] * (s[3] / 255);
          g += s[1] * (s[3] / 255);
          b += s[2] * (s[3] / 255);
          a += s[3];
        }
      }
      const avgA = a * invN;
      const idx = (y * size + x) * 4;
      if (avgA > 0.5) {
        const unpremul = 255 / avgA;
        rgba[idx] = Math.round(clamp(r * invN * unpremul, 0, 255));
        rgba[idx + 1] = Math.round(clamp(g * invN * unpremul, 0, 255));
        rgba[idx + 2] = Math.round(clamp(b * invN * unpremul, 0, 255));
        rgba[idx + 3] = Math.round(clamp(avgA, 0, 255));
      }
    }
  }
  return encodePng(size, rgba);
}

function buildMultiSizeIco(pngEntries) {
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dir = Buffer.alloc(count * 16);
  let offset = 6 + count * 16;

  pngEntries.forEach(({ size, data }, i) => {
    const base = i * 16;
    dir[base] = size >= 256 ? 0 : size;
    dir[base + 1] = size >= 256 ? 0 : size;
    dir[base + 2] = 0;
    dir[base + 3] = 0;
    dir.writeUInt16LE(1, base + 4);
    dir.writeUInt16LE(32, base + 6);
    dir.writeUInt32LE(data.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += data.length;
  });

  return Buffer.concat([header, dir, ...pngEntries.map((e) => e.data)]);
}

const p16 = renderSupersampled(16, 4);
const p32 = renderSupersampled(32, 4);
const p48 = renderSupersampled(48, 4);
const p64 = renderSupersampled(64, 4);
const p128 = renderSupersampled(128, 3);
const p256 = renderSupersampled(256, 3);

fs.writeFileSync(path.join(OUT_DIR, "32x32.png"), p32);
fs.writeFileSync(path.join(OUT_DIR, "128x128.png"), p128);
fs.writeFileSync(path.join(OUT_DIR, "128x128@2x.png"), p256);
fs.writeFileSync(
  path.join(OUT_DIR, "icon.ico"),
  buildMultiSizeIco([
    { size: 16, data: p16 },
    { size: 32, data: p32 },
    { size: 48, data: p48 },
    { size: 64, data: p64 },
    { size: 128, data: p128 },
    { size: 256, data: p256 },
  ])
);

console.log("Generated crisp multi-resolution Antik icons!");
