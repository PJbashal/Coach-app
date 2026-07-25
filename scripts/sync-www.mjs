/**
 * sync-www.mjs
 * Builds www/ — the directory Capacitor bundles into the native iOS app.
 *
 * 1. Copies index.html (the editable single-file source of truth) to www/.
 * 2. Vendors the Nunito font: downloads the woff2 files Google Fonts serves,
 *    saves them to www/fonts/, and swaps the CDN <link> for inline
 *    @font-face CSS pointing at the local files. A native app must not
 *    depend on a CDN — offline launches would flash the system font.
 *
 * The root index.html is untouched (the web version keeps using the CDN,
 * which already has a system-font fallback). If the font download fails
 * (e.g. building offline), the CDN link is left in place and the build
 * continues — same behavior as before, just warned about.
 *
 * Runs automatically via the npm "sync" / "ios" / "cap:add:ios" scripts.
 */
import { copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync, cpSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "index.html");
const wwwDir = resolve(root, "www");

if (!existsSync(src)) {
  console.error("✗ index.html not found at project root:", src);
  process.exit(1);
}

mkdirSync(wwwDir, { recursive: true });
copyFileSync(src, resolve(wwwDir, "index.html"));
console.log("✓ Copied index.html -> www/index.html");

// Sheru + brand assets the app references at runtime.
if (existsSync(resolve(root, "sherfit"))) {
  cpSync(resolve(root, "sherfit"), resolve(wwwDir, "sherfit"), { recursive: true });
  console.log("✓ Copied sherfit/ -> www/sherfit/");
}

// ---- Vendor Anton + Archivo for offline/native use ----
const CSS_URL = "https://fonts.googleapis.com/css2?family=Anton&family=Archivo:wght@400;500;600;700;800&display=swap";
// A modern-browser UA makes Google return woff2 sources.
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

try {
  const cssRes = await fetch(CSS_URL, { headers: { "User-Agent": UA } });
  if (!cssRes.ok) throw new Error(`fonts CSS HTTP ${cssRes.status}`);
  const css = await cssRes.text();

  // Keep only the latin + latin-ext subsets (the app is English-only);
  // each @font-face block is preceded by a `/* subset */` comment.
  const blocks = css.split(/\/\*\s*([a-z-]+)\s*\*\//).slice(1); // [subset, block, subset, block, ...]
  let kept = "";
  for (let i = 0; i < blocks.length; i += 2) {
    if (blocks[i] === "latin" || blocks[i] === "latin-ext") kept += blocks[i + 1];
  }
  if (!kept) throw new Error("no latin @font-face blocks found");

  mkdirSync(resolve(wwwDir, "fonts"), { recursive: true });
  const urls = [...new Set([...kept.matchAll(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)].map(m => m[1]))];
  let n = 0;
  for (const url of urls) {
    const file = `font-${n++}.woff2`;
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`font file HTTP ${res.status}`);
    writeFileSync(resolve(wwwDir, "fonts", file), Buffer.from(await res.arrayBuffer()));
    kept = kept.replaceAll(url, `fonts/${file}`);
  }

  // Swap the CDN link (and its preconnects) for the inlined local CSS.
  let html = readFileSync(resolve(wwwDir, "index.html"), "utf8");
  const before = html.length;
  html = html
    .replace(/<link rel="preconnect" href="https:\/\/fonts\.[^"]+"[^>]*>\s*/g, "")
    .replace(
      /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*">/,
      `<style>/* Anton + Archivo, vendored for offline/native use */\n${kept}</style>`
    );
  if (html.length === before) throw new Error("font <link> tag not found to replace");
  writeFileSync(resolve(wwwDir, "index.html"), html);
  console.log(`✓ Vendored fonts: ${urls.length} woff2 file(s) -> www/fonts/, CDN link inlined`);
} catch (e) {
  console.warn(`⚠ Could not vendor fonts (${e.message}) — keeping the Google Fonts CDN link. Native builds will need network for webfonts; system-font fallback still applies.`);
}
