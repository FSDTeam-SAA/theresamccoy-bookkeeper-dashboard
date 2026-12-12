"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/features/account/api";
import { fullName } from "@/lib/format";
import { getErrorDetail, getErrorMessage, getErrorStatus } from "@/lib/http";
import {
  useAssessmentForm,
  useMySubmission,
  useSaveDraft,
  useSubmitAssessment,
} from "../api";
import { answersToDraft, draftToAnswers, unansweredCount } from "../answers";
import { ASSESSMENTS_HUB_HREF } from "../constants";
import type { AssessmentForm, Draft, Submission } from "../types";
import { QuestionBlock } from "./question-fields";

const AUTOSAVE_MS = 1500;

const STATUS_COPY: Record<string, string> = {
  submitted: "Submitted — under review",
  reviewed: "Reviewed",
  approved: "Approved",
  rejected: "Not approved",
};

function Notice({ title, message }: { title: string; message?: string }) {
  return (
    <div className="px-4 py-5 sm:px-10">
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

function highlights(submission: Submission): string[] {
  const list = submission.calculationResult?.skills_assessment_highlights;
  return Array.isArray(list)
    ? list.map((h) => (typeof h === "string" ? h : JSON.stringify(h)))
    : [];
}

function Result({ submission }: { submission: Submission }) {
  const list = highlights(submission);
  return (
    <section
      aria-label="Assessment result"
      className="flex flex-col gap-3 rounded-[8px] border border-[#e6e7e6] bg-brand-50 p-5"
    >
      <h2 className="text-[20px] font-semibold text-brand-800">
        {STATUS_COPY[submission.status] ?? submission.status}
      </h2>
      {submission.score > 0 && (
        <p className="text-[16px]">
          Your score: <strong>{Math.round(submission.score)}</strong> / 100
        </p>
      )}
      {list.length > 0 && (
        <ul className="list-disc pl-5 text-[15px]">
          {list.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
      <p className="text-[13px] font-light text-[#6a6a6a]">
        An admin reviews every assessment before your application moves forward.
      </p>
    </section>
  );
}

function Runner({
  form,
  existing,
}: {
  form: AssessmentForm;
  existing: Submission | null;
}) {
  const user = useCurrentUser();
  const save = useSaveDraft();
  const submit = useSubmitAssessment(form._id);
  const [draft, setDraft] = useState<Draft>(() =>
    answersToDraft(existing?.answers),
  );
  const [submissionId, setSubmissionId] = useState(existing?._id ?? null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const locked = !!existing && existing.status !== "draft";
  const done = submit.data ?? (locked ? existing : null);
  const readOnly = !!done;

  const name = user.data ? fullName(user.data) : "";
  const persist = async (current: Draft): Promise<string | null> => {
    setSaved("saving");
    try {
      const result = await save.mutateAsync({
        formId: form._id,
        candidateName: name || "Candidate",
        positionName: "Bookkeeper",
        durationMinutes: form.durationMinutes,
        answers: draftToAnswers(form, current),
      });
      setSubmissionId(result._id);
      setDirty(false);
      setSaved("saved");
      return result._id;
    } catch {
      setSaved("error");
      return null;
    }
  };

  // Debounced autosave while editing a draft.
  useEffect(() => {
    if (!dirty || readOnly) return;
    const t = setTimeout(() => void persist(draft), AUTOSAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, dirty, readOnly]);

  const missing = useMemo(() => unansweredCount(form, draft), [form, draft]);

  const doSubmit = async () => {
    setError(null);
    setConfirming(false);
    const id = await persist(draft);
    if (!id) {
      setError(
        "We couldn't save your answers. Check your connection and try again.",
      );
      return;
    }
    try {
      await submit.mutateAsync(id);
    } catch (e) {
      const status = getErrorStatus(e);
      setError(
        status === 502 || status === 503
          ? "Scoring is temporarily unavailable. Your answers are saved — please try again in a few minutes."
          : (getErrorDetail(e) ??
              getErrorMessage(e, "Could not submit the assessment.")),
      );
    }
  };

  return (
    <div className="px-4 py-5 sm:px-10">
      <form
        className="mx-auto flex max-w-[900px] flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (missing > 0) setConfirming(true);
          else void doSubmit();
        }}
      >
        <header className="flex flex-col gap-1">
          <h1 className="text-[24px] font-semibold text-brand-900">
            {form.title}
          </h1>
          {form.description && (
            <p className="text-[16px] font-light text-[#6a6a6a]">
              {form.description}
            </p>
          )}
          <p className="text-[14px] text-[#6a6a6a]">
            Suggested time: {form.durationMinutes} min ·{" "}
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
        </header>

        {done && <Result submission={done} />}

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
            {submissionId === null && !dirty && (
              <p className="text-[13px] font-light text-[#6a6a6a]">
                You can leave and come back — your progress is kept once you
                start answering.
              </p>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

export function AssessmentPage({ formId }: { formId: string }) {
  const form = useAssessmentForm(formId);
  const mine = useMySubmission(formId);

  if (form.isLoading || mine.isLoading)
    return <p className="px-4 py-5 sm:px-10">Loading assessment…</p>;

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
  return <Runner form={form.data} existing={mine.data ?? null} />;
}
