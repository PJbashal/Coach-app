/**
 * Generates SherFit's app icons and splash images.
 *
 *   assets/icon-only.png        (1024)  → iOS app icon source (@capacitor/assets)
 *   assets/splash.png           (2732)  → iOS launch screen
 *   assets/splash-dark.png      (2732)
 *   icons/icon-192.png                  → PWA
 *   icons/icon-512.png                  → PWA
 *   icons/maskable-512.png              → PWA, padded for Android's circle crop
 *   icons/apple-touch-icon.png  (180)   → iOS home screen
 *
 * Zero dependencies: the mark from sherfit/brand/app-icon.svg is redrawn
 * here as geometry (a negative-space Sheru head — gold mane on charcoal)
 * and encoded with Node's zlib. Keeping it as code rather than committing
 * one-off blobs means the icons stay regenerable and can't drift from the
 * brand source.
 *
 * Run: node scripts/gen-assets.mjs
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---- Brand ----
const CHARCOAL = [0x0e, 0x0e, 0x10]; // --bg-0
const GOLD = [0xed, 0xad, 0x1f];     // --gold-500

/* ============================================================
   PNG encoder (RGBA8)
   ============================================================ */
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
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function encodePNG(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: None
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ============================================================
   Geometry — all coordinates are in the SVG's 1024 user space
   ============================================================ */

// Twelve mane circles ringing the head, then the head itself.
const MANE = [
  [841.4, 626.3, 148], [753.1, 779.1, 112], [600.3, 867.4, 148],
  [423.7, 867.4, 112], [270.9, 779.1, 148], [182.6, 626.3, 112],
  [182.6, 449.7, 148], [270.9, 296.9, 112], [423.7, 208.6, 148],
  [600.3, 208.6, 112], [753.1, 296.9, 148], [841.4, 449.7, 112],
  [512, 538, 367],
];
const FACE_CUT = [512, 552, 282];   // charcoal circle carving the negative-space face
const EYES = [[414, 502, 42], [610, 502, 42]];

// Cubic bezier flattening, used by the brows and muzzle.
function cubic(pts, p0, c1, c2, p3, steps = 18) {
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    pts.push([
      u*u*u*p0[0] + 3*u*u*t*c1[0] + 3*u*t*t*c2[0] + t*t*t*p3[0],
      u*u*u*p0[1] + 3*u*u*t*c1[1] + 3*u*t*t*c2[1] + t*t*t*p3[1],
    ]);
  }
}

// The muzzle: a rounded shield below the eyes.
function muzzlePoly() {
  const p = [[454, 632]];
  p.push([570, 632]);
  cubic(p, [570, 632], [594, 632], [607, 658], [591, 676]);
  p.push([533, 738]);
  cubic(p, [533, 738], [522, 750], [502, 750], [491, 738]);
  p.push([433, 676]);
  cubic(p, [433, 676], [417, 658], [430, 632], [454, 632]);
  return p;
}

// A brow: rounded rect rotated about its own centre.
function browPoly(x, y, w, h, rot, cx, cy) {
  const r = h / 2, pts = [], seg = 10;
  // right cap, then left cap
  for (let i = 0; i <= seg; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / seg;
    pts.push([x + w - r + Math.cos(a) * r, y + r + Math.sin(a) * r]);
  }
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / seg;
    pts.push([x + r + Math.cos(a) * r, y + r + Math.sin(a) * r]);
  }
  const t = (rot * Math.PI) / 180, cos = Math.cos(t), sin = Math.sin(t);
  return pts.map(([px, py]) => {
    const dx = px - cx, dy = py - cy;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  });
}

const BROWS = [
  browPoly(362, 383, 104, 30, 7, 414, 398),
  browPoly(558, 383, 104, 30, -7, 610, 398),
];
const MUZZLE = muzzlePoly();

function bbox(poly) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) {
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}
function pointInPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/* ============================================================
   Renderer — analytic coverage for circles (exact AA), 4×4
   supersampling inside the bounding box for the polygons.
   `inset` shrinks the artwork for maskable icons' safe zone.
   ============================================================ */
function render(size, inset = 1) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = (size / 1024) * inset;
  const off = (size - 1024 * s) / 2;
  const X = (v) => v * s + off;
  const AA = 1.1;

  const polys = [...BROWS, MUZZLE].map((p) => {
    const scaled = p.map(([x, y]) => [X(x), X(y)]);
    return { pts: scaled, box: bbox(scaled) };
  });

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const cx = px + 0.5, cy = py + 0.5;
      let [r, g, b] = CHARCOAL;

      const blendCircle = (c, color) => {
        const d = Math.hypot(cx - X(c[0]), cy - X(c[1]));
        const a = Math.min(1, Math.max(0, (c[2] * s - d) / AA + 0.5));
        if (a > 0) {
          r = color[0] * a + r * (1 - a);
          g = color[1] * a + g * (1 - a);
          b = color[2] * a + b * (1 - a);
        }
      };

      for (const c of MANE) blendCircle(c, GOLD);
      blendCircle(FACE_CUT, CHARCOAL);   // negative space carves the face
      for (const e of EYES) blendCircle(e, GOLD);

      for (const { pts, box } of polys) {
        if (cx < box[0] - 1 || cx > box[2] + 1 || cy < box[1] - 1 || cy > box[3] + 1) continue;
        let hits = 0;
        for (let sy = 0; sy < 4; sy++) {
          for (let sx = 0; sx < 4; sx++) {
            if (pointInPoly(pts, px + (sx + 0.5) / 4, py + (sy + 0.5) / 4)) hits++;
          }
        }
        const a = hits / 16;
        if (a > 0) {
          r = GOLD[0] * a + r * (1 - a);
          g = GOLD[1] * a + g * (1 - a);
          b = GOLD[2] * a + b * (1 - a);
        }
      }

      const i = (py * size + px) * 4;
      rgba[i] = Math.round(r); rgba[i + 1] = Math.round(g);
      rgba[i + 2] = Math.round(b); rgba[i + 3] = 255;
    }
  }
  return encodePNG(size, size, rgba);
}

// Splash: the mark small and centred on flat charcoal.
function renderSplash(size, markFraction) {
  return render(size, markFraction);
}

mkdirSync(join(root, "assets"), { recursive: true });
mkdirSync(join(root, "icons"), { recursive: true });

writeFileSync(join(root, "assets", "icon-only.png"), render(1024));
console.log("assets/icon-only.png (1024×1024)");

const splash = renderSplash(2732, 0.22);
writeFileSync(join(root, "assets", "splash.png"), splash);
writeFileSync(join(root, "assets", "splash-dark.png"), splash);
console.log("assets/splash.png + splash-dark.png (2732×2732)");

writeFileSync(join(root, "icons", "icon-192.png"), render(192));
writeFileSync(join(root, "icons", "icon-512.png"), render(512));
writeFileSync(join(root, "icons", "apple-touch-icon.png"), render(180));
console.log("icons/icon-192.png, icon-512.png, apple-touch-icon.png");

// Android may crop to a circle — keep the mark inside the 80% safe zone.
writeFileSync(join(root, "icons", "maskable-512.png"), render(512, 0.78));
console.log("icons/maskable-512.png (safe-zone padded)");
