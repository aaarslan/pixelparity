import { findProfile } from "./breakpoints";
import { LIVE_PORT_NAME } from "./constants";
import { PixelParityError, toStableError } from "./errors";
import { createSnapshot } from "./metrics";
import { MESSAGE_TYPES, isBridgeResponse, type LiveControlMessage } from "./protocol";
import type {
  MetricsSnapshotV2,
  PageMetrics,
  PreferencesV2,
  ToolbarActionPreference,
} from "./types";

export async function getActiveTabId(): Promise<number> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (typeof tab?.id !== "number") throw new PixelParityError("NO_ACTIVE_TAB");
  return tab.id;
}

export async function injectBridge(tabId: number): Promise<void> {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["bridge.js"],
      world: "ISOLATED",
    });
  } catch (error) {
    throw toStableError(error);
  }
}

export async function requestSnapshot(
  tabId: number,
  preferences: PreferencesV2,
): Promise<MetricsSnapshotV2> {
  try {
    await injectBridge(tabId);
    const [response, zoom] = await Promise.all([
      chrome.tabs.sendMessage(tabId, { type: MESSAGE_TYPES.snapshotRequest }),
      chrome.tabs.getZoom(tabId),
    ]);
    if (!isBridgeResponse(response)) throw new PixelParityError("INVALID_MESSAGE");
    if (!response.ok) throw new PixelParityError(response.code);
    const profile = findProfile(preferences.activeProfileId, preferences.customProfiles);
    return createSnapshot(response.metrics, zoom, profile);
  } catch (error) {
    throw toStableError(error);
  }
}

export async function prepareSidePanel(tabId: number, section?: string): Promise<void> {
  const query = new URLSearchParams({ tabId: String(tabId) });
  if (section) query.set("section", section);
  await chrome.sidePanel.setOptions({
    tabId,
    path: `sidepanel.html?${query.toString()}`,
    enabled: true,
  });
}

export async function openSidePanel(tabId: number): Promise<void> {
  await chrome.sidePanel.open({ tabId });
}

export async function notifyTabAccessGranted(tabId: number): Promise<void> {
  try {
    await chrome.runtime.sendMessage({ type: MESSAGE_TYPES.accessGranted, tabId });
  } catch {
    // No open side panel listener is expected when the panel is closed.
  }
}

export async function applyToolbarAction(action: ToolbarActionPreference): Promise<void> {
  if (!chrome.action?.setPopup) return;
  await chrome.action.setPopup({
    popup: action === "sidepanel" ? "" : "popup.html",
  });
}

export async function getSidePanelSide(): Promise<"left" | "right" | null> {
  const panelApi = chrome.sidePanel as typeof chrome.sidePanel & {
    getLayout?: () => Promise<{ side?: "left" | "right" }>;
  };
  if (typeof panelApi?.getLayout !== "function") return null;
  try {
    const layout = await panelApi.getLayout();
    return layout?.side === "left" || layout?.side === "right" ? layout.side : null;
  } catch {
    return null;
  }
}

export function connectLiveBridge(tabId: number): chrome.runtime.Port {
  return chrome.tabs.connect(tabId, { name: LIVE_PORT_NAME });
}

export function sendLiveControl(
  port: chrome.runtime.Port,
  message: LiveControlMessage,
): void {
  port.postMessage(message);
}

export async function mergeLiveMetrics(
  tabId: number,
  pageMetrics: PageMetrics,
  preferences: PreferencesV2,
): Promise<MetricsSnapshotV2> {
  const zoom = await chrome.tabs.getZoom(tabId);
  const profile = findProfile(preferences.activeProfileId, preferences.customProfiles);
  return createSnapshot(pageMetrics, zoom, profile);
}

export async function getAssignedShortcuts(): Promise<{
  action: string | null;
  inspector: string | null;
}> {
  const commands = await chrome.commands.getAll();
  const find = (name: string) =>
    commands.find((command) => command.name === name)?.shortcut || null;
  return {
    action: find("_execute_action"),
    inspector: find("open-inspector"),
  };
}

export async function getAssignedShortcut(): Promise<string | null> {
  const shortcuts = await getAssignedShortcuts();
  return shortcuts.action;
}
