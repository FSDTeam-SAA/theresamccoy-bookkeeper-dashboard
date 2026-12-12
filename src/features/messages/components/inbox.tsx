"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { differenceInSeconds, formatDistanceToNowStrict } from "date-fns";
import { MaskIcon } from "@/components/layout/mask-icon";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import {
  useConversations,
  useMarkRead,
  useSendMessage,
  useThread,
} from "../api";
import {
  COMPOSER_PLACEHOLDER,
  ICONS,
  MAX_LENGTH,
  MESSAGES_HREF,
  SUPPORT_AVATAR,
  SUPPORT_ID,
  conversationHref,
} from "../constants";
import type { Conversation, Message } from "../types";

const LG_QUERY = "(min-width: 1024px)";

const timeLabel = (at: string) =>
  differenceInSeconds(new Date(), new Date(at)) < 60
    ? "Just now"
    : formatDistanceToNowStrict(new Date(at), { addSuffix: true });

function Avatar({
  conversation,
  size,
}: {
  conversation: Conversation;
  size: number;
}) {
  return conversation.kind === "support" ? (
    <Image
      src={SUPPORT_AVATAR}
      width={size}
      height={size}
      alt=""
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <UserAvatar
      name={conversation.name}
      src={conversation.picture}
      size={size}
    />
  );
}

/* ---------- conversation list ---------- */
function ConversationRow({
  conversation,
  active,
}: {
  conversation: Conversation;
  active: boolean;
}) {
  const metaColor = active ? "text-[#536467]" : "text-muted-text";
  const unread = conversation.unread > 0;
  return (
    <li>
      <Link
        href={conversationHref(conversation.id)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-start gap-2 border-l-2 py-4 pr-5 pl-[18px] outline-none focus-visible:ring-[3px] focus-visible:ring-brand-400/40 focus-visible:ring-inset",
          active
            ? "border-brand-900 border-b border-b-[#e6ebea] bg-brand-50"
            : "border-transparent hover:bg-brand-50/60",
        )}
      >
        <Avatar conversation={conversation} size={60} />
        <span className="flex min-w-0 flex-1 flex-col gap-1 leading-[1.2]">
          <span className="flex flex-col gap-[2px]">
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-[16px] font-normal text-[#102a2b]">
                {conversation.name}
              </span>
              <span
                className={cn("shrink-0 text-[12px] font-light", metaColor)}
              >
                {conversation.last ? timeLabel(conversation.last.at) : null}
              </span>
            </span>
            <span className={cn("truncate text-[12px] font-light", metaColor)}>
              {conversation.subtitle}
            </span>
          </span>
          <span
            className={cn(
              "truncate text-[14px]",
              unread
                ? "font-normal text-[#102a2b]"
                : cn("font-light", metaColor),
            )}
          >
            {conversation.last
              ? `${conversation.last.mine ? "You: " : ""}${conversation.last.text}`
              : "No messages yet"}
          </span>
        </span>
        {unread ? (
          <span className="flex shrink-0 pt-[6px]">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-brand-900"
            />
            <span className="sr-only">{conversation.unread} unread</span>
          </span>
        ) : null}
      </Link>
    </li>
  );
}

function ConversationList({
  conversations,
  loading,
  error,
  activeId,
}: {
  conversations: Conversation[];
  loading: boolean;
  error: unknown;
  activeId: string;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = conversations.filter(
    (c) =>
      !needle ||
      [c.name, c.subtitle, c.last?.text ?? ""].some((f) =>
        f.toLowerCase().includes(needle),
      ),
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-[#e6ebea] px-5 pt-5 pb-[21px]">
        <h1 className="text-[28px] leading-[1.2] font-medium text-brand-900 sm:text-[32px]">
          Messages
        </h1>
      </div>
      <div className="border-b border-[#e6ebea] px-5 py-3">
        <label htmlFor={searchId} className="sr-only">
          Search conversations
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search conversations"
          className="h-10 w-full rounded-full border border-[#c3c3c3] bg-white px-4 text-[14px] font-light text-ink outline-none placeholder:text-[#4d4d4d] focus-visible:border-brand-400 focus-visible:ring-[3px] focus-visible:ring-brand-400/40"
        />
      </div>
      <nav
        aria-label="Conversations"
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {loading ? (
          <p className="px-5 py-6 text-[14px] text-muted-text">
            Loading conversations…
          </p>
        ) : error ? (
          <p role="alert" className="px-5 py-6 text-[14px] text-red-600">
            {getErrorMessage(error, "We couldn't load your messages.")}
          </p>
        ) : visible.length ? (
          <ul>
            {visible.map((c) => (
              <ConversationRow
                key={c.id}
                conversation={c}
                active={c.id === activeId}
              />
            ))}
          </ul>
        ) : (
          <p role="status" className="px-5 py-6 text-[14px] text-muted-text">
            No conversations match “{query.trim()}”.
          </p>
        )}
        {!loading && !error && conversations.length === 1 && !needle ? (
          <p className="px-5 py-4 text-[13px] text-muted-text">
            Project chats unlock when a business pays and the engagement goes
            active.
          </p>
        ) : null}
      </nav>
    </div>
  );
}

/* ---------- thread ---------- */

function MessageBubble({
  message,
  conversation,
}: {
  message: Message;
  conversation: Conversation;
}) {
  const mine = message.mine;
  return (
    <li
      className={cn(
        "flex w-full gap-[10px]",
        mine ? "justify-end" : "items-end",
      )}
    >
      {mine ? null : (
        <span className="mb-[18px]">
          <Avatar conversation={conversation} size={30} />
        </span>
      )}
      <div
        className={cn(
          "flex max-w-[85%] flex-col gap-1 sm:max-w-[70%]",
          mine ? "items-end" : "items-start",
        )}
      >
        <p
          className={cn(
            "text-[15px] leading-[1.2] font-light break-words whitespace-pre-wrap sm:text-[16px]",
            mine
              ? "rounded-[14px_14px_4px_14px] bg-brand-900 px-[14px] py-[10px] text-mist"
              : "rounded-[14px_14px_14px_4px] border border-[#eff1f1] bg-white px-[15px] py-[11px] text-[#102a2b]",
          )}
        >
          <span className="sr-only">{mine ? "You: " : null}</span>
          {message.text}
        </p>
        <p
          className={cn(
            "text-[12px] leading-[1.2] font-light text-muted-text",
            mine && "text-right",
          )}
        >
          {timeLabel(message.at)}
        </p>
      </div>
    </li>
  );
}

function Composer({ conversation }: { conversation: Conversation }) {
  const inputId = useId();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const send = useSendMessage(conversation.id);
  const text = draft.trim();

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!text || send.isPending) return;
    setError(null);
    try {
      await send.mutateAsync(text);
      setDraft("");
      inputRef.current?.focus();
    } catch (e) {
      setError(
        getErrorMessage(e, "Your message wasn't sent. Please try again."),
      );
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <form
      onSubmit={submit}
      className="flex shrink-0 flex-col gap-2 border-t border-[#d5e4e3] bg-white px-4 pt-[17px] pb-4 sm:px-6"
    >
      {error && (
        <p role="alert" className="text-[13px] text-red-600">
          {error}
        </p>
      )}
      <div className="flex items-center gap-[10px]">
        <label htmlFor={inputId} className="sr-only">
          Message {conversation.name}
        </label>
        <Textarea
          id={inputId}
          ref={inputRef}
          rows={1}
          value={draft}
          maxLength={MAX_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={COMPOSER_PLACEHOLDER}
          aria-describedby={`${inputId}-hint`}
          className="max-h-40 min-h-0 flex-1 resize-none rounded-[32px] border-[#c3c3c3] bg-white p-4 font-onest text-[16px] leading-[1.2] font-light text-ink shadow-none placeholder:text-[#4d4d4d] focus-visible:border-brand-400 focus-visible:ring-brand-400/40 md:text-[16px]"
        />
        <span id={`${inputId}-hint`} className="sr-only">
          Press Enter to send, Shift plus Enter for a new line.
        </span>
        <button
          type="submit"
          aria-label="Send message"
          disabled={!text || send.isPending}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-900 outline-none hover:bg-brand-800 focus-visible:ring-[3px] focus-visible:ring-brand-400/40 disabled:cursor-not-allowed disabled:opacity-60 lg:size-[38px]"
        >
          <Image src={ICONS.send} width={20} height={20} alt="" />
        </button>
      </div>
    </form>
  );
}

function Thread({
  conversation,
  isDefaultView,
}: {
  conversation: Conversation;
  isDefaultView: boolean;
}) {
  const { query, messages, newestUnreadId } = useThread(conversation.id);
  const markRead = useMarkRead(conversation.id);
  const endRef = useRef<HTMLLIElement>(null);
  const titleId = useId();
  const lastRead = useRef<string | null>(null);

  // Mark read once the thread is actually on screen (the default thread is hidden below lg).
  useEffect(() => {
    if (!newestUnreadId || lastRead.current === newestUnreadId) return;
    if (isDefaultView && !window.matchMedia(LG_QUERY).matches) return;
    lastRead.current = newestUnreadId;
    markRead.mutate(newestUnreadId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newestUnreadId, isDefaultView]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  return (
    <section aria-labelledby={titleId} className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-[#d5e4e3] bg-brand-50 px-4 pt-5 pb-[21px] sm:px-5">
        <Link
          href={MESSAGES_HREF}
          aria-label="Back to conversations"
          className="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-text outline-none hover:bg-brand-900/5 focus-visible:ring-[3px] focus-visible:ring-brand-400/40 lg:hidden"
        >
          <MaskIcon src={ICONS.back} className="-rotate-90" />
        </Link>
        <Avatar conversation={conversation} size={56} />
        <div className="flex min-w-0 flex-col gap-2 leading-[1.2]">
          <h2
            id={titleId}
            className="truncate text-[24px] font-medium text-brand-900 sm:text-[32px]"
          >
            {conversation.name}
          </h2>
          <p className="truncate text-[16px] font-light text-muted-text sm:text-[20px]">
            {conversation.subtitle}
          </p>
        </div>
      </header>

      <ol
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label={`Conversation with ${conversation.name}`}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5"
      >
        {query.isLoading ? (
          <li className="text-[14px] text-muted-text">Loading messages…</li>
        ) : query.isError ? (
          <li role="alert" className="text-[14px] text-red-600">
            {getErrorMessage(
              query.error,
              "We couldn't load this conversation.",
            )}
          </li>
        ) : messages.length === 0 ? (
          <li className="text-[14px] text-muted-text">
            No messages yet. Say hello!
          </li>
        ) : (
          messages.map((m) => (
            <MessageBubble key={m.id} message={m} conversation={conversation} />
          ))
        )}
        <li ref={endRef} aria-hidden="true" className="h-0 shrink-0" />
      </ol>

      <Composer key={conversation.id} conversation={conversation} />
    </section>
  );
}

/**
 * Inbox: Platform Support plus one thread per active, paid engagement. From lg
 * up the list and thread sit side by side; below lg `/messages` shows the list
 * and `/messages/[id]` the thread. Threads poll every 5 s while the tab is visible.
 */
export function Inbox({ conversationId }: { conversationId?: string }) {
  const { conversations, isLoading, error } = useConversations();
  const activeId = conversationId ?? SUPPORT_ID;
  const threadOpen = Boolean(conversationId);
  const conversation = conversations.find((c) => c.id === activeId);

  return (
    <div className="flex h-[calc(100dvh-77px)] min-h-[480px] lg:h-dvh">
      <div
        className={cn(
          "w-full shrink-0 flex-col bg-mist lg:flex lg:w-[340px]",
          threadOpen ? "hidden" : "flex",
        )}
      >
        <ConversationList
          conversations={conversations}
          loading={isLoading}
          error={error}
          activeId={activeId}
        />
      </div>
      <div
        className={cn(
          "min-w-0 flex-1 flex-col bg-mist lg:flex lg:border-l lg:border-[#b2bfbf]",
          threadOpen ? "flex" : "hidden",
        )}
      >
        {conversation ? (
          <Thread
            key={conversation.id}
            conversation={conversation}
            isDefaultView={!threadOpen}
          />
        ) : isLoading ? (
          <p className="p-5 text-[14px] text-muted-text">Loading…</p>
        ) : (
          <p role="status" className="p-5 text-[14px] text-muted-text">
            This conversation isn’t available. Project chats open once the
            engagement is active and paid.
          </p>
        )}
      </div>
    </div>
  );
}
