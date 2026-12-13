import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { useRealtimeConnected } from "@/lib/realtime-status";
import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications.api";

export const UNREAD_POLL_MS = 30_000;
/** Safety net while the socket is connected. */
export const UNREAD_POLL_CONNECTED_MS = 60_000;

/** Badge count; live over the socket, polled (slower when connected) while the tab is visible. */
export function useUnreadNotifications() {
  const connected = useRealtimeConnected();
  return useQuery({
    queryKey: queryKeys.notificationsUnread,
    queryFn: getUnreadCount,
    refetchInterval: connected ? UNREAD_POLL_CONNECTED_MS : UNREAD_POLL_MS,
    refetchIntervalInBackground: false,
  });
}

/** Latest notifications; fetched when the panel opens. */
export function useNotificationList(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => listNotifications(20),
    enabled,
    staleTime: 0,
  });
}

export function useMarkNotificationRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.notificationsAll }),
  });
}

export function useMarkAllNotificationsRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.notificationsAll }),
  });
}
