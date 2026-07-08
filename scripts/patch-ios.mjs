/**
 * Patches the generated ios/App/App/Info.plist with the usage-description
 * strings Apple requires (missing ones are an automatic App Review rejection)
 * plus the export-compliance flag so TestFlight builds don't stall on the
 * encryption questionnaire.
 *
 * The ios/ folder is generated (npx cap add ios) and not committed, so this
 * runs right after it in CI / local setup: `npm run cap:add:ios` calls it.
 * Idempotent — keys already present are left untouched.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const plistPath = join(root, "ios", "App", "App", "Info.plist");

if (!existsSync(plistPath)) {
  console.error("ios/App/App/Info.plist not found — run `npx cap add ios` first.");
  process.exit(1);
}

const ENTRIES = {
  NSCameraUsageDescription:
    "Plates uses the camera to scan food barcodes and analyze meal photos for nutrition logging.",
  NSHealthShareUsageDescription:
    "Plates reads your body weight from Apple Health to keep your profile up to date.",
  NSHealthUpdateUsageDescription:
    "Plates saves your finished strength-training workouts to Apple Health.",
  // Plates uses only standard HTTPS (exempt encryption) — declaring it here
  // skips the manual export-compliance question on every TestFlight upload.
  ITSAppUsesNonExemptEncryption: false,
};

let plist = readFileSync(plistPath, "utf8");
let added = 0;
for (const [key, value] of Object.entries(ENTRIES)) {
  if (plist.includes(`<key>${key}</key>`)) continue;
  const xml =
    typeof value === "boolean"
      ? `  <key>${key}</key>\n  <${value}/>\n`
      : `  <key>${key}</key>\n  <string>${value}</string>\n`;
  plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, `${xml}</dict>\n</plist>\n`);
  added++;
}
writeFileSync(plistPath, plist);
console.log(added ? `Info.plist: added ${added} key(s).` : "Info.plist: already patched.");
