import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import {
  applyToolbarAction,
  connectLiveBridge,
  getActiveTabId,
  getSidePanelSide,
  injectBridge,
  mergeLiveMetrics,
  sendLiveControl,
} from "../shared/chrome-runtime";
import { DEFAULT_PREFERENCES } from "../shared/constants";
import { toStableError } from "../shared/errors";
import {
  isAccessGrantedMessage,
  isLiveBridgeMessage,
  MESSAGE_TYPES,
} from "../shared/protocol";
import {
  initializeStorage,
  savePreferences,
  subscribePreferences,
} from "../shared/storage";
import { applyPreferencesToDocument } from "../shared/theme";
import type {
  MetricsSnapshotV2,
  PageMetrics,
  PreferencesV2,
  StableErrorCode,
} from "../shared/types";

export type InspectorState = "connecting" | "live" | "paused" | "error";

export function useInspector(initialTabId: number | null) {
  const [resolvedTabId, setResolvedTabId] = useState<number | null>(initialTabId);
  const [preferences, setPreferences] = useState<PreferencesV2>(DEFAULT_PREFERENCES);
  const [snapshot, setSnapshot] = useState<MetricsSnapshotV2 | null>(null);
  const [baseline, setBaseline] = useState<MetricsSnapshotV2 | null>(null);
  const [inspectorState, setInspectorState] = useState<InspectorState>("connecting");
  const [errorCode, setErrorCode] = useState<StableErrorCode>("UNKNOWN");
  const [status, setStatus] = useState("");
  const portRef = useRef<chrome.runtime.Port | null>(null);
  const pageMetricsRef = useRef<PageMetrics | null>(null);
  const preferencesRef = useRef(preferences);
  const tabIdRef = useRef<number | null>(initialTabId);
  const generation = useRef(0);
  const revision = useRef(0);
  const mounted = useRef(false);

  tabIdRef.current = resolvedTabId;

  const disconnect = useCallback(() => {
    generation.current += 1;
    revision.current += 1;
    const port = portRef.current;
    portRef.current = null;
    pageMetricsRef.current = null;
    port?.disconnect();
  }, []);

  const invalidate = useCallback(
    (code: StableErrorCode) => {
      disconnect();
      if (!mounted.current) return;
      setSnapshot(null);
      setBaseline(null);
      setErrorCode(code);
      setInspectorState("error");
    },
    [disconnect],
  );

  const updateMetrics = useCallback(
    async (metrics: PageMetrics, currentGeneration: number, activeTabId: number) => {
      if (currentGeneration !== generation.current) return;
      const currentRevision = ++revision.current;
      try {
        const next = await mergeLiveMetrics(activeTabId, metrics, preferencesRef.current);
        if (
          !mounted.current ||
          currentGeneration !== generation.current ||
          currentRevision !== revision.current
        )
          return;
        setSnapshot(next);
        setInspectorState(document.hidden ? "paused" : "live");
      } catch (error) {
        if (
          currentGeneration === generation.current &&
          currentRevision === revision.current
        )
          invalidate(toStableError(error).code);
      }
    },
    [invalidate],
  );

  const connectToTab = useCallback(
    async (explicitTabId?: number | null) => {
      disconnect();
      setSnapshot(null);
      setBaseline(null);
      let targetTabId = explicitTabId ?? tabIdRef.current;
      if (targetTabId === null) {
        try {
          targetTabId = await getActiveTabId();
          if (!mounted.current) return;
          tabIdRef.current = targetTabId;
          setResolvedTabId(targetTabId);
        } catch (error) {
          invalidate(toStableError(error).code);
          return;
        }
      }
      setInspectorState("connecting");
      const currentGeneration = generation.current;
      try {
        await injectBridge(targetTabId);
        if (!mounted.current || currentGeneration !== generation.current) return;
        const port = connectLiveBridge(targetTabId);
        portRef.current = port;
        port.onMessage.addListener((message: unknown) => {
          if (portRef.current !== port || !isLiveBridgeMessage(message)) return;
          if (message.type === MESSAGE_TYPES.bridgeError) {
            invalidate(message.code);
            return;
          }
          pageMetricsRef.current = message.metrics;
          void updateMetrics(message.metrics, currentGeneration, targetTabId);
        });
        port.onDisconnect.addListener(() => {
          if (portRef.current === port) invalidate("ACCESS_REVOKED");
        });
        sendLiveControl(port, {
          type: document.hidden ? MESSAGE_TYPES.liveStop : MESSAGE_TYPES.liveStart,
        });
      } catch (error) {
        if (currentGeneration === generation.current) invalidate(toStableError(error).code);
      }
    },
    [disconnect, invalidate, updateMetrics],
  );

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    void (async () => {
      try {
        const [stored, panelSide] = await Promise.all([
          initializeStorage(),
          getSidePanelSide(),
        ]);
        if (cancelled) return;
        if (panelSide) document.documentElement.dataset.panelSide = panelSide;
        preferencesRef.current = stored;
        setPreferences(stored);
        applyPreferencesToDocument(stored);
        await connectToTab(initialTabId);
      } catch (error) {
        if (!cancelled) invalidate(toStableError(error).code);
      }
    })();

    const unsubscribePrefs = subscribePreferences((next) => {
      if (!mounted.current) return;
      preferencesRef.current = next;
      setPreferences(next);
      applyPreferencesToDocument(next);
      if (pageMetricsRef.current && portRef.current && tabIdRef.current !== null) {
        void updateMetrics(pageMetricsRef.current, generation.current, tabIdRef.current);
      }
    });

    const onVisibility = () => {
      const port = portRef.current;
      if (!port) return;
      try {
        sendLiveControl(port, {
          type: document.hidden ? MESSAGE_TYPES.liveStop : MESSAGE_TYPES.liveStart,
        });
        setInspectorState(document.hidden ? "paused" : "live");
      } catch {
        invalidate("ACCESS_REVOKED");
      }
    };

    const onZoom = (info: chrome.tabs.OnZoomChangeInfo) => {
      if (
        info.tabId === tabIdRef.current &&
        pageMetricsRef.current &&
        portRef.current &&
        tabIdRef.current !== null
      ) {
        void updateMetrics(pageMetricsRef.current, generation.current, tabIdRef.current);
      }
    };

    const onUpdated = (id: number, change: chrome.tabs.OnUpdatedInfo) => {
      if (id === tabIdRef.current && change.status === "loading")
        invalidate("ACCESS_REVOKED");
    };

    const onRuntimeMessage = (message: unknown, sender: chrome.runtime.MessageSender) => {
      if (sender.id !== chrome.runtime.id || !isAccessGrantedMessage(message)) return;
      if (tabIdRef.current === null || message.tabId === tabIdRef.current) {
        tabIdRef.current = message.tabId;
        setResolvedTabId(message.tabId);
        void connectToTab(message.tabId);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    chrome.tabs.onZoomChange.addListener(onZoom);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.runtime.onMessage?.addListener(onRuntimeMessage);
    return () => {
      cancelled = true;
      mounted.current = false;
      unsubscribePrefs();
      disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      chrome.tabs.onZoomChange.removeListener(onZoom);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.runtime.onMessage?.removeListener(onRuntimeMessage);
    };
  }, [connectToTab, disconnect, initialTabId, invalidate, updateMetrics]);

  const updatePreferences = async (next: PreferencesV2) => {
    try {
      const saved = await savePreferences(next);
      if (!mounted.current) return false;
      preferencesRef.current = saved;
      setPreferences(saved);
      applyPreferencesToDocument(saved);
      await applyToolbarAction(saved.toolbarAction).catch(() => {});
      if (pageMetricsRef.current && portRef.current && tabIdRef.current !== null) {
        await updateMetrics(pageMetricsRef.current, generation.current, tabIdRef.current);
      }
      return true;
    } catch {
      setStatus("Preferences could not be saved. Please try again.");
      return false;
    }
  };

  return {
    tabId: resolvedTabId,
    preferences,
    snapshot,
    baseline,
    inspectorState,
    errorCode,
    status,
    connect: () => connectToTab(),
    updatePreferences,
    setStatus,
    captureBaseline: () => {
      if (!snapshot || inspectorState !== "live") return;
      setBaseline(structuredClone(snapshot));
      setStatus("Baseline captured in memory.");
    },
    clearBaseline: () => {
      setBaseline(null);
      setStatus("Baseline cleared.");
    },
  };
}
