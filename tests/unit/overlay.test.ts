import { describe, expect, it, vi } from "vitest";
import { connectOverlay } from "../../src/overlay/client";
import { findOverflowingElements, measureElement } from "../../src/overlay/measurement";
import {
  compositeRgba,
  contrastGrade,
  contrastRatio,
  parseCssColor,
  rgbaToHex,
} from "../../src/shared/contrast";
import {
  DEFAULT_OVERLAY_SETTINGS,
  columnGeometry,
  copyOverlaySettings,
  gridOffset,
  isElementMeasurement,
  isOverlayCommand,
  isOverlayEvent,
  isOverlaySettings,
  measureRectDistance,
  serializeElementMeasurement,
  type ElementMeasurement,
} from "../../src/shared/overlay";

const measurement: ElementMeasurement = {
  tag: "article",
  x: 120,
  y: 80.5,
  width: 320,
  height: 180,
  margin: [0, 16, 24, 16],
  padding: [24, 32, 24, 32],
  border: [1, 1, 1, 1],
  rowGap: "16px",
  columnGap: "8px",
  fontSize: 16,
  lineHeight: 24,
  fontFamily: "Inter",
  fontWeight: "600",
  letterSpacing: "-0.2px",
  borderRadius: "12px",
  textColor: "#0f172a",
  backgroundColor: "#ffffff",
  contrastRatio: 17.85,
  contrastGrade: "AAA",
  display: "grid",
  position: "relative",
  boxSizing: "border-box",
  locked: true,
};

describe("layout grid geometry and distance guides", () => {
  it("computes centered, fluid, single-column, and clamped column geometry", () => {
    const centered = columnGeometry(1440, DEFAULT_OVERLAY_SETTINGS);
    expect(centered).toEqual({
      left: 120,
      width: 1200,
      columnWidth: 78,
      gutter: 24,
      columns: 12,
    });

    expect(columnGeometry(1800, { ...DEFAULT_OVERLAY_SETTINGS, maxWidth: 0 }).width).toBe(
      1752,
    );
    expect(
      columnGeometry(600, { columns: 1, gutter: 100, margin: 20, maxWidth: 0 }).gutter,
    ).toBe(0);

    const clamped = columnGeometry(140, {
      columns: 12,
      gutter: 160,
      margin: 16,
      maxWidth: 0,
    });
    expect(clamped.columnWidth).toBeCloseTo(1);
    expect(gridOffset(17, 8)).toBe(-1);
    expect(gridOffset(-1, 8)).toBe(-7);
  });

  it("computes disjoint and nested CSS-pixel distance guides between boxes", () => {
    const disjoint = measureRectDistance(
      { x: 100, y: 100, width: 100, height: 50 },
      { x: 240, y: 180, width: 80, height: 40 },
    );
    expect(disjoint).toEqual([
      { orientation: "horizontal", x1: 200, y1: 125, x2: 240, y2: 125, value: 40 },
      { orientation: "vertical", x1: 150, y1: 150, x2: 150, y2: 180, value: 30 },
    ]);

    const nested = measureRectDistance(
      { x: 10, y: 20, width: 200, height: 100 },
      { x: 30, y: 36, width: 140, height: 60 },
    );
    expect(nested.map((guide) => [guide.orientation, guide.value])).toEqual([
      ["vertical", 16],
      ["vertical", 24],
      ["horizontal", 20],
      ["horizontal", 40],
    ]);
  });
});

describe("color parsing and WCAG contrast calculation", () => {
  it("parses CSS colors, composites translucency, and classifies WCAG contrast", () => {
    const black = parseCssColor("rgb(0, 0, 0)");
    const white = parseCssColor("rgb(255 255 255 / 1)");
    expect(black && white).toBeTruthy();
    if (!black || !white) return;
    expect(contrastRatio(black, white)).toBe(21);
    expect(contrastGrade(21, 16, 400)).toBe("AAA");
    expect(contrastGrade(4.6, 16, 400)).toBe("AA");
    expect(contrastGrade(3.5, 16, 400)).toBe("AA Large");
    expect(contrastGrade(3.5, 24, 400)).toBe("AA");
    expect(contrastGrade(2.4, 16, 400)).toBe("Fail");

    const translucent = parseCssColor("rgba(0, 0, 0, 0.5)");
    expect(translucent).not.toBeNull();
    if (translucent) {
      expect(rgbaToHex(compositeRgba(translucent, white))).toBe("#808080");
    }
  });
});

describe("overlay connection lifecycle and page keyboard ownership", () => {
  function portFixture() {
    const messages: Array<(message: unknown) => void> = [];
    const disconnects: Array<() => void> = [];
    const postMessage = vi.fn();
    const disconnect = vi.fn();
    const port = {
      onMessage: {
        addListener: (listener: (message: unknown) => void) => messages.push(listener),
      },
      onDisconnect: { addListener: (listener: () => void) => disconnects.push(listener) },
      postMessage,
      disconnect,
    } as unknown as chrome.runtime.Port;
    return { port, messages, disconnects, postMessage, disconnect };
  }

  it("waits for initial state and rejects commands after disconnect", async () => {
    const fixture = portFixture();
    const connect = vi.spyOn(chrome.tabs, "connect").mockReturnValue(fixture.port);
    const onEvent = vi.fn();
    const onDisconnect = vi.fn();
    try {
      const pending = connectOverlay(42, onEvent, onDisconnect);
      await Promise.resolve();
      fixture.messages[0]?.({
        type: "PIXELPARITY/OVERLAY_STATE",
        settings: DEFAULT_OVERLAY_SETTINGS,
      });
      const connection = await pending;
      connection.send({ type: "PIXELPARITY/OVERLAY_CLEAR" });
      expect(fixture.postMessage).toHaveBeenCalledWith({
        type: "PIXELPARITY/OVERLAY_CLEAR",
      });
      fixture.disconnects[0]?.();
      expect(onDisconnect).toHaveBeenCalledOnce();
      expect(() => connection.send({ type: "PIXELPARITY/OVERLAY_CLEAR" })).toThrow(
        "disconnected",
      );
    } finally {
      connect.mockRestore();
    }
  });

  it("lets screenshot selection consume Escape before clearing the overlay", async () => {
    const messages: Array<(message: unknown) => void> = [];
    const disconnects: Array<() => void> = [];
    const port = {
      name: "PIXELPARITY/OVERLAY_V3",
      sender: { id: chrome.runtime.id },
      onMessage: {
        addListener: (listener: (message: unknown) => void) => messages.push(listener),
      },
      onDisconnect: { addListener: (listener: () => void) => disconnects.push(listener) },
      postMessage: vi.fn(),
      disconnect: vi.fn(),
    } as unknown as chrome.runtime.Port;
    const addListener = vi.spyOn(chrome.runtime.onConnect, "addListener");
    const sheetPrototype = CSSStyleSheet.prototype;
    const replaceSync = Object.getOwnPropertyDescriptor(sheetPrototype, "replaceSync");
    Object.defineProperty(sheetPrototype, "replaceSync", {
      configurable: true,
      value: () => undefined,
    });
    const captureHost = document.createElement("div");
    captureHost.setAttribute("data-pixelparity-capture", "selection");
    const selectionKey = vi.fn();
    captureHost.addEventListener("keydown", selectionKey);
    try {
      await import("../../src/overlay/index");
      addListener.mock.calls.at(-1)?.[0](port);
      messages[0]?.({
        type: "PIXELPARITY/OVERLAY_SET",
        settings: { ...DEFAULT_OVERLAY_SETTINGS, gridEnabled: true },
      });
      expect(document.querySelector("[data-pixelparity-overlay]")).not.toBeNull();
      document.body.append(captureHost);
      captureHost.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
      expect(selectionKey).toHaveBeenCalledOnce();
      expect(document.querySelector("[data-pixelparity-overlay]")).not.toBeNull();
      captureHost.remove();
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
      expect(document.querySelector("[data-pixelparity-overlay]")).toBeNull();
    } finally {
      disconnects[0]?.();
      captureHost.remove();
      addListener.mockRestore();
      if (replaceSync) Object.defineProperty(sheetPrototype, "replaceSync", replaceSync);
      else Reflect.deleteProperty(sheetPrototype, "replaceSync");
      Reflect.deleteProperty(globalThis, "__PIXELPARITY_OVERLAY_V3__");
    }
  });
});

describe("element measurement, overflow scanner, and message boundary", () => {
  it("measures typography, contrast, and computed gaps accurately", () => {
    const element = document.createElement("div");
    element.style.cssText =
      "display:grid;row-gap:10%;column-gap:calc(10% + 4px);font-family:'Inter', sans-serif;font-size:16px;font-weight:700;color:rgb(15, 23, 42);background-color:rgb(255, 255, 255);border-radius:8px;position:static;box-sizing:border-box";
    document.body.append(element);
    try {
      const observed = measureElement(element, false);
      expect(observed.rowGap).toBe("10%");
      expect(observed.columnGap).toBe("calc(10% + 4px)");
      expect(observed.fontFamily).toBe("Inter");
      expect(observed.textColor).toBe("#0f172a");
      expect(observed.backgroundColor).toBe("#ffffff");
      expect(observed.contrastGrade).toBe("AAA");
      expect(isElementMeasurement(observed)).toBe(true);
    } finally {
      element.remove();
    }
  });

  it("finds leaf-most horizontally overflowing elements", () => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(400);
    const parent = document.createElement("div");
    const child = document.createElement("div");
    parent.append(child);
    document.body.append(parent);
    vi.spyOn(parent, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      width: 480,
      height: 40,
      top: 0,
      left: 0,
      right: 480,
      bottom: 40,
      toJSON: () => ({}),
    });
    vi.spyOn(child, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      width: 480,
      height: 40,
      top: 0,
      left: 0,
      right: 480,
      bottom: 40,
      toJSON: () => ({}),
    });
    try {
      const overflows = findOverflowingElements();
      expect(overflows).toHaveLength(1);
      expect(overflows[0]?.overflowPx).toBe(80);
    } finally {
      parent.remove();
      vi.restoreAllMocks();
    }
  });

  it("validates settings, commands, events, and strips unexpected export fields", () => {
    expect(isOverlaySettings(DEFAULT_OVERLAY_SETTINGS)).toBe(true);
    expect(
      isOverlaySettings({
        ...DEFAULT_OVERLAY_SETTINGS,
        color: "red; background:url(secret)",
      }),
    ).toBe(false);
    expect(isOverlayCommand({ type: "PIXELPARITY/OVERLAY_CLEAR" })).toBe(true);
    expect(isOverlayCommand({ type: "FETCH_URL" })).toBe(false);
    expect(isElementMeasurement(measurement)).toBe(true);
    expect(isElementMeasurement({ ...measurement, rowGap: "url(secret)" })).toBe(false);
    expect(isElementMeasurement({ ...measurement, tag: "<script>" })).toBe(false);
    expect(isOverlayEvent({ type: "PIXELPARITY/OVERLAY_OVERFLOW", count: 3 })).toBe(true);

    const copied = copyOverlaySettings({
      ...DEFAULT_OVERLAY_SETTINGS,
      pageText: "private",
    } as typeof DEFAULT_OVERLAY_SETTINGS);
    expect(copied).not.toHaveProperty("pageText");

    const report = serializeElementMeasurement({
      ...measurement,
      pageText: "secret",
    } as ElementMeasurement);
    expect(report).toContain("Bounds: 320 × 180 CSS px");
    expect(report).toContain("WCAG AAA");
    expect(report).not.toContain("secret");
  });
});
