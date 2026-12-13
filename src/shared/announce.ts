import { useCallback, useEffect, useRef, useState } from "preact/hooks";

export function notifyScreenReader(message: string): void {
  if (!message) return;
  const doc = document as Document & {
    ariaNotify?: (text: string, options?: { priority?: "normal" | "high" }) => void;
  };
  if (typeof doc.ariaNotify === "function") {
    try {
      doc.ariaNotify(message, { priority: "normal" });
    } catch {
      // Fallback live region handles the announcement.
    }
  }
}

export function useToast(durationMs = 3200) {
  const [message, setMessage] = useState("");
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleHide = useCallback(() => {
    clearTimer();
    timerRef.current = setTimeout(() => {
      if (!pausedRef.current) setVisible(false);
    }, durationMs);
  }, [clearTimer, durationMs]);

  const show = useCallback(
    (text: string) => {
      setMessage(text);
      if (!text) {
        setVisible(false);
        clearTimer();
        return;
      }
      setVisible(true);
      notifyScreenReader(text);
      scheduleHide();
    },
    [clearTimer, scheduleHide],
  );

  const dismiss = useCallback(() => {
    clearTimer();
    setVisible(false);
  }, [clearTimer]);

  const pause = useCallback(() => {
    pausedRef.current = true;
    clearTimer();
  }, [clearTimer]);

  const resume = useCallback(() => {
    pausedRef.current = false;
    if (visible) scheduleHide();
  }, [scheduleHide, visible]);

  useEffect(() => clearTimer, [clearTimer]);

  return { message, visible, show, dismiss, pause, resume };
}
