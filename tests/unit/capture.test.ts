import { afterEach, describe, expect, it, vi } from "vitest";
import { abortableDelay, throwIfAborted } from "../../src/capture/async";
import { captureFilename, pngDataUrlToBlob, runCapture } from "../../src/capture/client";
import { CaptureConnection } from "../../src/capture/connection";
import { CapturePage } from "../../src/capture/page";
import {
  assertCaptureState,
  type CapturePageState,
  captureBitmapScale,
  captureDimensions,
  captureScrollMatches,
  clipCaptureRegion,
  fullCaptureDimensions,
  isCapturePageState,
  isCaptureRequest,
  planFullCapture,
  tileDrawPlan,
} from "../../src/shared/capture";

const baseState: CapturePageState = {
  documentToken: "document-a",
  viewportWidth: 1015,
  viewportHeight: 515,
  contentWidth: 1000,
  contentHeight: 500,
  documentWidth: 1000,
  documentHeight: 1250,
  scrollX: 0,
  scrollY: 0,
  devicePixelRatio: 2,
  visualScale: 1,
  visualOffsetX: 0,
  visualOffsetY: 0,
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function assertSeamlessStitching(
  devicePixelRatio: number,
  scrollbar: number,
  edgeOffset = 0,
) {
  const viewportWidth = 803;
  const viewportHeight = 901;
  const documentWidth = devicePixelRatio >= 4 ? 1200 : 2251;
  const documentHeight = devicePixelRatio >= 4 ? 2400 : 2487;
  const bitmap = {
    width: Math.round(viewportWidth * devicePixelRatio),
    height: Math.round(viewportHeight * devicePixelRatio),
  };
  const content = {
    width: bitmap.width - Math.round(scrollbar * devicePixelRatio),
    height: bitmap.height - Math.round(scrollbar * devicePixelRatio),
  };
  const page: CapturePageState = {
    ...baseState,
    viewportWidth,
    viewportHeight,
    contentWidth: content.width / devicePixelRatio,
    contentHeight: content.height / devicePixelRatio,
    documentWidth,
    documentHeight,
    devicePixelRatio,
  };
  const physical = {
    width: Math.max(
      content.width,
      Math.round(documentWidth * devicePixelRatio) + edgeOffset,
    ),
    height: Math.max(
      content.height,
      Math.round(documentHeight * devicePixelRatio) - edgeOffset,
    ),
  };
  const at = (x: number, y: number): CapturePageState => ({
    ...page,
    scrollX:
      Math.max(
        0,
        Math.min(physical.width - content.width, Math.floor(x * devicePixelRatio)),
      ) / devicePixelRatio,
    scrollY:
      Math.max(
        0,
        Math.min(physical.height - content.height, Math.ceil(y * devicePixelRatio)),
      ) / devicePixelRatio,
  });

  const tiles = planFullCapture(page);
  const last = tiles.at(-1);
  if (!last) throw new Error("Missing final tile");
  const output = fullCaptureDimensions(page, at(last.scrollX, last.scrollY), bitmap);
  expect(output).toEqual(physical);

  let paintedPixels = 0;
  for (const tile of tiles) {
    const current = at(tile.scrollX, tile.scrollY);
    expect(captureScrollMatches(current, tile.scrollX, tile.scrollY)).toBe(true);
    const { source, destination } = tileDrawPlan(tile.area, page, current, bitmap, output);
    expect(source.x).toBeGreaterThanOrEqual(0);
    expect(source.y).toBeGreaterThanOrEqual(0);
    expect(source.x + source.width).toBeLessThanOrEqual(content.width);
    expect(source.y + source.height).toBeLessThanOrEqual(content.height);
    expect(source.width).toBe(destination.width);
    expect(source.height).toBe(destination.height);
    paintedPixels += destination.width * destination.height;
  }
  expect(paintedPixels).toBe(output.width * output.height);
}

describe("capture geometry and safety limits", () => {
  it("clips selections to viewport bounds and enforces minimum dimensions", () => {
    expect(clipCaptureRegion({ x: -10, y: 20, width: 90, height: 500 }, 320, 240)).toEqual({
      x: 0,
      y: 20,
      width: 80,
      height: 220,
    });
    expect(() =>
      clipCaptureRegion({ x: 400, y: 10, width: 30, height: 20 }, 320, 240),
    ).toThrow("at least 2");
  });

  it("enforces megapixel, dimension, and tile-count caps", () => {
    expect(captureDimensions(800, 600, 1.25)).toEqual({ width: 1000, height: 750 });
    expect(() => captureDimensions(8000, 6001, 1)).toThrow("48 megapixel");
    expect(() => captureDimensions(100, 16_381, 2)).toThrow("32,760");
    expect(planFullCapture({ ...baseState, documentHeight: 19840 })).toHaveLength(40);
    expect(() => planFullCapture({ ...baseState, documentHeight: 19841 })).toThrow(
      "40 frames",
    );
  });

  it.each([
    [0.8, 0, 0],
    [1.25, 0, 1],
    [1.25, 15, -1],
    [2, 15, 0],
    [4, 0, 0],
  ])(
    "stitches full-page tiles seamlessly at %sx DPR (scrollbar=%s, edge=%s)",
    (dpr, scrollbar, edge) => {
      assertSeamlessStitching(dpr, scrollbar, edge);
    },
  );

  it("detects viewport, navigation, scale, and bitmap drift", () => {
    expect(() =>
      assertCaptureState(baseState, { ...baseState, documentToken: "other" }),
    ).toThrow("navigated");
    expect(() => assertCaptureState(baseState, { ...baseState, visualScale: 1.5 })).toThrow(
      "viewport or zoom",
    );
    expect(() =>
      captureBitmapScale(
        { viewportWidth: 803, viewportHeight: 901, devicePixelRatio: 1.25 },
        { width: 1003, height: 1126 },
        { width: 1004, height: 1126 },
      ),
    ).toThrow("Screenshot dimensions changed");
  });
});

describe("capture runtime guards and restoration", () => {
  it("validates capture messages, decodes PNG without fetch, and builds generic filenames", async () => {
    expect(isCaptureRequest({ id: 1, action: "scroll", x: 0, y: 500 })).toBe(true);
    expect(isCaptureRequest({ id: 1, action: "scroll", x: 0, y: Number.NaN })).toBe(false);
    expect(isCapturePageState(baseState)).toBe(true);

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const blob = pngDataUrlToBlob("data:image/png;base64,iVBORw0KGgo=");
    expect(blob.type).toBe("image/png");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(() => pngDataUrlToBlob("https://example.com/a.png")).toThrow("unsupported");
    expect(captureFilename(new Date("2026-12-13T12:00:00.000Z"))).toBe(
      "pixelparity-2026-12-13T12-00-00Z.png",
    );
  });

  it("aborts delays cleanly and rejects concurrent captures", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const wait = abortableDelay(650, controller.signal);
    const rejection = expect(wait).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await rejection;
    expect(vi.getTimerCount()).toBe(0);
    expect(() => throwIfAborted(controller.signal)).toThrow();

    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: { request: vi.fn(async (_name, _options, callback) => callback(null)) },
    });
    await expect(
      runCapture({
        tabId: 42,
        options: { mode: "viewport", includeOverlays: false, hideFixed: true },
        signal: new AbortController().signal,
        onProgress: vi.fn(),
      }),
    ).rejects.toThrow("Another PixelParity capture");
    Reflect.deleteProperty(navigator, "locks");
  });

  it("restores temporary fixed/sticky styles, overlay visibility, and scroll offsets", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("visualViewport", null);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      setTimeout(() => callback(0), 16),
    );
    vi.stubGlobal("cancelAnimationFrame", clearTimeout);
    Object.defineProperty(window, "scrollX", { configurable: true, value: 37 });
    Object.defineProperty(window, "scrollY", { configurable: true, value: 212 });
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});

    const overlay = document.createElement("div");
    overlay.dataset.pixelparityOverlay = "";
    const fixed = document.createElement("header");
    fixed.style.position = "fixed";
    const sticky = document.createElement("nav");
    sticky.style.setProperty("position", "sticky", "important");
    sticky.style.setProperty("inset", "8px 10px", "important");
    document.body.append(overlay, fixed, sticky);
    try {
      const page = new CapturePage("doc-1");
      const prep = page.prepare({
        mode: "full",
        includeOverlays: false,
        hideFixed: true,
      });
      await vi.advanceTimersByTimeAsync(200);
      await prep;
      expect(overlay.style.visibility).toBe("hidden");
      expect(fixed.style.visibility).toBe("hidden");
      expect(sticky.style.position).toBe("relative");

      page.restore();
      page.restore();
      expect(scrollTo).toHaveBeenCalledExactlyOnceWith({
        left: 37,
        top: 212,
        behavior: "instant",
      });
      expect(overlay.style.visibility).toBe("");
      expect(fixed.style.visibility).toBe("");
      expect(sticky.style.position).toBe("sticky");
      expect(sticky.style.getPropertyPriority("position")).toBe("important");
    } finally {
      overlay.remove();
      fixed.remove();
      sticky.remove();
    }
  });

  it("rejects pending port requests on disconnect and clears timers", async () => {
    vi.useFakeTimers();
    const disconnects = new Set<() => void>();
    const port = {
      postMessage: vi.fn(),
      disconnect: vi.fn(),
      onMessage: { addListener: vi.fn(), removeListener: vi.fn() },
      onDisconnect: {
        addListener: (listener: () => void) => disconnects.add(listener),
        removeListener: (listener: () => void) => disconnects.delete(listener),
      },
    } as unknown as chrome.runtime.Port;

    const connection = new CaptureConnection(port);
    const pending = connection.request({ action: "state" });
    const expected = expect(pending).rejects.toThrow("tab, page, or viewport changed");
    for (const listener of disconnects) listener();
    await expected;
    expect(vi.getTimerCount()).toBe(0);
    connection.close();
  });
});
