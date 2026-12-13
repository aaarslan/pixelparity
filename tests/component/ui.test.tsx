import { render, screen, waitFor } from "@testing-library/preact";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { PopupApp } from "../../src/popup/PopupApp";
import { SidePanelView } from "../../src/sidepanel/SidePanelApp";
import { DEMO_BASELINE, DEMO_PREFERENCES, DEMO_SNAPSHOT } from "../fixtures/metrics";

describe("extension UI", () => {
  it("renders popup metrics, opens/closes settings with Escape, and shows copy toast", async () => {
    const user = userEvent.setup();
    render(<PopupApp />);
    expect((await screen.findAllByText("Layout viewport")).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Open settings" }));
    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Open settings" })).toHaveFocus(),
    );

    await user.click(screen.getByRole("button", { name: /copy snapshot/i }));
    expect(screen.getByRole("region", { name: "Notification" })).toHaveTextContent(
      /snapshot copied/i,
    );
  });

  it("handles clipboard failures and protected Chrome pages gracefully", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
      new Error("Clipboard denied"),
    );
    const { unmount } = render(<PopupApp />);
    await screen.findAllByText("Layout viewport");
    await user.click(screen.getByRole("button", { name: /copy snapshot/i }));
    expect(screen.getByRole("region", { name: "Notification" })).toHaveTextContent(
      /copy failed/i,
    );
    unmount();

    vi.mocked(chrome.scripting.executeScript).mockRejectedValueOnce(
      new Error("Cannot access contents of url chrome://settings/"),
    );
    render(<PopupApp />);
    expect(
      await screen.findByRole("heading", { name: "This page is protected" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try a website" })).not.toBeInTheDocument();
  });

  it("navigates side panel sections, supports in-panel settings, and exports issue reports", async () => {
    const user = userEvent.setup();
    const onStatus = vi.fn();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValueOnce();
    render(
      <SidePanelView
        preferences={DEMO_PREFERENCES}
        snapshot={DEMO_SNAPSHOT}
        baseline={DEMO_BASELINE}
        inspectorState="live"
        errorCode="UNKNOWN"
        status=""
        onReconnect={() => undefined}
        onSetBaseline={() => undefined}
        onClearBaseline={() => undefined}
        onPreferencesChange={() => true}
        onStatus={onStatus}
      />,
    );

    expect(screen.getByText("+256 px wide")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Open settings" }));
    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Open settings" })).toHaveFocus(),
    );

    await user.click(screen.getByRole("button", { name: "Profiles" }));
    expect(screen.getByRole("heading", { name: "Breakpoint profile" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Export" }));
    await user.click(screen.getByRole("button", { name: "Copy issue-ready report" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("Responsive mismatch reproduction"),
    );
    expect(onStatus).toHaveBeenCalledWith(
      "Issue-ready report copied. Add product context before sharing.",
    );
  });

  it("shows overflow highlight button when document exceeds viewport and passes axe checks", async () => {
    const overflowSnapshot = {
      ...structuredClone(DEMO_SNAPSHOT),
      document: { width: 1360, height: 4382 },
    };
    const { container } = render(
      <SidePanelView
        tabId={42}
        preferences={DEMO_PREFERENCES}
        snapshot={overflowSnapshot}
        baseline={DEMO_BASELINE}
        inspectorState="live"
        errorCode="UNKNOWN"
        status=""
        onReconnect={() => undefined}
        onSetBaseline={() => undefined}
        onClearBaseline={() => undefined}
        onPreferencesChange={() => true}
        onStatus={() => undefined}
      />,
    );
    expect(
      screen.getByRole("button", { name: /highlight overflowing elements/i }),
    ).toBeEnabled();
    const result = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(result.violations).toEqual([]);
  });
});
