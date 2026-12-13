"use client";

import { useEffect, useRef, useState } from "react";

const TICK_MS = 1000;

/**
 * Time left until `deadlineAt` by the server's clock: `offsetMs` is
 * serverNow − Date.now() when the server answered (see `withClockOffset`).
 * Calls `onExpire` once when it reaches zero. `remainingMs` is null when
 * there is no deadline.
 */
export function useCountdown(
  deadlineAt: string | null | undefined,
  offsetMs: number,
  onExpire?: () => void,
) {
  const [now, setNow] = useState(() => Date.now());
  const expire = useRef(onExpire);
  const fired = useRef(false);

  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);

  const deadline = deadlineAt ? Date.parse(deadlineAt) : NaN;
  const hasDeadline = Number.isFinite(deadline);

  useEffect(() => {
    if (!hasDeadline) return;
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [hasDeadline]);

  const remainingMs = hasDeadline
    ? Math.max(deadline - (now + offsetMs), 0)
    : null;

  useEffect(() => {
    if (remainingMs !== 0 || fired.current) return;
    fired.current = true;
    expire.current?.();
  }, [remainingMs]);

  return { remainingMs, expired: remainingMs === 0 };
}

/** "1:05:09" / "4:07" */
export function formatRemaining(ms: number) {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
