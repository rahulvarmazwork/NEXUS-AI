// Generates PNG + ICO brand assets for NEXUS AI from the SVG logo spec.
// Run: node scripts/gen-brand-assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', 'public');

// ---- Logo geometry (64x64 viewBox) ----
const GREEN = [15, 92, 69];    // #0F5C45
const WHITE = [255, 255, 255];
const ORANGE = [242, 140, 40]; // #F28C28
const SIZE = 64;
const RX = 16;
const SW = 7;                  // stroke width
const DOT = { x: 46, y: 13, r: 5.5 };
const SEGMENTS = [
  [21, 14, 21, 50],
  [21, 50, 43, 14],
  [43, 14, 43, 50],
];

function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx, cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function inRoundedRect(px, py, w, h, r) {
  // px,py in [0,w],[0,h]; returns signed distance-ish coverage 0..1
  const cx = Math.min(Math.max(px, r), w - r);
  const cy = Math.min(Math.max(py, r), h - r);
  return Math.hypot(px - cx, py - cy) <= r;
}

// Render at `scale` with supersampling `ss` -> returns Uint8Array RGBA w*h*4
function render(size, ss = 4) {
  const w = size, h = size;
  const buf = new Uint8Array(w * h * 4);
  const S = SIZE; // design units
  const k = size / S;
  const hw = SW / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // supersample — per-sample color, SVG layer order: green < white N < orange dot
      let rr = 0, gg = 0, bb = 0, aa = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const ux = ((x + (sx + 0.5) / ss) / k);
          const uy = ((y + (sy + 0.5) / ss) / k);
          if (!inRoundedRect(ux, uy, S, S, RX)) continue;
          const dd = Math.hypot(ux - DOT.x, uy - DOT.y);
          if (dd <= DOT.r) { rr += ORANGE[0]; gg += ORANGE[1]; bb += ORANGE[2]; aa++; continue; }
          let onStroke = false;
          for (const [x1, y1, x2, y2] of SEGMENTS) {
            if (distToSeg(ux, uy, x1, y1, x2, y2) <= hw) { onStroke = true; break; }
          }
          if (onStroke) { rr += WHITE[0]; gg += WHITE[1]; bb += WHITE[2]; aa++; continue; }
          rr += GREEN[0]; gg += GREEN[1]; bb += GREEN[2]; aa++;
        }
      }
      const i = (y * w + x) * 4;
      if (aa === 0) { buf[i + 3] = 0; continue; }
      buf[i] = Math.round(rr / aa);
      buf[i + 1] = Math.round(gg / aa);
      buf[i + 2] = Math.round(bb / aa);
      buf[i + 3] = Math.round((aa / (ss * ss)) * 255);
    }
  }
  return { w, h, data: buf };
}

// ---- Minimal PNG encoder ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG({ w, h, data }) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0; // filter: none
    Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (1 + w * 4) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---- ICO (PNG-compressed entries, Vista+ compatible) ----
function encodeICO(images) {
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(count, 4);
  const entries = [];
  let offset = 6 + 16 * count;
  for (const img of images) {
    const e = Buffer.alloc(16);
    e[0] = img.w >= 256 ? 0 : img.w;
    e[1] = img.h >= 256 ? 0 : img.h;
    e[2] = 0; e[3] = 0;
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(img.png.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += img.png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map(i => i.png)]);
}

// ---- Generate ----
const jobs = [
  { file: 'logo.png', size: 512, ss: 4 },
  { file: 'favicon-32x32.png', size: 32, ss: 8 },
  { file: 'apple-touch-icon.png', size: 180, ss: 4 },
];
for (const j of jobs) {
  const img = render(j.size, j.ss);
  const png = encodePNG(img);
  fs.writeFileSync(path.join(OUT, j.file), png);
  console.log('wrote', j.file, png.length, 'bytes');
}

// favicon.ico with 16/32/48
const icoImages = [16, 32, 48].map(s => ({ w: s, h: s, png: encodePNG(render(s, 4)) }));
fs.writeFileSync(path.join(OUT, 'favicon.ico'), encodeICO(icoImages));
console.log('wrote favicon.ico');
