"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { getSession, useSession } from "next-auth/react";
import { requestKeys } from "@/features/interviews/api";
import { messageKeys } from "@/features/messages/api";
import { SUPPORT_ID } from "@/features/messages/constants";
import type { NotificationPage } from "@/features/notifications/types";
import { queryKeys } from "@/lib/query-keys";
import { RealtimeContext } from "@/lib/realtime-status";
import {
  createRealtimeClient,
  getSocketOrigin,
  type RealtimeEventName,
  type RealtimeEvents,
} from "@/lib/socket";

/** Bursts of events collapse into one refetch per query. */
export const INVALIDATE_DEBOUNCE_MS = 300;

const id = (value: unknown) =>
  typeof value === "string" || typeof value === "number"
    ? String(value)
    : undefined;

/**
 * Maps socket signals to query invalidations. Notifications also bump the
 * unread badge immediately; the debounced refetch then reconciles it.
 */
export function createEventHandler(
  queryClient: QueryClient,
  delayMs = INVALIDATE_DEBOUNCE_MS,
) {
  const pending = new Map<string, QueryKey>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    timer = undefined;
    const keys = [...pending.values()];
    pending.clear();
    for (const queryKey of keys)
      void queryClient.invalidateQueries({ queryKey });
  };
  const queue = (...keys: QueryKey[]) => {
    for (const key of keys) pending.set(JSON.stringify(key), key);
    timer ??= setTimeout(flush, delayMs);
  };

  const handle = <E extends RealtimeEventName>(
    event: E,
    payload: RealtimeEvents[E],
  ) => {
    switch (event) {
      case "notification": {
        const item = payload as RealtimeEvents["notification"];
        queryClient.setQueryData<number>(queryKeys.notificationsUnread, (n) =>
          typeof n === "number" ? n + 1 : n,
        );
        queryClient.setQueryData<NotificationPage>(
          queryKeys.notifications,
          (page) =>
            page && item._id && !page.data.some((n) => n._id === item._id)
              ? {
                  ...page,
                  data: [item as never, ...page.data],
                  meta: { ...page.meta, unread: page.meta.unread + 1 },
                }
              : page,
        );
        queue(queryKeys.notificationsAll);
        break;
      }
      case "message": {
        const engagementId = id(
          (payload as RealtimeEvents["message"])?.engagementId,
        );
        queue(
          ...(engagementId ? [messageKeys.thread(engagementId)] : []),
          messageKeys.inbox,
          messageKeys.unread,
        );
        break;
      }
      case "support":
        queue(
          messageKeys.thread(SUPPORT_ID),
          messageKeys.inbox,
          messageKeys.supportUnread,
        );
        break;
      case "engagement":
        queue(requestKeys.all, messageKeys.inbox, ["dashboard", "bookkeeper"]);
        break;
    }
  };

  return {
    handle,
    dispose: () => {
      clearTimeout(timer);
      pending.clear();
    },
  };
}

/** Opens the socket while signed in; a fresh token is read for every attempt. */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    const origin = getSocketOrigin();
    if (!origin) return;
    const events = createEventHandler(queryClient);
    const client = createRealtimeClient({
      origin,
      getToken: async () => {
        const session = await getSession();
        return session?.error ? null : session?.accessToken;
      },
      onEvent: events.handle,
      onStatusChange: setConnected,
    });
    client.start();
    return () => {
      client.stop();
      events.dispose();
      setConnected(false);
    };
  }, [status, queryClient]);

  return (
    <RealtimeContext.Provider value={connected}>
      {children}
    </RealtimeContext.Provider>
  );
}
