/**
 * Generates the iOS app-icon and splash source images for @capacitor/assets:
 *   assets/icon-only.png   (1024×1024)
 *   assets/splash.png      (2732×2732)
 *   assets/splash-dark.png (2732×2732)
 *
 * Zero dependencies — draws the Plates weight-plate mark procedurally
 * (analytically anti-aliased circles) and encodes PNGs with Node's zlib.
 * Run: node scripts/gen-assets.mjs
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---- Brand palette (matches index.html :root tokens) ----
const BG = [0x0e, 0x11, 0x16]; // --bg
const ACCENT = [0x00, 0xe0, 0x7e]; // --accent
const ACCENT_DEEP = [0x00, 0x91, 0x55]; // --accent-deep
const RIM = [0x00, 0xc4, 0x6e]; // between accent and deep — plate rim shading

// ---- Minimal PNG encoder (RGBA8) ----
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
  // Prefix every scanline with filter byte 0 (None).
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- Renderer: the mark is a stack of anti-aliased annuli (a weight plate).
// Each ring: { r0, r1, color } filled where r0 <= dist <= r1, with a ~1.25px
// smooth edge so curves stay crisp at any size.
function render(size, plateRadius) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2, cy = size / 2, R = plateRadius;
  const rings = [
    { r0: 0, r1: R, color: ACCENT },            // main disc
    { r0: R * 0.90, r1: R, color: RIM },        // outer rim
    { r0: R * 0.56, r1: R * 0.66, color: ACCENT_DEEP }, // grip groove
    { r0: 0, r1: R * 0.34, color: BG },         // bar hole
  ];
  const AA = 1.25;
  const cov = (d, r0, r1) => {
    // Coverage of an annulus [r0, r1] at distance d with a smooth edge.
    const outer = Math.min(1, Math.max(0, (r1 - d) / AA + 0.5));
    const inner = r0 <= 0 ? 1 : Math.min(1, Math.max(0, (d - r0) / AA + 0.5));
    return outer * inner;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      let [r, g, b] = BG;
      for (const ring of rings) {
        const a = cov(d, ring.r0, ring.r1);
        if (a <= 0) continue;
        r = ring.color[0] * a + r * (1 - a);
        g = ring.color[1] * a + g * (1 - a);
        b = ring.color[2] * a + b * (1 - a);
      }
      const i = (y * size + x) * 4;
      rgba[i] = Math.round(r); rgba[i + 1] = Math.round(g);
      rgba[i + 2] = Math.round(b); rgba[i + 3] = 255;
    }
  }
  return encodePNG(size, size, rgba);
}

mkdirSync(join(root, "assets"), { recursive: true });

// Icon: plate fills most of the tile (iOS applies its own corner mask).
writeFileSync(join(root, "assets", "icon-only.png"), render(1024, 385));
console.log("assets/icon-only.png (1024×1024)");

// Splash: small centered mark on brand background; same art for dark mode.
const splash = render(2732, 300);
writeFileSync(join(root, "assets", "splash.png"), splash);
writeFileSync(join(root, "assets", "splash-dark.png"), splash);
console.log("assets/splash.png + splash-dark.png (2732×2732)");

// ---- PWA icons ----
// These live in icons/ (committed, unlike assets/) because GitHub Pages
// serves them straight from the repo root for the installable web app.
mkdirSync(join(root, "icons"), { recursive: true });
const PLATE = 0.376; // plate radius as a fraction of tile size (matches the iOS icon)
for (const size of [192, 512]) {
  writeFileSync(join(root, "icons", `icon-${size}.png`), render(size, size * PLATE));
  console.log(`icons/icon-${size}.png`);
}
// apple-touch-icon: iOS rounds the corners itself, so full-bleed art is right.
writeFileSync(join(root, "icons", "apple-touch-icon.png"), render(180, 180 * PLATE));
console.log("icons/apple-touch-icon.png (180×180)");
// Maskable: Android may crop to a circle — keep the mark inside the 80% safe
// zone so nothing important is clipped.
writeFileSync(join(root, "icons", "maskable-512.png"), render(512, 512 * 0.30));
console.log("icons/maskable-512.png (512×512, safe-zone padded)");
