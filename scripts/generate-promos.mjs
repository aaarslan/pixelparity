import { mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destination = path.join(root, "store/assets/promos");

const [brandSvg, promoBackdrop, inspectionSlide] = await Promise.all([
  readFile(path.join(root, "assets/brand/pixelparity-mark.svg")),
  readFile(path.join(root, "store/source/backdrop-promo.jpg")),
  readFile(path.join(root, "store/assets/screenshots/03-element-inspection.png")),
]);

const logoPng = await sharp(brandSvg, { density: 576 }).resize(160, 160).png().toBuffer();

// Extract crisp real-extension panel crop (Layout Box Model + Contrast card) from 03-element-inspection.png
// Panel starts at x=860 (40 + 820), y=128 (100 header + 28 chrome bar), width=380, height=580
const panelCrop = await sharp(inspectionSlide)
  .extract({ left: 860, top: 128, width: 380, height: 590 })
  .resize(342, 531)
  .png()
  .toBuffer();

// Extract crisp real on-page Box Model + 24px distance redline crop from 03-element-inspection.png
const pageCalloutCrop = await sharp(inspectionSlide)
  .extract({ left: 82, top: 556, width: 396, height: 222 })
  .resize(288, 162)
  .png()
  .toBuffer();

const logoUri = `data:image/png;base64,${logoPng.toString("base64")}`;
const backdropUri = `data:image/jpeg;base64,${promoBackdrop.toString("base64")}`;
const panelUri = `data:image/png;base64,${panelCrop.toString("base64")}`;
const pageCalloutUri = `data:image/png;base64,${pageCalloutCrop.toString("base64")}`;

function marqueeHtml() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1400px;
    height: 560px;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif;
    background: #070b14;
    color: #f8fafc;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    position: relative;
    width: 1400px;
    height: 560px;
    background: url("${backdropUri}") center / cover no-repeat;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 54px;
  }
  .canvas::before {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, rgba(6, 10, 20, 0.86) 0%, rgba(7, 12, 24, 0.56) 52%, rgba(7, 12, 24, 0.22) 100%);
    pointer-events: none;
  }
  .canvas::after {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 3px;
    background: linear-gradient(90deg, #3b82f6 0%, #22d3ee 55%, rgba(34, 211, 238, 0.15) 100%);
  }
  .copy {
    position: relative;
    z-index: 2;
    width: 600px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .brand-row img {
    width: 68px;
    height: 68px;
    filter: drop-shadow(0 10px 24px rgba(14, 165, 233, 0.32));
  }
  .brand-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .brand-name {
    font-size: 34px;
    font-weight: 760;
    letter-spacing: -0.03em;
    line-height: 1;
    color: #f8fafc;
  }
  .brand-badge {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #38bdf8;
    text-transform: uppercase;
  }
  h1 {
    font-size: 62px;
    font-weight: 780;
    letter-spacing: -0.035em;
    line-height: 1.03;
    color: #ffffff;
  }
  h1 .accent {
    background: linear-gradient(90deg, #7dd3fc 0%, #22d3ee 55%, #34d399 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .subtitle {
    font-size: 20px;
    font-weight: 440;
    line-height: 1.45;
    color: #cbd5e1;
    max-width: 560px;
  }
  .pills {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 6px;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.78);
    border: 1px solid rgba(148, 184, 232, 0.28);
    font-size: 13px;
    font-weight: 600;
    color: #e2e8f0;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }
  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
  }
  .dot--blue { background: #38bdf8; box-shadow: 0 0 8px #38bdf8; }
  .dot--green { background: #34d399; box-shadow: 0 0 8px #34d399; }
  .dot--amber { background: #fbbf24; box-shadow: 0 0 8px #fbbf24; }

  .showcase {
    position: relative;
    z-index: 2;
    width: 660px;
    height: 560px;
  }
  .panel-card {
    position: absolute;
    right: 0;
    top: 32px;
    width: 344px;
    height: 530px;
    border-radius: 16px 16px 0 0;
    overflow: hidden;
    border: 1px solid rgba(125, 211, 252, 0.34);
    border-bottom: none;
    background: #0b0f17;
    box-shadow:
      0 0 42px rgba(34, 211, 238, 0.2),
      0 26px 64px rgba(2, 6, 23, 0.85);
  }
  .panel-card img {
    width: 342px;
    height: 531px;
    display: block;
  }
  .callout-card {
    position: absolute;
    left: 6px;
    bottom: 58px;
    width: 290px;
    height: 164px;
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid rgba(125, 211, 252, 0.42);
    background: #f8f7f3;
    box-shadow:
      0 0 28px rgba(56, 189, 248, 0.22),
      0 22px 48px rgba(2, 6, 23, 0.82);
  }
  .callout-card img {
    width: 288px;
    height: 162px;
    display: block;
  }
  .float-chip {
    position: absolute;
    left: 6px;
    top: 186px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 13px;
    border-radius: 10px;
    background: rgba(11, 18, 34, 0.94);
    border: 1px solid rgba(52, 211, 153, 0.48);
    box-shadow: 0 14px 32px rgba(2, 6, 23, 0.72);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 13px;
    font-weight: 700;
    color: #6ee7b7;
  }
  .float-chip--rose {
    left: 6px;
    top: 242px;
    border-color: rgba(244, 63, 94, 0.54);
    color: #fda4af;
  }
  .float-badge {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="copy">
      <div class="brand-row">
        <img src="${logoUri}" alt="" />
        <div class="brand-meta">
          <span class="brand-name">PixelParity</span>
          <span class="brand-badge">CHROME SIDE PANEL TOOLKIT</span>
        </div>
      </div>
      <h1>Inspect. Align.<br /><span class="accent">Capture.</span></h1>
      <p class="subtitle">Responsive grids, box model, WCAG contrast &amp; local PNG screenshots right beside any page.</p>
      <div class="pills">
        <span class="pill"><i class="dot dot--blue"></i>Grids &amp; Rulers</span>
        <span class="pill"><i class="dot dot--green"></i>Box Model &amp; Contrast</span>
        <span class="pill"><i class="dot dot--amber"></i>100% Local · Zero Telemetry</span>
      </div>
    </div>
    <div class="showcase">
      <div class="panel-card"><img src="${panelUri}" alt="" /></div>
      <div class="float-chip"><i class="float-badge"></i>12.34:1 · WCAG AAA</div>
      <div class="float-chip float-chip--rose"><i class="float-badge"></i>24 px distance guide</div>
      <div class="callout-card"><img src="${pageCalloutUri}" alt="" /></div>
    </div>
  </div>
</body>
</html>`;
}

function smallTileHtml() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 440px;
    height: 280px;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif;
    background: #070b14;
    color: #f8fafc;
    -webkit-font-smoothing: antialiased;
  }
  .tile {
    position: relative;
    width: 440px;
    height: 280px;
    background: url("${backdropUri}") 75% center / cover no-repeat;
    padding: 24px 26px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .tile::before {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(110deg, rgba(6, 10, 20, 0.88) 0%, rgba(7, 13, 28, 0.68) 58%, rgba(7, 13, 28, 0.24) 100%);
    pointer-events: none;
  }
  .tile::after {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 3px;
    background: linear-gradient(90deg, #3b82f6 0%, #22d3ee 75%, rgba(34, 211, 238, 0.15) 100%);
  }
  .top {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 11px;
  }
  .brand img {
    width: 48px;
    height: 48px;
    filter: drop-shadow(0 6px 14px rgba(14, 165, 233, 0.32));
  }
  .brand-name {
    font-size: 24px;
    font-weight: 760;
    letter-spacing: -0.03em;
    color: #ffffff;
  }
  .version-pill {
    padding: 4px 9px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.78);
    border: 1px solid rgba(56, 189, 248, 0.36);
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #7dd3fc;
    text-transform: uppercase;
  }
  .mid {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
  }
  h1 {
    font-size: 35px;
    font-weight: 780;
    letter-spacing: -0.035em;
    line-height: 1.06;
    color: #ffffff;
  }
  h1 .accent {
    background: linear-gradient(90deg, #7dd3fc 0%, #22d3ee 65%, #34d399 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .mini-stack {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
    padding-bottom: 4px;
  }
  .mini-chip {
    padding: 4px 8px;
    border-radius: 7px;
    background: rgba(11, 18, 34, 0.88);
    border: 1px solid rgba(148, 184, 232, 0.3);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10.5px;
    font-weight: 700;
    color: #bae6fd;
    box-shadow: 0 6px 14px rgba(2, 6, 23, 0.55);
  }
  .mini-chip--green {
    border-color: rgba(52, 211, 153, 0.48);
    color: #6ee7b7;
  }
  .mini-chip--rose {
    border-color: rgba(244, 63, 94, 0.48);
    color: #fda4af;
  }
  .foot {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 12px;
    border-top: 1px solid rgba(148, 184, 232, 0.18);
    font-size: 12.5px;
    font-weight: 520;
    color: #cbd5e1;
  }
  .local-tag {
    font-size: 11px;
    font-weight: 650;
    color: #7dd3fc;
  }
</style>
</head>
<body>
  <div class="tile">
    <div class="top">
      <div class="brand">
        <img src="${logoUri}" alt="" />
        <span class="brand-name">PixelParity</span>
      </div>
      <span class="version-pill">LOCAL-FIRST</span>
    </div>
    <div class="mid">
      <h1>Inspect. Align.<br /><span class="accent">Capture.</span></h1>
      <div class="mini-stack">
        <span class="mini-chip">12-col grid</span>
        <span class="mini-chip mini-chip--green">AAA contrast</span>
        <span class="mini-chip mini-chip--rose">24 px gap</span>
      </div>
    </div>
    <div class="foot">
      <span>Layout grids, box model &amp; PNGs</span>
      <span class="local-tag">Zero telemetry</span>
    </div>
  </div>
</body>
</html>`;
}

await mkdir(path.dirname(destination), { recursive: true });
const staged = await mkdtemp(path.join(path.dirname(destination), ".promos-stage-"));
const backup = `${staged}-previous`;
let previousMoved = false;
let browser;
try {
  browser = await puppeteer.launch({
    executablePath:
      process.env.PUPPETEER_EXECUTABLE_PATH || (await puppeteer.executablePath()),
    headless: true,
    args: ["--no-first-run", "--no-default-browser-check"],
  });
  const page = await browser.newPage();

  for (const item of [
    { filename: "small-tile-440x280.png", width: 440, height: 280, html: smallTileHtml() },
    { filename: "marquee-1400x560.png", width: 1400, height: 560, html: marqueeHtml() },
  ]) {
    await page.setViewport({
      width: item.width,
      height: item.height,
      deviceScaleFactor: 1,
    });
    await page.setContent(item.html, { waitUntil: "load" });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    const rendered = await page.screenshot({
      type: "png",
      captureBeyondViewport: false,
    });
    const output = path.join(staged, item.filename);
    await sharp(rendered)
      .removeAlpha()
      .png({ compressionLevel: 9, effort: 10 })
      .toFile(output);
    const metadata = await sharp(output).metadata();
    if (
      metadata.width !== item.width ||
      metadata.height !== item.height ||
      metadata.hasAlpha
    ) {
      throw new Error(`Invalid promotional image: ${item.filename}`);
    }
  }

  await browser.close();
  browser = null;

  try {
    await rename(destination, backup);
    previousMoved = true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  try {
    await rename(staged, destination);
  } catch (error) {
    if (previousMoved) await rename(backup, destination);
    throw error;
  }
  if (previousMoved) await rm(backup, { recursive: true, force: true });
  console.log(
    `Generated studio 440×280 and 1400×560 promotional artwork in ${destination}.`,
  );
} finally {
  if (browser) await browser.close().catch(() => {});
  await rm(staged, { recursive: true, force: true });
}
