import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const masterSvg = await readFile(
  path.join(root, "assets/brand/pixelparity-mark.svg"),
  "utf8",
);
const iconsDir = path.join(root, "assets/icons");

// 128×128: Chrome Web Store spec (96×96 icon centered with 16px transparent margin)
await sharp(Buffer.from(masterSvg), { density: 576 })
  .resize(128, 128)
  .png({ compressionLevel: 9, effort: 10 })
  .toFile(path.join(iconsDir, "icon128.png"));

// 48×48: tight toolbar framing from master vector
const toolbarSvg = masterSvg
  .replace('viewBox="0 0 128 128"', 'viewBox="13 13 102 102"')
  .replace('<g filter="url(#shadow)">', "<g>");

await sharp(Buffer.from(toolbarSvg), { density: 576 })
  .resize(48, 48)
  .png({ compressionLevel: 9, effort: 10 })
  .toFile(path.join(iconsDir, "icon48.png"));

// 32×32 & 16×16: bold toolbar-optimized geometry for crisp low-DPI rendering
const compactSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="13 13 102 102">
  <defs>
    <linearGradient id="bezel" x1="16" y1="16" x2="112" y2="112" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#2c4a82"/>
      <stop offset="0.5" stop-color="#11234a"/>
      <stop offset="1" stop-color="#1e438a"/>
    </linearGradient>
    <linearGradient id="face" x1="20" y1="20" x2="108" y2="108" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#081124"/>
      <stop offset="0.5" stop-color="#0e224d"/>
      <stop offset="1" stop-color="#1b4696"/>
    </linearGradient>
  </defs>
  <rect x="15" y="15" width="98" height="98" rx="24" fill="url(#bezel)" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="2.5"/>
  <rect x="21" y="21" width="86" height="86" rx="18" fill="url(#face)"/>
  <rect x="58" y="51" width="15" height="15" rx="2.5" fill="#22d3ee"/>
  <path fill="#ffffff" d="M39 32h32c12.5 0 21 8 21 20v12c0 12-8.5 20-21 20H57V71h13.5c5 0 8-3 8-7.5v-11c0-4.5-3-7.5-8-7.5H52v51H39Z"/>
</svg>`;

for (const size of [32, 16]) {
  await sharp(Buffer.from(compactSvg), { density: 576 })
    .resize(size, size)
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(path.join(iconsDir, `icon${size}.png`));
}

console.log(`Generated icon16, icon32, icon48, and icon128 in ${iconsDir}.`);
