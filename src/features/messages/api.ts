"use client";

import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useCurrentUser } from "@/features/account/api";
import { api } from "@/lib/api";
import { fullName } from "@/lib/format";
import { documentKeys, UPLOAD_TIMEOUT_MS } from "@/features/documents/api";
import { getData, sendData, toFormData } from "@/lib/http";
import { useRealtimeConnected } from "@/lib/realtime-status";
import { PAGE_SIZE, SUPPORT_ID } from "./constants";
import type {
  ApiAttachment,
  ApiInbox,
  ApiMessage,
  ApiUnread,
  Conversation,
  Message,
} from "./types";

/**
 * Without the socket: poll, and only while the tab is visible. While it is
 * connected, pushes drive refetches and polling is a slow safety net.
 */
export const THREAD_POLL_MS = 5_000;
export const INBOX_POLL_MS = 30_000;
export const POLL_CONNECTED_MS = 60_000;

export const messageKeys = {
  all: ["messages"] as const,
  inbox: ["messages", "inbox"] as const,
  unread: ["messages", "unread"] as const,
  supportUnread: ["messages", "support-unread"] as const,
  thread: (id: string) => ["messages", "thread", id] as const,
};

const previewText = (m: ApiMessage) =>
  m.text || (m.attachments?.length ? "Sent an attachment" : "");

const senderOf = (m: ApiMessage) =>
  typeof m.senderId === "object" ? m.senderId._id : String(m.senderId);

export function useConversations() {
  const { status } = useSession();
  const enabled = status === "authenticated";
  const me = useCurrentUser().data?._id;
  const connected = useRealtimeConnected();
  const opts = {
    enabled,
    refetchInterval: connected ? POLL_CONNECTED_MS : INBOX_POLL_MS,
    refetchIntervalInBackground: false,
  } as const;
  const inbox = useQuery({
    queryKey: messageKeys.inbox,
    queryFn: () => getData<ApiInbox>("/engagement/messages/inbox"),
    ...opts,
  });
  const unread = useQuery({
    queryKey: messageKeys.unread,
    queryFn: () => getData<ApiUnread>("/engagement/inbox/me"),
    ...opts,
  });
  const supportUnread = useQuery({
    queryKey: messageKeys.supportUnread,
    queryFn: () => getData<{ unreadCount: number }>("/support/me/unread"),
    ...opts,
  });

  const conversations = useMemo<Conversation[]>(() => {
    if (!inbox.data) return [];
    const counts = new Map(
      (unread.data ?? []).map((u) => [String(u.engagement._id), u.unreadCount]),
    );
    const support = inbox.data.supportThread.lastMessage;
    const list: Conversation[] = [
      {
        id: SUPPORT_ID,
        kind: "support",
        name: "Platform Support",
        subtitle: "Bookkeepers Marketplace",
        unread: supportUnread.data?.unreadCount ?? 0,
        last: support
          ? {
              text: previewText(support),
              at: support.createdAt,
              mine: !support.fromAdmin,
            }
          : undefined,
      },
    ];
    for (const e of inbox.data.engagements) {
      const other = typeof e.otherParty === "object" ? e.otherParty : undefined;
      const last = e.lastMessage;
      list.push({
        id: String(e.engagementId),
        kind: "engagement",
        name: fullName(other, "Business owner"),
        subtitle: e.projectTitle ?? "Project",
        picture: other?.profilePicture,
        unread: counts.get(String(e.engagementId)) ?? 0,
        last: last
          ? {
              text: previewText(last),
              at: last.createdAt,
              mine: senderOf(last) === me,
            }
          : undefined,
      });
    }
    return list;
  }, [inbox.data, unread.data, supportUnread.data, me]);

  return { conversations, isLoading: inbox.isLoading, error: inbox.error };
}

const threadUrl = (id: string) =>
  id === SUPPORT_ID ? "/support/me" : `/engagement/${id}/messages`;

export function useThread(id: string) {
  const { status } = useSession();
  const me = useCurrentUser().data?._id;
  const connected = useRealtimeConnected();
  const query = useQuery({
    queryKey: messageKeys.thread(id),
    queryFn: () => getData<ApiMessage[]>(threadUrl(id)),
    enabled: status === "authenticated",
    refetchInterval: connected ? POLL_CONNECTED_MS : THREAD_POLL_MS,
    refetchIntervalInBackground: false,
  });
  /** Pages fetched with `?before=`, newest first; kept outside the polled query. */
  const [older, setOlder] = useState<ApiMessage[]>([]);
  const [exhausted, setExhausted] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<unknown>(null);

  const raw = query.data;
  /** Newest first, de-duplicated (a refetch window can overlap loaded pages). */
  const all = useMemo(() => {
    const seen = new Set<string>();
    return [...(raw ?? []), ...older].filter((m) => {
      if (seen.has(m._id)) return false;
      seen.add(m._id);
      return true;
    });
  }, [raw, older]);
  const hasMore =
    !exhausted && (older.length > 0 || (raw?.length ?? 0) >= PAGE_SIZE);

  const loadOlder = useCallback(async () => {
    const oldest = all[all.length - 1];
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    setOlderError(null);
    try {
      const page = await getData<ApiMessage[]>(threadUrl(id), {
        params: { before: oldest._id },
      });
      setOlder((prev) => [...prev, ...page]);
      if (page.length < PAGE_SIZE) setExhausted(true);
    } catch (error) {
      setOlderError(error);
    } finally {
      setLoadingOlder(false);
    }
  }, [all, id, loadingOlder]);

  const messages = useMemo<Message[]>(
    () =>
      [...all].reverse().map((m) => ({
        id: m._id,
        text: m.text,
        at: m.createdAt,
        mine: id === SUPPORT_ID ? !m.fromAdmin : senderOf(m) === me,
        attachments: (m.attachments ?? []).filter(
          (a): a is ApiAttachment => typeof a === "object" && a !== null,
        ),
      })),
    [all, id, me],
  );
  /** Newest message from the other side that I haven't marked read. */
  const newestUnread = useMemo(
    () =>
      (raw ?? []).find(
        (m) =>
          !m.readAt && (id === SUPPORT_ID ? m.fromAdmin : senderOf(m) !== me),
      ),
    [raw, id, me],
  );
  return {
    query,
    messages,
    newestUnreadId: newestUnread?._id,
    hasMore,
    loadOlder,
    loadingOlder,
    olderError,
  };
}

/** Files a message shares must be filed under the same engagement. */
export async function uploadMessageFile(
  engagementId: string,
  file: File,
  onProgress?: (percent: number) => void,
) {
  const doc = await sendData<{ _id: string }>(
    "post",
    "/documents",
    toFormData({ category: "other", engagementId }, { file }),
    {
      timeout: UPLOAD_TIMEOUT_MS,
      onUploadProgress: (e) => {
        if (e.total) onProgress?.(Math.round((e.loaded / e.total) * 100));
      },
    },
  );
  return doc._id;
}

export function useSendMessage(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      text,
      attachments,
    }: {
      text: string;
      attachments?: string[];
    }) =>
      sendData<ApiMessage>(
        "post",
        id === SUPPORT_ID ? "/support/me" : `/engagement/${id}/messages`,
        attachments?.length ? { text, attachments } : { text },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.all });
      return queryClient.invalidateQueries({ queryKey: messageKeys.all });
    },
  });
}

export function useMarkRead(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (through: string) => {
      await api.patch(
        id === SUPPORT_ID
          ? "/support/me/read"
          : `/engagement/${id}/messages/read`,
        { through },
      );
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: messageKeys.all }),
  });
}
