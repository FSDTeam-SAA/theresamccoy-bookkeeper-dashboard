"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useCurrentUser } from "@/features/account/api";
import { api } from "@/lib/api";
import { fullName } from "@/lib/format";
import { getData, sendData } from "@/lib/http";
import { SUPPORT_ID } from "./constants";
import type {
  ApiInbox,
  ApiMessage,
  ApiUnread,
  Conversation,
  Message,
} from "./types";

/** No websocket yet: poll, and only while the tab is visible. */
const THREAD_POLL_MS = 5_000;
const INBOX_POLL_MS = 30_000;

export const messageKeys = {
  all: ["messages"] as const,
  inbox: ["messages", "inbox"] as const,
  unread: ["messages", "unread"] as const,
  supportUnread: ["messages", "support-unread"] as const,
  thread: (id: string) => ["messages", "thread", id] as const,
};

const senderOf = (m: ApiMessage) =>
  typeof m.senderId === "object" ? m.senderId._id : String(m.senderId);

export function useConversations() {
  const { status } = useSession();
  const enabled = status === "authenticated";
  const me = useCurrentUser().data?._id;
  const opts = {
    enabled,
    refetchInterval: INBOX_POLL_MS,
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
              text: support.text,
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
          ? { text: last.text, at: last.createdAt, mine: senderOf(last) === me }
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
  const query = useQuery({
    queryKey: messageKeys.thread(id),
    queryFn: () => getData<ApiMessage[]>(threadUrl(id)),
    enabled: status === "authenticated",
    refetchInterval: THREAD_POLL_MS,
    refetchIntervalInBackground: false,
  });
  const raw = query.data;
  const messages = useMemo<Message[]>(
    () =>
      [...(raw ?? [])].reverse().map((m) => ({
        id: m._id,
        text: m.text,
        at: m.createdAt,
        mine: id === SUPPORT_ID ? !m.fromAdmin : senderOf(m) === me,
      })),
    [raw, id, me],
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
  return { query, messages, newestUnreadId: newestUnread?._id };
}

export function useSendMessage(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      sendData<ApiMessage>(
        "post",
        id === SUPPORT_ID ? "/support/me" : `/engagement/${id}/messages`,
        { text },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: messageKeys.all }),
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
