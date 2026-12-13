import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Brand, Icon } from "../components/Brand";
import { BreakpointRail, MetricDetails, PrimaryMetrics } from "../components/Metrics";
import { SettingsForm } from "../components/SettingsForm";
import { useToast } from "../shared/announce";
import { findProfile } from "../shared/breakpoints";
import {
  applyToolbarAction,
  getActiveTabId,
  getAssignedShortcuts,
  notifyTabAccessGranted,
  openSidePanel,
  prepareSidePanel,
  requestSnapshot,
} from "../shared/chrome-runtime";
import { DEFAULT_PREFERENCES } from "../shared/constants";
import { ERROR_CONTENT, toStableError } from "../shared/errors";
import { EXPORT_LABELS, serializeSnapshot } from "../shared/exports";
import {
  initializeStorage,
  savePreferences,
  subscribePreferences,
} from "../shared/storage";
import { applyPreferencesToDocument } from "../shared/theme";
import type { MetricsSnapshotV2, PreferencesV2, StableErrorCode } from "../shared/types";

type View = "metrics" | "settings";
type LoadState = "loading" | "ready" | "error";

export function PopupApp() {
  const [preferences, setPreferences] = useState<PreferencesV2>(DEFAULT_PREFERENCES);
  const [snapshot, setSnapshot] = useState<MetricsSnapshotV2 | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorCode, setErrorCode] = useState<StableErrorCode>("UNKNOWN");
  const [view, setView] = useState<View>("metrics");
  const [copied, setCopied] = useState(false);
  const [shortcuts, setShortcuts] = useState<{
    action: string | null;
    inspector: string | null;
  }>({ action: null, inspector: null });
  const [tabId, setTabId] = useState<number | null>(null);
  const [panelReady, setPanelReady] = useState(false);
  const toast = useToast();
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);

  const closeSettings = useCallback(() => {
    setView("metrics");
    requestAnimationFrame(() => settingsButtonRef.current?.focus());
  }, []);

  const inspect = useCallback(async (prefs: PreferencesV2) => {
    setLoadState("loading");
    try {
      const activeTabId = await getActiveTabId();
      setTabId(activeTabId);
      const preparePanel = async () => {
        try {
          await prepareSidePanel(activeTabId);
          setPanelReady(true);
        } catch {
          setPanelReady(false);
        }
      };
      const [nextSnapshot] = await Promise.all([
        requestSnapshot(activeTabId, prefs),
        preparePanel(),
      ]);
      setSnapshot(nextSnapshot);
      setLoadState("ready");
      await notifyTabAccessGranted(activeTabId);
    } catch (error) {
      const stable = toStableError(error);
      setErrorCode(stable.code);
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [storedPreferences, assignedShortcuts] = await Promise.all([
          initializeStorage(),
          getAssignedShortcuts().catch(() => ({ action: null, inspector: null })),
        ]);
        if (cancelled) return;
        setPreferences(storedPreferences);
        setShortcuts(assignedShortcuts);
        applyPreferencesToDocument(storedPreferences);
        await inspect(storedPreferences);
      } catch (error) {
        if (cancelled) return;
        const stable = toStableError(error);
        setErrorCode(stable.code);
        setLoadState("error");
      }
    })();

    const unsubscribe = subscribePreferences((next) => {
      if (cancelled) return;
      setPreferences(next);
      applyPreferencesToDocument(next);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [inspect]);

  useLayoutEffect(() => {
    if (view !== "settings") return;
    backButtonRef.current?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeSettings();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [closeSettings, view]);

  const updatePreferences = async (patch: Partial<PreferencesV2>) => {
    const next = await savePreferences({ ...preferences, ...patch });
    setPreferences(next);
    applyPreferencesToDocument(next);
    if ("toolbarAction" in patch) {
      await applyToolbarAction(next.toolbarAction).catch(() => {});
    }
    if (snapshot) {
      const profile = findProfile(next.activeProfileId, next.customProfiles);
      setSnapshot({
        ...snapshot,
        breakpoint: {
          ...snapshot.breakpoint,
          profileId: profile.id,
          profileName: profile.name,
        },
      });
      await inspect(next);
    }
  };

  const cycleTheme = () => {
    const nextTheme =
      preferences.theme === "dark"
        ? "light"
        : preferences.theme === "light"
          ? "system"
          : "dark";
    void updatePreferences({ theme: nextTheme });
    toast.show(`Theme: ${nextTheme}.`);
  };

  const copySnapshot = async () => {
    if (!snapshot) return;
    try {
      await navigator.clipboard.writeText(
        serializeSnapshot(snapshot, preferences.defaultExportFormat),
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      toast.show(`${EXPORT_LABELS[preferences.defaultExportFormat]} snapshot copied.`);
    } catch {
      toast.show("Copy failed. Try again from the popup.");
    }
  };

  const showPanel = async () => {
    if (tabId === null) return;
    try {
      if (!panelReady) await prepareSidePanel(tabId);
      await openSidePanel(tabId);
      window.close();
    } catch {
      toast.show("Live inspector could not open. Try reopening PixelParity.");
    }
  };

  const profile = findProfile(preferences.activeProfileId, preferences.customProfiles);
  const error = ERROR_CONTENT[errorCode];
  const overflowPx = snapshot
    ? Math.max(0, Math.round(snapshot.document.width - snapshot.viewport.layout.width))
    : 0;

  return (
    <div class="app-shell popup-shell" aria-busy={loadState === "loading"}>
      <header class="app-header">
        {view === "settings" ? (
          <button
            ref={backButtonRef}
            class="icon-button"
            type="button"
            onClick={closeSettings}
            aria-label="Back to metrics"
          >
            <Icon name="back" />
          </button>
        ) : (
          <Brand />
        )}
        {view === "settings" ? (
          <h1 class="view-title">Settings</h1>
        ) : (
          <div class="header-actions">
            <button
              class="icon-button"
              type="button"
              onClick={cycleTheme}
              aria-label={`Switch theme (current: ${preferences.theme})`}
              title={`Theme: ${preferences.theme}`}
            >
              <Icon name={preferences.theme === "light" ? "sun" : "moon"} />
            </button>
            <button
              class="icon-button"
              type="button"
              onClick={() => void inspect(preferences)}
              aria-label="Refresh metrics"
              title="Refresh metrics"
            >
              <Icon name="refresh" />
            </button>
            <button
              ref={settingsButtonRef}
              class="icon-button"
              type="button"
              onClick={() => setView("settings")}
              aria-label="Open settings"
              title="Settings"
            >
              <Icon name="settings" />
            </button>
          </div>
        )}
      </header>

      {view === "settings" ? (
        <main class="app-scroll settings-view">
          <SettingsForm
            preferences={preferences}
            shortcuts={shortcuts}
            onChange={(patch) => void updatePreferences(patch)}
          />
        </main>
      ) : (
        <main class="app-scroll">
          {loadState === "loading" && (
            <section class="state-view" role="status">
              <span class="loader" aria-hidden="true" />
              <h1>Reading display metrics</h1>
              <p>Measurements stay local to this popup.</p>
            </section>
          )}
          {loadState === "error" && (
            <section class="state-view state-view--error" role="alert">
              <span class="state-symbol" aria-hidden="true">
                !
              </span>
              <h1>{error.title}</h1>
              <p>{error.message}</p>
              {errorCode !== "RESTRICTED_PAGE" && (
                <button
                  class="button button--primary"
                  type="button"
                  onClick={() => void inspect(preferences)}
                >
                  {error.action}
                </button>
              )}
            </section>
          )}
          {loadState === "ready" && snapshot && (
            <>
              <h1 class="sr-only">Display metrics</h1>
              <PrimaryMetrics snapshot={snapshot} />
              <section class="section-block">
                <div class="section-heading">
                  <div>
                    <p class="eyebrow">Responsive range</p>
                    <h2>{profile.name}</h2>
                  </div>
                  <span class={`live-pill${overflowPx > 1 ? " live-pill--warning" : ""}`}>
                    {overflowPx > 1 ? `+${overflowPx} px overflow` : "No overflow"}
                  </span>
                </div>
                <BreakpointRail
                  profile={profile}
                  activePointId={snapshot.breakpoint.pointId}
                />
              </section>
              <MetricDetails snapshot={snapshot} />
            </>
          )}
        </main>
      )}

      {toast.visible && toast.message && (
        <section
          class="toast-banner"
          aria-label="Notification"
          onMouseEnter={toast.pause}
          onMouseLeave={toast.resume}
          onFocusIn={toast.pause}
          onFocusOut={toast.resume}
        >
          <span>{toast.message}</span>
          <button
            class="toast-close"
            type="button"
            aria-label="Dismiss notification"
            onClick={toast.dismiss}
          >
            <Icon name="close" />
          </button>
        </section>
      )}

      {view === "metrics" && loadState === "ready" && snapshot && (
        <footer class="action-dock">
          <div class="button-row">
            <button
              class="button button--secondary"
              type="button"
              onClick={() => void copySnapshot()}
            >
              <Icon name={copied ? "check" : "copy"} />{" "}
              {copied ? "Copied" : "Copy snapshot"}
            </button>
            <button
              class="button button--primary"
              type="button"
              disabled={!panelReady}
              onClick={() => void showPanel()}
            >
              <Icon name="panel" /> Open live inspector
            </button>
          </div>
          <p class="shortcut-note">
            {shortcuts.inspector
              ? `Popup: ${shortcuts.action ?? "—"} · Panel: ${shortcuts.inspector}`
              : shortcuts.action
                ? `Shortcut: ${shortcuts.action}`
                : "Customize shortcuts in chrome://extensions/shortcuts"}
          </p>
        </footer>
      )}

      <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {toast.message}
      </div>
    </div>
  );
}
