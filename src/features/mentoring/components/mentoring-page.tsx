"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTimeZone } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { useBookSlot, useCancelSession, useMySessions, useSlots } from "../api";
import type { MentoringSession } from "../types";

const card =
  "flex flex-col gap-3 rounded-[12px] bg-white p-4 shadow-[4px_4px_10px_0px_rgba(0,0,0,0.1)] sm:flex-row sm:items-center sm:justify-between sm:p-6";

const isHttps = (url?: string) => {
  try {
    return !!url && new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};

function SessionFacts({ session }: { session: MentoringSession }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="text-[16px] font-semibold text-ink">
        <time dateTime={session.startsAt}>
          {formatDateTimeZone(session.startsAt)}
        </time>
      </p>
      <p className="text-[14px] text-[#4d5a6d]">
        Mentor: {session.mentorName} · {session.durationMinutes} min
      </p>
      {session.topic && (
        <p className="text-[14px] text-[#4d5a6d]">Topic: {session.topic}</p>
      )}
    </div>
  );
}

function AvailableSessions() {
  const slots = useSlots();
  const book = useBookSlot();
  const [message, setMessage] = useState<{
    kind: "error" | "success";
    text: string;
  } | null>(null);

  const onBook = async (slot: MentoringSession) => {
    setMessage(null);
    try {
      await book.mutateAsync(slot._id);
      setMessage({
        kind: "success",
        text: `Booked with ${slot.mentorName}. Your meeting link is under My sessions.`,
      });
    } catch (e) {
      setMessage({
        kind: "error",
        text: getErrorMessage(e, "Could not book this session."),
      });
    }
  };

  return (
    <section
      aria-labelledby="available-sessions"
      className="flex flex-col gap-4"
    >
      <h2
        id="available-sessions"
        className="text-[24px] leading-[1.2] font-semibold text-ink"
      >
        Available sessions
      </h2>
      <div aria-live="polite">
        {message && (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={
              message.kind === "error"
                ? "text-[14px] text-red-600"
                : "text-[14px] text-[#00832c]"
            }
          >
            {message.text}
          </p>
        )}
      </div>
      {slots.isLoading ? (
        <p>Loading available sessions…</p>
      ) : slots.isError ? (
        <p role="alert" className="text-red-600">
          {getErrorMessage(slots.error, "We couldn't load available sessions.")}
        </p>
      ) : !slots.data?.length ? (
        <p className="rounded-[12px] bg-white p-6 text-[16px] text-[#6a6a6a]">
          No sessions are open right now. Check back soon.
        </p>
      ) : (
        <ul className="flex flex-col gap-4" aria-label="Available sessions">
          {slots.data.map((slot) => (
            <li key={slot._id} className={card}>
              <SessionFacts session={slot} />
              <Button
                variant="brand"
                disabled={book.isPending}
                aria-label={`Book session with ${slot.mentorName} on ${formatDateTimeZone(slot.startsAt)}`}
                onClick={() => void onBook(slot)}
              >
                Book
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CancelDialog({
  session,
  onClose,
}: {
  session: MentoringSession;
  onClose: () => void;
}) {
  const cancel = useCancelSession();
  const [error, setError] = useState<string | null>(null);
  const confirm = async () => {
    setError(null);
    try {
      await cancel.mutateAsync(session._id);
      onClose();
    } catch (e) {
      setError(getErrorMessage(e, "Could not cancel this session."));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !cancel.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this session?</DialogTitle>
          <DialogDescription>
            {session.mentorName} on {formatDateTimeZone(session.startsAt)}. The
            slot will be released for others.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-[14px] text-red-600">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="brand-outline"
            onClick={onClose}
            disabled={cancel.isPending}
          >
            Keep session
          </Button>
          <Button
            variant="brand"
            onClick={() => void confirm()}
            disabled={cancel.isPending}
          >
            {cancel.isPending ? "Cancelling…" : "Cancel session"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MySessions() {
  const mine = useMySessions();
  const [cancelling, setCancelling] = useState<MentoringSession | null>(null);
  const [now] = useState(() => Date.now());
  const sessions = mine.data ?? [];
  const upcoming = sessions
    .filter(
      (s) => s.status === "booked" && new Date(s.startsAt).getTime() >= now,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = sessions
    .filter((s) => !upcoming.includes(s) && s.status !== "cancelled")
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));

  return (
    <section aria-labelledby="my-sessions" className="flex flex-col gap-4">
      <h2
        id="my-sessions"
        className="text-[24px] leading-[1.2] font-semibold text-ink"
      >
        My sessions
      </h2>
      {mine.isLoading ? (
        <p>Loading your sessions…</p>
      ) : mine.isError ? (
        <p role="alert" className="text-red-600">
          {getErrorMessage(mine.error, "We couldn't load your sessions.")}
        </p>
      ) : (
        <>
          <h3 className="text-[18px] font-semibold text-ink">Upcoming</h3>
          {upcoming.length ? (
            <ul className="flex flex-col gap-4" aria-label="Upcoming sessions">
              {upcoming.map((s) => (
                <li key={s._id} className={card}>
                  <div className="flex flex-col gap-2">
                    <SessionFacts session={s} />
                    {isHttps(s.meetingLink) && (
                      <a
                        href={s.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[14px] font-medium text-brand-900 underline underline-offset-4"
                      >
                        Join meeting
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    )}
                  </div>
                  <Button
                    variant="brand-outline"
                    aria-label={`Cancel session with ${s.mentorName} on ${formatDateTimeZone(s.startsAt)}`}
                    onClick={() => setCancelling(s)}
                  >
                    Cancel
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[12px] bg-white p-6 text-[16px] text-[#6a6a6a]">
              You have no upcoming sessions.
            </p>
          )}
          {past.length > 0 && (
            <>
              <h3 className="text-[18px] font-semibold text-ink">
                Past and completed
              </h3>
              <ul className="flex flex-col gap-4" aria-label="Past sessions">
                {past.map((s) => (
                  <li key={s._id} className={card}>
                    <SessionFacts session={s} />
                    <span className="text-[13px] text-[#6a6a6a] capitalize">
                      {s.status === "completed" ? "Completed" : "Past"}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {cancelling && (
        <CancelDialog
          session={cancelling}
          onClose={() => setCancelling(null)}
        />
      )}
    </section>
  );
}

/** Mentoring hub: book open sessions and manage mine. */
export function MentoringPage() {
  return (
    <div className="flex flex-col gap-10 px-4 py-5 sm:px-6 sm:py-6">
      <AvailableSessions />
      <MySessions />
    </div>
  );
}
