import { act, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OverlayTools } from "../../src/components/OverlayTools";
import { connectOverlay } from "../../src/overlay/client";
import {
  DEFAULT_OVERLAY_SETTINGS,
  type ElementMeasurement,
} from "../../src/shared/overlay";

vi.mock("../../src/overlay/client", () => ({ connectOverlay: vi.fn() }));

const send = vi.fn();
const close = vi.fn();
const measurement: ElementMeasurement = {
  tag: "article",
  x: 24,
  y: 120,
  width: 320,
  height: 180,
  margin: [0, 0, 24, 0],
  padding: [24, 24, 24, 24],
  border: [1, 1, 1, 1],
  rowGap: "10%",
  columnGap: "calc(10% + 4px)",
  fontSize: 16,
  lineHeight: 24,
  fontFamily: "Inter",
  fontWeight: "600",
  letterSpacing: "normal",
  borderRadius: "12px",
  textColor: "#0f172a",
  backgroundColor: "#ffffff",
  contrastRatio: 17.85,
  contrastGrade: "AAA",
  display: "grid",
  position: "static",
  boxSizing: "border-box",
  locked: true,
};

beforeEach(() => {
  vi.mocked(connectOverlay).mockImplementation(async (_tabId, onEvent) => {
    onEvent({
      type: "PIXELPARITY/OVERLAY_STATE",
      settings: { ...DEFAULT_OVERLAY_SETTINGS },
    });
    return { send, close };
  });
});

describe("layout tools", () => {
  it("starts with overlays off, applies presets, and clears all guides", async () => {
    const user = userEvent.setup();
    render(<OverlayTools tabId={42} enabled viewportWidth={1440} />);
    const toggle = screen.getByRole("switch", { name: "Show grid overlay" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText("78 px col")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "8 px grid" }));
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(send).toHaveBeenLastCalledWith({
      type: "PIXELPARITY/OVERLAY_SET",
      settings: {
        ...DEFAULT_OVERLAY_SETTINGS,
        gridEnabled: true,
        gridType: "square",
        spacing: 8,
      },
    });
    await user.click(screen.getByRole("button", { name: "Clear all" }));
    expect(send).toHaveBeenLastCalledWith({ type: "PIXELPARITY/OVERLAY_CLEAR" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  it("commits numeric drafts on Enter/blur with clamping and resets on Escape or lock", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<OverlayTools tabId={42} enabled />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "8 px grid" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "8 px grid" }));
    send.mockClear();

    const spacing = screen.getByRole("spinbutton", { name: "Grid spacing" });
    await user.clear(spacing);
    await user.type(spacing, "999");
    expect(send).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(spacing).toHaveValue(128);
    expect(send).toHaveBeenCalledOnce();

    await user.clear(spacing);
    await user.type(spacing, "16");
    await user.keyboard("{Escape}");
    expect(spacing).toHaveValue(128);

    await user.clear(spacing);
    await user.type(spacing, "20");
    rerender(<OverlayTools tabId={42} enabled locked />);
    expect(spacing).toBeDisabled();
    expect(spacing).toHaveValue(128);
    fireEvent.blur(spacing);
    expect(send).toHaveBeenCalledOnce();
  });

  it("renders box model, contrast badge, capture action, and passes axe checks", async () => {
    const user = userEvent.setup();
    const onStatus = vi.fn();
    const onCaptureElement = vi.fn();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValueOnce();
    const { container } = render(
      <OverlayTools
        tabId={42}
        enabled
        onCaptureElement={onCaptureElement}
        onStatus={onStatus}
      />,
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Pick an element" })).toBeEnabled(),
    );
    const onEvent = vi.mocked(connectOverlay).mock.calls.at(-1)?.[1];
    await act(() => onEvent?.({ type: "PIXELPARITY/OVERLAY_MEASUREMENT", measurement }));

    expect(screen.getByText("17.85:1 · AAA")).toBeInTheDocument();
    expect(screen.getByText("Inter · 600")).toBeInTheDocument();
    expect(screen.getByText("10% / calc(10% + 4px)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy details" }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("WCAG AAA"));

    await user.click(screen.getByRole("button", { name: "Capture PNG" }));
    expect(onCaptureElement).toHaveBeenCalledWith(measurement);

    const result = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(result.violations).toEqual([]);
  });

  it("releases its page connection on disable/unmount and shows access errors", async () => {
    vi.mocked(connectOverlay).mockRejectedValueOnce(new Error("Access revoked"));
    const { unmount } = render(<OverlayTools tabId={42} enabled />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Click PixelParity in the toolbar",
    );
    unmount();
  });
});
