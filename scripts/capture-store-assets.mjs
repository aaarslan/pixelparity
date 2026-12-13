import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destination = path.join(root, "store/assets/screenshots");
const fixtureViewport = { width: 820, height: 672, deviceScaleFactor: 1 };
const panelViewport = { width: 380, height: 672, deviceScaleFactor: 1 };

const slides = [
  {
    filename: "01-inspect.png",
    section: "inspect",
    eyebrow: "LIVE RESPONSIVE INSPECTOR",
    title: "Viewport, Zoom & Breakpoints — Live",
    subtitle:
      "Track layout & visual viewports, DPR, horizontal overflow, and breakpoint ranges beside any site.",
    chips: ["Live Viewport & Zoom", "1-Click Overflow Check"],
  },
  {
    filename: "02-layout-grid.png",
    section: "layout",
    eyebrow: "ALIGNMENT GRIDS & RULERS",
    title: "Column, Square & Baseline Grids",
    subtitle:
      "Overlay customizable grids with live column-width readouts and pointer-tracking CSS-pixel rulers.",
    chips: ["4 Presets + Custom", "Live Ruler Hairlines"],
  },
  {
    filename: "03-element-inspection.png",
    section: "layout",
    eyebrow: "BOX MODEL, DISTANCES & CONTRAST",
    title: "Inspect Spacing, Type & WCAG Contrast",
    subtitle:
      "Hover for color-coded box models and AA/AAA contrast; lock an element to measure distances to neighbors.",
    chips: ["Lock & Measure Gaps", "Local WCAG AA / AAA"],
  },
  {
    filename: "04-capture.png",
    section: "capture",
    eyebrow: "LOCAL PNG SCREENSHOTS",
    title: "Viewport, Region, Element & Full-Page",
    subtitle:
      "Capture clean local PNGs with Fit / 1:1 pixel preview zoom, optional overlay inclusion, and instant copy.",
    chips: ["Fit / 1:1 px Preview", "100% Local · No Upload"],
  },
  {
    filename: "05-compare-export.png",
    section: "export",
    eyebrow: "BASELINES & DEVELOPER EXPORTS",
    title: "Compare Deltas & Export Bug Reports",
    subtitle:
      "Hold an in-memory baseline to track resize deltas and copy JSON, CSS vars, Markdown, TSV, or issue reports.",
    chips: ["Live Baseline Deltas", "Issue-Ready Markdown"],
  },
];

async function replaceDirectory(staged, target) {
  const backup = `${staged}-previous`;
  let previousMoved = false;
  try {
    await rename(target, backup);
    previousMoved = true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  try {
    await rename(staged, target);
  } catch (error) {
    if (previousMoved) await rename(backup, target);
    throw error;
  }
  if (previousMoved)
    await rm(backup, { recursive: true, force: true }).catch(() =>
      console.warn(`New screenshots are published; remove the old backup at ${backup}.`),
    );
}

async function metricMatches(page, width, height) {
  try {
    await page.waitForFunction(
      (expectedWidth, expectedHeight) => {
        const value = document
          .querySelector('[data-metric="layout-viewport"] .primary-value')
          ?.textContent?.replace(/\s+/g, " ")
          .trim();
        return value?.startsWith(`${expectedWidth} × ${expectedHeight}`);
      },
      { timeout: 10_000 },
      width,
      height,
    );
  } catch (error) {
    const actual = await page.evaluate(
      () =>
        document
          .querySelector('[data-metric="layout-viewport"] .primary-value')
          ?.textContent?.replace(/\s+/g, " ")
          .trim() ?? "(missing)",
    );
    throw new Error(
      `Expected metric ${width} × ${height}, observed ${actual}: ${error.message}`,
    );
  }
}

async function chooseSection(panel, section) {
  await panel.click(`.panel-nav button[data-section="${section}"]`);
  await panel.waitForSelector(
    `.panel-nav button[data-section="${section}"][aria-current="page"]`,
  );
  await panel.$eval(".panel-main", (element) =>
    element.scrollTo({ top: 0, behavior: "instant" }),
  );
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
}

async function fitNativeViewport(page, width, height) {
  await page.setViewport(null);
  const session = await page.createCDPSession();
  try {
    const { windowId } = await session.send("Browser.getWindowForTarget");
    await session.send("Browser.setWindowBounds", {
      windowId,
      bounds: { windowState: "normal" },
    });
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const actual = await page.evaluate(() => ({
        width: innerWidth,
        height: innerHeight,
        dpr: devicePixelRatio,
      }));
      if (actual.dpr !== 1)
        throw new Error(
          `Native Chrome device scale must be 1 for unscaled store images; received ${actual.dpr}.`,
        );
      if (actual.width === width && actual.height === height) return actual;
      const { bounds } = await session.send("Browser.getWindowBounds", { windowId });
      if (typeof bounds.width !== "number" || typeof bounds.height !== "number")
        throw new Error("Chrome did not expose its native window dimensions.");
      await session.send("Browser.setWindowBounds", {
        windowId,
        bounds: {
          width: bounds.width + width - actual.width,
          height: bounds.height + height - actual.height,
        },
      });
      try {
        await page.waitForFunction(
          (expectedWidth, expectedHeight) =>
            innerWidth === expectedWidth && innerHeight === expectedHeight,
          { timeout: 1_500 },
          width,
          height,
        );
      } catch (error) {
        if (error.name !== "TimeoutError") throw error;
      }
    }
    const actual = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    throw new Error(
      `Could not obtain a native ${width}×${height} fixture viewport; Chrome provided ${actual.width}×${actual.height}. No screenshots will be resized.`,
    );
  } finally {
    await session.detach();
  }
}

async function assertViewport(page, expected, label) {
  const actual = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
    deviceScaleFactor: devicePixelRatio,
  }));
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${label} viewport is ${JSON.stringify(actual)}; expected ${JSON.stringify(expected)}.`,
    );
  }
}

async function assertInspectedTab(panel, origin) {
  const actual = await panel.evaluate(async () => {
    const tabId = Number(new URLSearchParams(location.search).get("tabId"));
    const tab = await chrome.tabs.get(tabId);
    const windowInfo = await chrome.windows.get(tab.windowId);
    return { active: tab.active, focused: windowInfo.focused, url: tab.url, tabId };
  });
  if (!actual.active || !actual.focused || actual.url !== `${origin}/fixture.html`) {
    throw new Error(
      "The real inspected fixture tab must remain active in its focused Chrome window.",
    );
  }
  return actual.tabId;
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildShowcaseHtml({ slide, backdropUri, logoUri, fixtureUri, panelUri }) {
  const chipsHtml = slide.chips
    .map((chip) => `<span class="chip"><i class="chip-dot"></i>${escapeHtml(chip)}</span>`)
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1280px;
    height: 800px;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif;
    background: #070b14;
    color: #f8fafc;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    position: relative;
    width: 1280px;
    height: 800px;
    background: url("${backdropUri}") center / cover no-repeat;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .stage::before {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(6, 10, 20, 0.72) 0%, rgba(7, 12, 24, 0.25) 26%, rgba(6, 10, 20, 0.35) 100%);
    pointer-events: none;
  }
  .header {
    position: relative;
    z-index: 2;
    width: 1200px;
    height: 100px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    padding: 4px 2px 2px;
  }
  .brand-copy {
    display: flex;
    align-items: center;
    gap: 16px;
    min-width: 0;
  }
  .logo-badge {
    width: 52px;
    height: 52px;
    flex: 0 0 52px;
    display: grid;
    place-items: center;
    filter: drop-shadow(0 8px 18px rgba(14, 165, 233, 0.28));
  }
  .logo-badge img {
    width: 52px;
    height: 52px;
    display: block;
  }
  .titles {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .eyebrow {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #38bdf8;
    text-transform: uppercase;
  }
  h1 {
    font-size: 27px;
    font-weight: 720;
    letter-spacing: -0.025em;
    line-height: 1.12;
    color: #f8fafc;
  }
  .subtitle {
    font-size: 13.5px;
    font-weight: 450;
    color: #9fb3cc;
    letter-spacing: -0.005em;
  }
  .chips {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 13px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.72);
    border: 1px solid rgba(125, 211, 252, 0.26);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 6px 16px rgba(2, 6, 23, 0.35);
    font-size: 12px;
    font-weight: 600;
    color: #e2e8f0;
    white-space: nowrap;
  }
  .chip-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #38bdf8;
    box-shadow: 0 0 8px #38bdf8;
  }
  .window {
    position: relative;
    z-index: 2;
    width: 1200px;
    height: 700px;
    border-radius: 14px 14px 0 0;
    overflow: hidden;
    background: #0b0f17;
    border: 1px solid rgba(148, 184, 232, 0.28);
    border-bottom: none;
    box-shadow:
      0 -2px 32px rgba(56, 189, 248, 0.16),
      0 24px 64px rgba(2, 6, 23, 0.82);
    display: flex;
    flex-direction: column;
  }
  .chrome-bar {
    height: 28px;
    flex: 0 0 28px;
    background: linear-gradient(180deg, #171e2e 0%, #101624 100%);
    border-bottom: 1px solid rgba(148, 163, 184, 0.18);
    display: grid;
    grid-template-columns: 820px 380px;
    align-items: center;
  }
  .chrome-left {
    display: flex;
    align-items: center;
    padding: 0 12px;
    gap: 12px;
    position: relative;
  }
  .dots {
    display: flex;
    gap: 6px;
  }
  .dots span {
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }
  .dots span:nth-child(1) { background: #ff5f57; }
  .dots span:nth-child(2) { background: #febc2e; }
  .dots span:nth-child(3) { background: #28c840; }
  .url-pill {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    height: 18px;
    padding: 0 14px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.85);
    border: 1px solid rgba(148, 163, 184, 0.16);
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 500;
    color: #94a3b8;
  }
  .url-lock {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #34d399;
  }
  .chrome-right {
    height: 100%;
    border-left: 1px solid rgba(148, 163, 184, 0.18);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px;
    background: #0d1320;
    font-size: 11px;
    font-weight: 600;
    color: #cbd5e1;
  }
  .side-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .side-pill img {
    width: 14px;
    height: 14px;
    border-radius: 3px;
  }
  .side-tag {
    font-size: 10px;
    font-weight: 600;
    color: #64748b;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .viewport-row {
    width: 1200px;
    height: 672px;
    display: flex;
    background: #0b0f17;
  }
  .fixture-pane {
    width: 820px;
    height: 672px;
    display: block;
    flex: 0 0 820px;
  }
  .panel-pane {
    width: 380px;
    height: 672px;
    display: block;
    flex: 0 0 380px;
    border-left: 1px solid rgba(148, 163, 184, 0.18);
  }
</style>
</head>
<body>
  <div class="stage">
    <header class="header">
      <div class="brand-copy">
        <div class="logo-badge"><img src="${logoUri}" alt="" /></div>
        <div class="titles">
          <span class="eyebrow">${escapeHtml(slide.eyebrow)}</span>
          <h1>${escapeHtml(slide.title)}</h1>
          <p class="subtitle">${escapeHtml(slide.subtitle)}</p>
        </div>
      </div>
      <div class="chips">${chipsHtml}</div>
    </header>
    <div class="window">
      <div class="chrome-bar">
        <div class="chrome-left">
          <div class="dots"><span></span><span></span><span></span></div>
          <div class="url-pill"><span class="url-lock"></span>forma.studio</div>
        </div>
        <div class="chrome-right">
          <span class="side-pill"><img src="${logoUri}" alt="" />PixelParity</span>
          <span class="side-tag">Side Panel</span>
        </div>
      </div>
      <div class="viewport-row">
        <img class="fixture-pane" src="${fixtureUri}" alt="" />
        <img class="panel-pane" src="${panelUri}" alt="" />
      </div>
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  const [manifestBytes, fixture, stageBackdrop, brandSvg] = await Promise.all([
    readFile(path.join(root, "dist/manifest.json")),
    readFile(path.join(root, "store/source/fixture.html")),
    readFile(path.join(root, "store/source/backdrop-stage.jpg")),
    readFile(path.join(root, "assets/brand/pixelparity-mark.svg")),
  ]);
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  if (manifest.manifest_version !== 3 || !manifest.side_panel) {
    throw new Error(
      "Build the current PixelParity extension before generating store screenshots.",
    );
  }
  const logoPng = await sharp(brandSvg, { density: 576 }).resize(128, 128).png().toBuffer();
  const backdropUri = `data:image/jpeg;base64,${stageBackdrop.toString("base64")}`;
  const logoUri = `data:image/png;base64,${logoPng.toString("base64")}`;

  await mkdir(path.dirname(destination), { recursive: true });
  const staged = await mkdtemp(path.join(path.dirname(destination), ".screenshots-stage-"));
  let browser;
  let compositorBrowser;
  let server;
  const externalRequests = new Set();
  const evidence = [];
  try {
    server = createServer((request, response) => {
      const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
      if (pathname === "/favicon.ico") {
        response.writeHead(204);
        response.end();
      } else if (pathname === "/fixture.html") {
        response.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
        });
        response.end(fixture);
      } else {
        response.writeHead(404);
        response.end("Not found");
      }
    });
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("The fixture server did not bind.");
    const origin = `http://127.0.0.1:${address.port}`;
    const executablePath =
      process.env.PUPPETEER_EXECUTABLE_PATH || (await puppeteer.executablePath());

    browser = await puppeteer.launch({
      executablePath,
      headless: false,
      enableExtensions: true,
      defaultViewport: null,
      args: [
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-component-update",
        "--window-size=1320,860",
        "--force-device-scale-factor=1",
      ],
    });
    compositorBrowser = await puppeteer.launch({
      executablePath,
      headless: true,
      defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 1 },
      args: ["--no-first-run", "--no-default-browser-check"],
    });
    const compositorPage = await compositorBrowser.newPage();

    const observeRequests = (page) => {
      page.on("request", (request) => {
        if (/^https?:/i.test(request.url()) && new URL(request.url()).origin !== origin) {
          externalRequests.add(request.url());
        }
      });
    };
    const extensionId = await browser.installExtension(path.join(root, "dist"));
    const extension = (await browser.extensions()).get(extensionId);
    if (!extension) throw new Error("The unpacked extension did not install.");
    const fixturePage = await browser.newPage();
    observeRequests(fixturePage);
    await fitNativeViewport(fixturePage, fixtureViewport.width, fixtureViewport.height);
    await fixturePage.goto(`${origin}/fixture.html`, { waitUntil: "networkidle0" });
    await fixturePage.waitForSelector(".feature-card");
    await fixturePage.bringToFront();
    const popupTargetPromise = browser.waitForTarget(
      (target) => target.url().startsWith(`chrome-extension://${extensionId}/popup.html`),
      { timeout: 10_000 },
    );
    await fixturePage.triggerExtensionAction(extension);
    const popup = await (await popupTargetPromise).asPage();
    observeRequests(popup);
    await popup.waitForSelector('[data-metric="layout-viewport"]');
    await metricMatches(popup, fixtureViewport.width, fixtureViewport.height);
    await popup.click('button[aria-label="Open settings"]');
    await popup.select('select[name="theme"]', "dark");
    await popup.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await popup.select('select[name="density"]', "compact");
    await popup.waitForFunction(
      () =>
        document.documentElement.dataset.theme === "dark" &&
        document.documentElement.dataset.density === "compact",
    );
    await popup.click('button[aria-label="Back to metrics"]');
    const panelTargetPromise = browser.waitForTarget(
      (target) =>
        target.url().startsWith(`chrome-extension://${extensionId}/sidepanel.html?tabId=`),
      { timeout: 10_000 },
    );
    await popup.waitForSelector(".action-dock .button--primary:not([disabled])");
    await popup.click(".action-dock .button--primary");
    const panel = await (await panelTargetPromise).asPage();
    observeRequests(panel);
    await panel.waitForSelector(".connection-pill--live", { timeout: 10_000 });
    await panel.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await new Promise((resolve) => setTimeout(resolve, 400));
    await fitNativeViewport(fixturePage, fixtureViewport.width, fixtureViewport.height);
    await fixturePage.bringToFront();
    await metricMatches(panel, fixtureViewport.width, fixtureViewport.height);
    const inspectedTabId = await assertInspectedTab(panel, origin);

    const captureState = async (slide, verified) => {
      await panel.waitForSelector(".connection-pill--live");
      await panel.waitForSelector(
        `.panel-nav button[data-section="${slide.section}"][aria-current="page"]`,
      );
      await assertViewport(fixturePage, fixtureViewport, "Fixture");
      await assertInspectedTab(panel, origin);
      const dismissToast = await panel.$(".toast-close");
      if (dismissToast) {
        await dismissToast.click();
        await dismissToast.dispose();
      }
      await settle(fixturePage);
      await settle(panel);
      if (externalRequests.size)
        throw new Error(
          `Unexpected external requests: ${[...externalRequests].join(", ")}`,
        );
      const fixtureImage = await fixturePage.screenshot({
        type: "png",
        captureBeyondViewport: false,
      });
      const panelImage = await panel.screenshot({
        type: "png",
        captureBeyondViewport: false,
      });
      const [fixtureMetadata, panelMetadata] = await Promise.all([
        sharp(fixtureImage).metadata(),
        sharp(panelImage).metadata(),
      ]);
      if (
        fixtureMetadata.width !== fixtureViewport.width ||
        fixtureMetadata.height !== fixtureViewport.height
      ) {
        throw new Error(
          `Unexpected fixture screenshot dimensions: ${fixtureMetadata.width}×${fixtureMetadata.height}.`,
        );
      }
      const panelFitted =
        panelMetadata.width === panelViewport.width &&
        panelMetadata.height === panelViewport.height
          ? panelImage
          : await sharp(panelImage)
              .resize(panelViewport.width, panelViewport.height, {
                fit: "contain",
                position: "top",
                background: "#0b0f17",
              })
              .png()
              .toBuffer();

      const html = buildShowcaseHtml({
        slide,
        backdropUri,
        logoUri,
        fixtureUri: `data:image/png;base64,${Buffer.from(fixtureImage).toString("base64")}`,
        panelUri: `data:image/png;base64,${Buffer.from(panelFitted).toString("base64")}`,
      });
      await compositorPage.setContent(html, { waitUntil: "load" });
      await settle(compositorPage);
      const rendered = await compositorPage.screenshot({
        type: "png",
        captureBeyondViewport: false,
      });
      const output = await sharp(rendered)
        .removeAlpha()
        .png({ compressionLevel: 9, effort: 10 })
        .toBuffer();
      await writeFile(path.join(staged, slide.filename), output);
      evidence.push({
        filename: slide.filename,
        section: slide.section,
        verified,
        sha256: createHash("sha256").update(output).digest("hex"),
      });
      console.log(`Captured polished real-extension showcase: ${slide.filename}`);
    };

    await chooseSection(panel, "inspect");
    await metricMatches(panel, fixtureViewport.width, fixtureViewport.height);
    await captureState(slides[0], {
      viewport: [fixtureViewport.width, fixtureViewport.height],
      live: true,
    });

    await chooseSection(panel, "layout");
    await panel.waitForSelector(".layout-presets button:not([disabled])");
    await panel.click(".layout-presets button:first-of-type");
    await panel.waitForSelector(
      'button[aria-label="Show grid overlay"][aria-checked="true"]',
    );
    await panel.click('button[role="switch"][aria-label="Show page rulers"]');
    await panel.waitForSelector(
      'button[aria-label="Show page rulers"][aria-checked="true"]',
    );
    await fixturePage.waitForSelector("[data-pixelparity-overlay]", { visible: true });
    await fixturePage.mouse.move(320, 220, { steps: 4 });
    await panel.$eval(".panel-main", (element) =>
      element.scrollTo({ top: 0, behavior: "instant" }),
    );
    await captureState(slides[1], { grid: "12 columns", rulers: true });

    // Scroll cleanly past site header so full hero headline, 3 value cards, 24px redline gap, and tooltip all sit uncut
    await fixturePage.evaluate(() => window.scrollTo({ top: 108, behavior: "instant" }));
    await settle(fixturePage);
    await panel.click(".layout-picker-card button");
    await panel.waitForSelector('.layout-picker-card button[aria-pressed="true"]');
    const feature = await fixturePage.$eval(".feature-card", (element) => {
      const rect = element.getBoundingClientRect();
      return {
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
        tag: element.tagName.toLowerCase(),
      };
    });
    if (
      feature.x < 0 ||
      feature.y < 0 ||
      feature.x + 8 > fixtureViewport.width ||
      feature.y + 8 > fixtureViewport.height
    )
      throw new Error("The fixture feature card is outside the capture viewport.");
    await fixturePage.mouse.move(feature.x + 12, feature.y + 12, { steps: 8 });
    await panel.waitForSelector(".layout-measurement");
    await fixturePage.mouse.click(feature.x + 12, feature.y + 12);
    await panel.waitForFunction(
      (expected) => {
        const card = document.querySelector(".layout-measurement");
        const heading = card?.querySelector("h2")?.textContent;
        const locked = card?.querySelector(".eyebrow")?.textContent?.trim();
        const values = [...(card?.querySelectorAll(".layout-bounds strong") ?? [])].map(
          (element) => Number(element.textContent),
        );
        return (
          heading === `<${expected.tag}>` &&
          locked === "Locked element" &&
          Math.abs(values[0] - expected.width) < 0.11 &&
          Math.abs(values[1] - expected.height) < 0.11
        );
      },
      { timeout: 10_000 },
      feature,
    );
    const neighbor = await fixturePage.$eval(".values .value:nth-child(2)", (element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + 16, y: rect.top + 16 };
    });
    await fixturePage.mouse.move(neighbor.x, neighbor.y, { steps: 6 });
    await panel.$eval(".layout-measurement", (element) =>
      element.scrollIntoView({ block: "start", behavior: "instant" }),
    );
    await captureState(slides[2], {
      lockedElement: feature.tag,
      width: feature.width,
      height: feature.height,
      distanceGuides: true,
    });

    await fixturePage.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await panel.click(".layout-footer button");
    await panel.waitForSelector(
      'button[aria-label="Show grid overlay"][aria-checked="false"]',
    );
    await fixturePage.waitForFunction(
      () => !document.querySelector("[data-pixelparity-overlay]"),
    );
    await chooseSection(panel, "capture");
    await fixturePage.bringToFront();
    await assertInspectedTab(panel, origin);
    const nativeCaptureGeometry = await fixturePage.evaluate(() => ({
      width: innerWidth,
      height: innerHeight,
      dpr: devicePixelRatio,
    }));
    await panel.click(".capture-mode:first-child");
    await panel.waitForFunction(
      (expected) => {
        const image = document.querySelector(".capture-result img");
        return (
          image instanceof HTMLImageElement &&
          image.complete &&
          image.naturalWidth === Math.round(expected.width * expected.dpr) &&
          image.naturalHeight === Math.round(expected.height * expected.dpr)
        );
      },
      { timeout: 20_000 },
      nativeCaptureGeometry,
    );
    await panel.waitForSelector(".capture-result .button--primary:not([disabled])");
    await panel.$eval(".capture-result", (element) =>
      element.scrollIntoView({ block: "start", behavior: "instant" }),
    );
    await captureState(slides[3], {
      screenshot: "chrome.tabs.captureVisibleTab via Viewport button",
      nativeCaptureGeometry,
      image: [
        Math.round(nativeCaptureGeometry.width * nativeCaptureGeometry.dpr),
        Math.round(nativeCaptureGeometry.height * nativeCaptureGeometry.dpr),
      ],
      temporaryPreview: true,
    });

    await chooseSection(panel, "inspect");
    await fitNativeViewport(fixturePage, 1024, fixtureViewport.height);
    await metricMatches(panel, 1024, fixtureViewport.height);
    await panel.click(".baseline-card .button");
    await panel.waitForFunction(
      () =>
        document.querySelector(".baseline-card strong")?.textContent?.trim() ===
        "Comparing with baseline",
    );
    await fitNativeViewport(fixturePage, fixtureViewport.width, fixtureViewport.height);
    await metricMatches(panel, fixtureViewport.width, fixtureViewport.height);
    const expectedDelta = fixtureViewport.width - 1024;
    await panel.waitForFunction(
      (deltaText) =>
        [...document.querySelectorAll(".delta-badge")].some((element) =>
          element.textContent?.includes(deltaText),
        ),
      {},
      `−${Math.abs(expectedDelta)} px wide`,
    );
    await chooseSection(panel, "export");
    await panel.click('.format-grid label:has(input[value="markdown"])');
    await panel.waitForSelector('.format-grid input[value="markdown"]:checked');
    await panel.waitForSelector(".issue-report-card .button:not([disabled])");
    await panel.$eval(".issue-report-card", (element) =>
      element.scrollIntoView({ block: "end", behavior: "instant" }),
    );
    await captureState(slides[4], {
      exportFormat: "Markdown",
      baselineViewport: [1024, fixtureViewport.height],
      currentViewport: [fixtureViewport.width, fixtureViewport.height],
      verifiedWidthDelta: expectedDelta,
      issueReportEnabled: true,
    });

    if (evidence.length !== slides.length)
      throw new Error("The full screenshot set did not complete.");
    for (const slide of slides) {
      const metadata = await sharp(path.join(staged, slide.filename)).metadata();
      if (metadata.width !== 1280 || metadata.height !== 800 || metadata.hasAlpha)
        throw new Error(`Invalid store image: ${slide.filename}`);
    }
    await writeFile(
      path.join(staged, "capture-manifest.json"),
      `${JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          extensionVersion: manifest.version,
          browser: await browser.version(),
          source:
            "Installed unpacked extension; real popup, side panel, content overlay, and captureVisibleTab result framed in 1280×800 studio chrome",
          fixture: "store/source/fixture.html",
          fixtureSha256: createHash("sha256").update(fixture).digest("hex"),
          inspectedTabId,
          fixtureViewport,
          fixtureSizing:
            "Native Chrome window bounds; device-metrics emulation disabled; device scale 1",
          panelViewport,
          panelSizing:
            "Real side-panel target rendered at 380×672 via Puppeteer; no synthetic state",
          output: {
            width: 1280,
            height: 800,
            composition:
              "1:1 unscaled fixture (820×672) + live side panel (380×672) inside elevated 1200×700 browser frame on studio backdrop",
          },
          screenshots: evidence,
        },
        null,
        2,
      )}\n`,
    );
    await compositorBrowser.close();
    compositorBrowser = null;
    await browser.close();
    browser = null;
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    server = null;
    await replaceDirectory(staged, destination);
    console.log(
      `Published five verified, flagship real-extension screenshots to ${destination}.`,
    );
  } catch (error) {
    console.error(
      "Screenshot generation did not complete. Existing store screenshots were left in place; there is no mock or synthetic fallback.",
    );
    throw error;
  } finally {
    if (compositorBrowser) await compositorBrowser.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    if (server) await new Promise((resolve) => server.close(resolve));
    await rm(staged, { recursive: true, force: true });
  }
}

await main();
