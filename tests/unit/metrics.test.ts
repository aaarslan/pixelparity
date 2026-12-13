import { afterEach, describe, expect, it, vi } from "vitest";
import { CLASSIC_PROFILE } from "../../src/shared/constants";
import { PixelParityError, toStableError } from "../../src/shared/errors";
import { capturePageMetrics, createSnapshot } from "../../src/shared/metrics";
import {
  isBridgeResponse,
  isLiveBridgeMessage,
  isPageMetrics,
  MESSAGE_TYPES,
} from "../../src/shared/protocol";
import { DEMO_PAGE_METRICS } from "../fixtures/metrics";

describe("metrics, protocol, and error mapping", () => {
  afterEach(() => {
    document.body ?? document.documentElement.append(document.createElement("body"));
    vi.restoreAllMocks();
  });

  it("separates browser zoom from DPR and normalizes non-finite input", () => {
    const page = structuredClone(DEMO_PAGE_METRICS);
    page.viewport.layoutWidth = 1023.75;
    page.viewport.layoutHeight = 0;
    page.display.devicePixelRatio = 1.5;

    const snapshot = createSnapshot(page, 1.25, CLASSIC_PROFILE, 1234);
    expect(snapshot.capturedAt).toBe(1234);
    expect(snapshot.viewport.layout).toEqual({
      width: 1023.75,
      height: 0,
      aspectRatio: 0,
    });
    expect(snapshot.display.tabZoomPercent).toBe(125);
    expect(snapshot.display.renderedPixelEstimate.width).toBe(1535.625);

    page.viewport.layoutWidth = Number.NaN;
    page.display.devicePixelRatio = Number.POSITIVE_INFINITY;
    const sanitized = createSnapshot(page, Number.NaN, CLASSIC_PROFILE);
    expect(sanitized.viewport.layout.width).toBe(0);
    expect(sanitized.display.devicePixelRatio).toBe(1);
    expect(sanitized.display.tabZoom).toBe(1);
  });

  it("copies only whitelisted fields and reads document extent safely without body", () => {
    const page = structuredClone(DEMO_PAGE_METRICS) as typeof DEMO_PAGE_METRICS & {
      screen: typeof DEMO_PAGE_METRICS.screen & { url?: string };
    };
    page.screen.url = "https://private.example";
    const snapshot = createSnapshot(page, 1, CLASSIC_PROFILE);
    expect(JSON.stringify(snapshot)).not.toContain("private.example");

    vi.spyOn(document.documentElement, "scrollWidth", "get").mockReturnValue(1_440);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(3_200);
    expect(capturePageMetrics()?.document).toEqual({ width: 1_440, height: 3_200 });

    document.body?.remove();
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: undefined,
    });
    const metrics = capturePageMetrics();
    expect(metrics).not.toBeNull();
    expect(metrics?.viewport.visualScale).toBe(1);
  });

  it("validates bridge protocol contracts and rejects malformed payloads", () => {
    expect(isPageMetrics(DEMO_PAGE_METRICS)).toBe(true);
    expect(
      isPageMetrics({
        ...DEMO_PAGE_METRICS,
        viewport: { ...DEMO_PAGE_METRICS.viewport, layoutWidth: Number.NaN },
      }),
    ).toBe(false);
    expect(
      isBridgeResponse({
        type: MESSAGE_TYPES.snapshotResponse,
        ok: true,
        metrics: DEMO_PAGE_METRICS,
      }),
    ).toBe(true);
    expect(isBridgeResponse({ type: MESSAGE_TYPES.snapshotResponse, ok: true })).toBe(
      false,
    );
    expect(isLiveBridgeMessage({ type: MESSAGE_TYPES.metricsUpdate, metrics: {} })).toBe(
      false,
    );
    expect(
      isLiveBridgeMessage({
        type: MESSAGE_TYPES.bridgeError,
        ok: false,
        code: "NOT_A_REAL_ERROR",
      }),
    ).toBe(false);
  });

  it("maps Chrome runtime errors to stable codes without leaking URLs", () => {
    const restricted = toStableError(
      new Error("Cannot access contents of url chrome://settings/"),
    );
    expect(restricted.code).toBe("RESTRICTED_PAGE");
    expect(restricted.message).toBe("RESTRICTED_PAGE");

    const existing = new PixelParityError("ACCESS_REVOKED");
    expect(toStableError(existing)).toBe(existing);
  });
});
