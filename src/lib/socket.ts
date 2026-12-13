import { io, type Socket } from "socket.io-client";

/**
 * Push-only Socket.IO client (contract: backend `docs/realtime.md`).
 * The client never emits; every event is a signal to refetch over REST.
 *
 * Framework-free on purpose: the access token is injected through `getToken`.
 * Identical copies live in every frontend.
 */

export type RealtimeEvents = {
  notification: Record<string, unknown> & { _id?: string };
  message: { engagementId: string };
  support: { userId: string };
  engagement: { engagementId: string; kind: string };
};
export type RealtimeEventName = keyof RealtimeEvents;
export const REALTIME_EVENTS: readonly RealtimeEventName[] = [
  "notification",
  "message",
  "support",
  "engagement",
];

export type RealtimeClientOptions = {
  /** Socket origin: the API URL without `/api/v1`. */
  origin: string;
  /** Returns the current access token, or null when signed out / unavailable. */
  getToken: () => Promise<string | null | undefined>;
  onEvent: <E extends RealtimeEventName>(
    event: E,
    payload: RealtimeEvents[E],
  ) => void;
  onStatusChange?: (connected: boolean) => void;
  /** First retry delay; doubles up to `maxDelayMs`. */
  baseDelayMs?: number;
  maxDelayMs?: number;
  /** Consecutive failed attempts before giving up (REST polling keeps working). */
  maxAttempts?: number;
};

export type RealtimeClient = { start: () => void; stop: () => void };

/** `https://api.example.com/api/v1` -> `https://api.example.com`. */
export function getSocketOrigin(apiUrl = process.env.NEXT_PUBLIC_API_URL) {
  return apiUrl ? new URL(apiUrl).origin : null;
}

export function createRealtimeClient(
  options: RealtimeClientOptions,
): RealtimeClient {
  const {
    origin,
    getToken,
    onEvent,
    onStatusChange,
    baseDelayMs = 1_000,
    maxDelayMs = 30_000,
    maxAttempts = 8,
  } = options;

  let socket: Socket | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let connected = false;
  let attempts = 0;
  /** Bumped on every connect/stop so stale sockets and async results are ignored. */
  let generation = 0;

  const setConnected = (value: boolean) => {
    if (connected === value) return;
    connected = value;
    onStatusChange?.(value);
  };

  const teardown = () => {
    generation += 1;
    clearTimeout(timer);
    socket?.disconnect();
    socket = null;
    setConnected(false);
  };

  const scheduleRetry = () => {
    if (!running) return;
    if (attempts >= maxAttempts) {
      running = false;
      return;
    }
    const delay = Math.min(baseDelayMs * 2 ** attempts, maxDelayMs);
    attempts += 1;
    clearTimeout(timer);
    timer = setTimeout(() => void connect(), delay);
  };

  const connect = async () => {
    if (!running) return;
    const mine = ++generation;
    let token: string | null | undefined;
    try {
      token = await getToken();
    } catch {
      token = null;
    }
    if (!running || mine !== generation) return;
    if (!token) return scheduleRetry();

    // One-shot sockets: we own reconnection so every attempt uses a fresh token.
    const current = io(origin, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
    });
    socket = current;
    const lost = () => {
      if (mine !== generation) return;
      generation += 1; // later `disconnect` after `unauthorized` is a duplicate
      socket = null;
      setConnected(false);
      current.disconnect();
      scheduleRetry();
    };
    current.on("connect", () => {
      if (mine !== generation) return;
      attempts = 0;
      setConnected(true);
    });
    current.on("disconnect", lost);
    current.on("connect_error", lost);
    current.on("unauthorized", lost);
    current.on("too_many_connections", () => {
      if (mine !== generation) return;
      running = false;
      teardown();
    });
    for (const name of REALTIME_EVENTS) {
      current.on(name, (payload: RealtimeEvents[typeof name]) => {
        if (mine === generation) onEvent(name, payload as never);
      });
    }
  };

  return {
    start() {
      if (running) return;
      running = true;
      attempts = 0;
      void connect();
    },
    stop() {
      running = false;
      teardown();
    },
  };
}
