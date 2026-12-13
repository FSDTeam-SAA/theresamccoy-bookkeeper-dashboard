"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/features/account/api";
import { fullName } from "@/lib/format";
import { getErrorDetail, getErrorMessage, getErrorStatus } from "@/lib/http";
import { useSaveDraft, useSubmitAssessment } from "../api";
import { answersToDraft, draftToAnswers, unansweredCount } from "../answers";
import { INTEGRITY_NOTICE } from "../constants";
import { attemptLabel } from "../format";
import { formatRemaining, useCountdown } from "../hooks/use-countdown";
import { useIntegrityMonitor } from "../hooks/use-integrity-monitor";
import type { AssessmentForm, Draft, Submission } from "../types";
import { QuestionBlock } from "./question-fields";

const AUTOSAVE_MS = 1500;
const FIVE_MIN = 5 * 60_000;
const ONE_MIN = 60_000;

type SaveOutcome = "ok" | "time_up" | "error";

function Countdown({ remainingMs }: { remainingMs: number }) {
  const warning =
    remainingMs <= 0
      ? null
      : remainingMs <= ONE_MIN
        ? "Less than 1 minute left. Your answers are saved automatically."
        : remainingMs <= FIVE_MIN
          ? "5 minutes left. Your answers are saved automatically."
          : null;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[16px] font-medium text-ink">
        Time left:{" "}
        <span
          role="timer"
          aria-label="Time left"
          className={
            remainingMs <= FIVE_MIN
              ? "text-red-600 tabular-nums"
              : "tabular-nums"
          }
        >
          {formatRemaining(remainingMs)}
        </span>
      </p>
      <p role="status" aria-live="polite" className="text-[14px] text-red-600">
        {warning}
      </p>
    </div>
  );
}

/** A running attempt: answers, autosave, timer, integrity signals, submit. */
export function AssessmentRunner({
  form,
  attempt,
  maxAttempts,
  onSubmitted,
}: {
  form: AssessmentForm;
  /** The draft returned by `POST /applications/start`. */
  attempt: Submission;
  maxAttempts?: number;
  onSubmitted: () => void;
}) {
  const user = useCurrentUser();
  const save = useSaveDraft();
  const submit = useSubmitAssessment(form._id);
  const [draft, setDraft] = useState<Draft>(() =>
    answersToDraft(attempt.answers),
  );
  const [clock, setClock] = useState({
    deadlineAt: attempt.deadlineAt ?? null,
    offset: attempt.clockOffsetMs ?? 0,
  });
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  /** Set once time is up: the form is read-only from then on. */
  const [timeUp, setTimeUp] = useState<null | "submitting" | "pending">(null);
  const finishing = useRef(false);
  const lockNotice = useRef<HTMLDivElement>(null);

  const readOnly = timeUp !== null;
  useIntegrityMonitor(attempt._id, !readOnly);

  const name = user.data ? fullName(user.data) : "";
  const payload = (current: Draft) => ({
    formId: form._id,
    candidateName: name || "Candidate",
    positionName: "Bookkeeper",
    durationMinutes: form.durationMinutes,
    answers: draftToAnswers(form, current),
  });

  /** Time ran out (or the server said so): lock, save once, then submit. */
  const finishOnTimeUp = async (saveFirst: boolean) => {
    if (finishing.current) return;
    finishing.current = true;
    setTimeUp("submitting");
    setConfirming(false);
    setError(null);
    if (saveFirst) {
      try {
        await save.mutateAsync(payload(draft));
        setDirty(false);
      } catch {
        // 409 here just means the server already closed the attempt.
      }
    }
    try {
      await submit.mutateAsync(attempt._id);
      onSubmitted();
    } catch {
      setTimeUp("pending");
    }
  };

  const persist = async (current: Draft): Promise<SaveOutcome> => {
    setSaved("saving");
    try {
      const result = await save.mutateAsync(payload(current));
      setClock({
        deadlineAt: result.deadlineAt ?? null,
        offset: result.clockOffsetMs,
      });
      setDirty(false);
      setSaved("saved");
      return "ok";
    } catch (e) {
      if (getErrorStatus(e) === 409) {
        setSaved("idle");
        void finishOnTimeUp(false);
        return "time_up";
      }
      setSaved("error");
      return "error";
    }
  };

  // Only timed attempts get a deadline from the server.
  const { remainingMs } = useCountdown(
    clock.deadlineAt,
    clock.offset,
    () => void finishOnTimeUp(true),
  );

  // Debounced autosave while editing.
  useEffect(() => {
    if (!dirty || readOnly) return;
    const t = setTimeout(() => void persist(draft), AUTOSAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, dirty, readOnly]);

  // Move focus to the explanation when the form locks.
  useEffect(() => {
    if (timeUp) lockNotice.current?.focus();
  }, [timeUp]);

  const missing = useMemo(() => unansweredCount(form, draft), [form, draft]);

  const doSubmit = async () => {
    if (finishing.current) return;
    setError(null);
    setConfirming(false);
    const outcome = await persist(draft);
    if (outcome === "time_up") return;
    if (outcome === "error") {
      setError(
        "We couldn't save your answers. Check your connection and try again.",
      );
      return;
    }
    finishing.current = true;
    try {
      await submit.mutateAsync(attempt._id);
      onSubmitted();
    } catch (e) {
      finishing.current = false;
      const status = getErrorStatus(e);
      setError(
        status === 502 || status === 503
          ? "Scoring is temporarily unavailable. Your answers are saved — please try again in a few minutes."
          : (getErrorDetail(e) ??
              getErrorMessage(e, "Could not submit the assessment.")),
      );
      if (remainingMs === 0) void finishOnTimeUp(false);
    }
  };

  return (
    <div className="px-4 py-5 sm:px-10">
      <form
        className="mx-auto flex max-w-[900px] flex-col gap-6"
        aria-busy={timeUp === "submitting"}
        onSubmit={(e) => {
          e.preventDefault();
          if (readOnly) return;
          if (missing > 0) setConfirming(true);
          else void doSubmit();
        }}
      >
        <header className="flex flex-col gap-2">
          <h1 className="text-[24px] font-semibold text-brand-900">
            {form.title}
          </h1>
          {form.description && (
            <p className="text-[16px] font-light text-[#6a6a6a]">
              {form.description}
            </p>
          )}
          <p className="text-[14px] text-[#6a6a6a]">
            {attemptLabel(attempt.attempt ?? 1, maxAttempts)}
            {remainingMs === null &&
              ` · Suggested time: ${form.durationMinutes} min (not timed)`}
            {" · "}
            {readOnly
              ? "Read only"
              : saved === "saving"
                ? "Saving…"
                : saved === "saved"
                  ? "All changes saved"
                  : saved === "error"
                    ? "Couldn't save — will retry on your next change"
                    : "Answers save automatically"}
          </p>
          {remainingMs !== null && <Countdown remainingMs={remainingMs} />}
          <p className="text-[13px] font-light text-[#6a6a6a]">
            {INTEGRITY_NOTICE}
          </p>
        </header>

        {timeUp && (
          <div
            ref={lockNotice}
            tabIndex={-1}
            role="alert"
            className="rounded-[8px] border border-[#f5c2c2] bg-[#fdecec] p-4 text-[16px] text-[#b91c1c] outline-none"
          >
            {timeUp === "submitting"
              ? "Time is up — submitting your answers…"
              : "Time is up — your saved answers will be submitted automatically."}
          </div>
        )}

        {form.sections.map((section) => (
          <section key={section._id} className="flex flex-col gap-4">
            <h2 className="text-[20px] font-semibold text-brand-800">
              {section.title}
            </h2>
            {section.description && (
              <p className="text-[14px] font-light text-[#6a6a6a]">
                {section.description}
              </p>
            )}
            {section.questions.map((q) => (
              <QuestionBlock
                key={q._id}
                question={q}
                draft={draft}
                readOnly={readOnly}
                onChange={(key, value) => {
                  setDraft((d) => ({ ...d, [key]: value }));
                  setDirty(true);
                }}
              />
            ))}
          </section>
        ))}

        {error && (
          <p role="alert" className="text-[15px] text-red-600">
            {error}
          </p>
        )}

        {!readOnly && (
          <div className="flex flex-col gap-3">
            {confirming && (
              <div
                role="alertdialog"
                aria-label="Submit with unanswered questions?"
                className="rounded-[8px] border border-[#e6e7e6] bg-white p-4"
              >
                <p className="text-[16px]">
                  {missing} {missing === 1 ? "question has" : "questions have"}{" "}
                  no answer yet. Submit anyway?
                </p>
                <div className="mt-3 flex gap-3">
                  <Button
                    type="button"
                    variant="brand-outline"
                    onClick={() => setConfirming(false)}
                  >
                    Keep working
                  </Button>
                  <Button
                    type="button"
                    variant="brand"
                    onClick={() => void doSubmit()}
                  >
                    Submit anyway
                  </Button>
                </div>
              </div>
            )}
            <Button
              type="submit"
              variant="brand"
              disabled={submit.isPending || save.isPending}
              className="h-[51px] self-start rounded-[6px] px-8 text-[16px]"
            >
              {submit.isPending
                ? "Scoring your answers… this can take up to a minute"
                : "Submit assessment"}
            </Button>
            <p className="text-[13px] font-light text-[#6a6a6a]">
              You can leave and come back — your progress is saved
              {remainingMs !== null ? ", but the timer keeps running." : "."}
            </p>
          </div>
        )}
      </form>
    </div>
  );
}
