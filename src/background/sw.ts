import { applyToolbarAction, notifyTabAccessGranted } from "../shared/chrome-runtime";
import { initializeStorage, readPreferences } from "../shared/storage";

async function syncToolbarBehavior(migrate = false): Promise<void> {
  try {
    const preferences = migrate ? await initializeStorage() : await readPreferences();
    await applyToolbarAction(preferences.toolbarAction);
  } catch {
    // Keep default popup behavior if storage is unavailable.
  }
}

function openInspectorOnGesture(tabId: number): void {
  // Call setOptions and open synchronously in the user-gesture turn; awaiting
  // before sidePanel.open() drops the gesture required by Chrome.
  const optionsPromise = chrome.sidePanel.setOptions({
    tabId,
    path: `sidepanel.html?tabId=${tabId}`,
    enabled: true,
  });
  const openPromise = chrome.sidePanel.open({ tabId });
  void (async () => {
    try {
      await Promise.all([optionsPromise, openPromise]);
      await notifyTabAccessGranted(tabId);
    } catch {
      // Protected browser pages or closed tabs reject sidePanel.open cleanly.
    }
  })();
}

chrome.runtime.onInstalled.addListener(() => {
  void syncToolbarBehavior(true);
});

chrome.runtime.onStartup.addListener(() => {
  void syncToolbarBehavior(false);
});

chrome.storage.onChanged.addListener((_changes, areaName) => {
  if (areaName === "sync") void syncToolbarBehavior(false);
});

chrome.action.onClicked.addListener((tab) => {
  if (typeof tab.id === "number") openInspectorOnGesture(tab.id);
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== "open-inspector") return;
  if (typeof tab?.id === "number") {
    openInspectorOnGesture(tab.id);
  }
});
