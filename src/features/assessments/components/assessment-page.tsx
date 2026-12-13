"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { getErrorMessage, getErrorStatus } from "@/lib/http";
import {
  useAssessmentForm,
  useAssessmentFormStats,
  useMySubmission,
  useStartAssessment,
} from "../api";
import { ASSESSMENTS_HUB_HREF, INTEGRITY_NOTICE } from "../constants";
import { attemptLabel, humanizeDates, retakeMessage } from "../format";
import type { AssessmentForm, AttemptPolicy, Submission } from "../types";
import { AssessmentRunner } from "./assessment-runner";
import { ResultsCard } from "./results-card";

const shell = "px-4 py-5 sm:px-10";
const card =
  "mx-auto flex max-w-[900px] flex-col gap-4 rounded-[8px] bg-white px-6 py-8 drop-shadow-[4px_6px_4px_rgba(0,0,0,0.12)]";

function Notice({ title, message }: { title: string; message?: string }) {
  return (
    <div className={shell}>
      <div className="mx-auto flex max-w-[640px] flex-col items-center gap-4 rounded-[8px] bg-white px-6 py-10 text-center drop-shadow-[4px_6px_4px_rgba(0,0,0,0.12)]">
        <h2 className="text-[20px] font-semibold text-brand-900">{title}</h2>
        {message && (
          <p className="text-[16px] font-light text-muted-text">{message}</p>
        )}
        <Button
          asChild
          variant="brand"
          className="h-12 rounded-[4px] px-6 text-[16px]"
        >
          <Link href={ASSESSMENTS_HUB_HREF}>Back to Assessments</Link>
        </Button>
      </div>
    </div>
  );
}

/** Copy for a failed start: 409 carries the server's reason (with dates). */
function startError(error: unknown) {
  const message = getErrorMessage(error, "We couldn't start the assessment.");
  return getErrorStatus(error) === 409 ? humanizeDates(message) : message;
}

/** Before an attempt: timing, attempt count, integrity notice, Start. */
function Intro({
  form,
  nextAttempt,
  maxAttempts,
  policy,
  starting,
  error,
  onStart,
  latest,
}: {
  form: AssessmentForm;
  nextAttempt: number;
  maxAttempts?: number;
  policy?: AttemptPolicy;
  starting: boolean;
  error: string | null;
  onStart: () => void;
  latest: Submission | null;
}) {
  const retake = policy ? retakeMessage(policy) : null;
  // After an attempt, wait for the server's retake policy before offering one.
  const canStart = retake ? retake.canRetake : !latest;
  return (
    <div className={`${shell} flex flex-col gap-6`}>
      {latest && (
        <div className="mx-auto w-full max-w-[900px]">
          <ResultsCard submission={latest} form={form} />
        </div>
      )}
      <section aria-labelledby="assessment-intro" className={card}>
        <h1
          id="assessment-intro"
          className="text-[24px] font-semibold text-brand-900"
        >
          {form.title}
        </h1>
        {form.description && (
          <p className="text-[16px] font-light text-[#6a6a6a]">
            {form.description}
          </p>
        )}
        <ul className="flex flex-col gap-1 text-[15px] text-ink">
          <li>
            {form.timed
              ? `Time limit: ${form.durationMinutes} min. The timer starts when you press Start and keeps running if you leave; your answers are submitted when it runs out.`
              : `Suggested time: ${form.durationMinutes} min (not timed).`}
          </li>
          {canStart && <li>{attemptLabel(nextAttempt, maxAttempts)}</li>}
          {retake && <li>{retake.message}</li>}
        </ul>
        <p className="text-[14px] text-[#6a6a6a]">{INTEGRITY_NOTICE}</p>
        {error && (
          <p role="alert" className="text-[15px] text-red-600">
            {error}
          </p>
        )}
        {canStart && (
          <Button
            type="button"
            variant="brand"
            disabled={starting}
            onClick={onStart}
            className="h-12 self-start rounded-[4px] px-8 text-[16px]"
          >
            {starting
              ? "Starting…"
              : latest
                ? "Start retake"
                : "Start assessment"}
          </Button>
        )}
        {!canStart && (
          <Button
            asChild
            variant="brand-outline"
            className="h-12 self-start rounded-[4px] px-6 text-[16px]"
          >
            <Link href={ASSESSMENTS_HUB_HREF}>Back to Assessments</Link>
          </Button>
        )}
      </section>
    </div>
  );
}

export function AssessmentPage({ formId }: { formId: string }) {
  const form = useAssessmentForm(formId);
  const mine = useMySubmission(formId);
  const stats = useAssessmentFormStats();
  const start = useStartAssessment(formId);

  const latest = mine.data ?? null;
  const inProgress = latest?.status === "draft";
  const formStats = stats.data?.find((f) => f._id === formId);
  const policy = latest?.policy;
  const maxAttempts = policy?.maxAttempts ?? formStats?.maxAttempts;

  // A draft is resumed straight away: `start` returns it with the server clock.
  const { mutate, isIdle } = start;
  useEffect(() => {
    if (inProgress && isIdle && form.data) mutate();
  }, [inProgress, isIdle, form.data, mutate]);

  if (form.isLoading || mine.isLoading)
    return <p className={shell}>Loading assessment…</p>;

  if (form.isError) {
    const status = getErrorStatus(form.error);
    return (
      <Notice
        title={
          status === 403
            ? "This assessment is locked"
            : "Assessment unavailable"
        }
        message={
          status === 403
            ? "Complete the previous assessment and wait for an admin to approve it to unlock this one."
            : getErrorMessage(form.error, "We couldn't load this assessment.")
        }
      />
    );
  }
  if (mine.isError)
    return (
      <Notice
        title="Couldn't load your progress"
        message={getErrorMessage(mine.error)}
      />
    );
  if (!form.data) return null;

  const running = start.data?.status === "draft" ? start.data : null;
  if (running)
    return (
      <AssessmentRunner
        key={running._id}
        form={form.data}
        attempt={running}
        maxAttempts={maxAttempts}
        onSubmitted={() => start.reset()}
      />
    );

  if (inProgress && !start.isError)
    return <p className={shell}>Resuming your attempt…</p>;

  const used = policy?.attemptsUsed ?? formStats?.attemptsUsed ?? 0;
  return (
    <Intro
      form={form.data}
      latest={latest && latest.status !== "draft" ? latest : null}
      nextAttempt={used + 1}
      maxAttempts={maxAttempts}
      policy={latest && latest.status !== "draft" ? policy : undefined}
      starting={start.isPending}
      error={start.isError ? startError(start.error) : null}
      onStart={() => start.mutate()}
    />
  );
}
