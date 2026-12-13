"use client";

import { useEffect } from "react";
import { recordIntegrity } from "../api";
import type { IntegrityEvent, IntegrityEventType } from "../types";

export const INTEGRITY_FLUSH_MS = 5000;
/** Bound the queue if the API is unreachable for a long time. */
const MAX_QUEUED = 500;

/**
 * Records browser signals (leaving the tab, copy/paste, …) while an attempt
 * runs and sends them in batches. Nothing is prevented and failures are
 * dropped: this must never get in the candidate's way.
 */
export function useIntegrityMonitor(
  submissionId: string | null | undefined,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled || !submissionId) return;
    let queue: IntegrityEvent[] = [];

    const record = (type: IntegrityEventType) => {
      if (queue.length < MAX_QUEUED)
        queue.push({ type, at: new Date().toISOString() });
    };
    const flush = () => {
      if (!queue.length) return;
      const batch = queue;
      queue = [];
      void recordIntegrity(submissionId, batch);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") record("tab_hidden");
    };
    const onBlur = () => record("window_blur");
    const onCopy = () => record("copy");
    const onPaste = () => record("paste");
    const onContextMenu = () => record("context_menu");
    const onFullscreen = () => {
      if (!document.fullscreenElement) record("fullscreen_exit");
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("pagehide", flush);
    const timer = setInterval(flush, INTEGRITY_FLUSH_MS);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [submissionId, enabled]);
}
