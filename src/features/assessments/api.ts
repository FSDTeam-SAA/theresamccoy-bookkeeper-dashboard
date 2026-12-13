"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { getData, sendData } from "@/lib/http";
import type {
  AnswerPayload,
  AssessmentForm,
  FormStats,
  FormSummary,
  IntegrityEvent,
  Submission,
} from "./types";

/** Scoring calls the AI service synchronously (up to ~45 s on the server). */
const SUBMIT_TIMEOUT_MS = 90_000;
/** The API accepts at most this many integrity events per call. */
export const INTEGRITY_BATCH = 50;

export const assessmentKeys = {
  all: ["assessments"] as const,
  forms: ["assessments", "forms"] as const,
  stats: ["assessments", "stats"] as const,
  form: (id: string) => ["assessments", "form", id] as const,
  mine: (id: string) => ["assessments", "mine", id] as const,
};

/** Records how far the server clock is ahead of ours, as the response lands. */
export function withClockOffset<T extends { serverNow?: string }>(
  data: T,
  receivedAt = Date.now(),
): T & { clockOffsetMs: number } {
  const server = data.serverNow ? Date.parse(data.serverNow) : NaN;
  return {
    ...data,
    clockOffsetMs: Number.isFinite(server) ? server - receivedAt : 0,
  };
}

export function useAssessmentForms() {
  const { status } = useSession();
  return useQuery({
    queryKey: assessmentKeys.forms,
    queryFn: () => getData<FormSummary[]>("/applications/forms/published"),
    enabled: status === "authenticated",
  });
}

/**
 * Timing, benchmark and attempt counts per form. `/forms/published` (which the
 * hub lists) doesn't carry these, so they come from `/applications/forms`.
 */
export function useAssessmentFormStats() {
  const { status } = useSession();
  return useQuery({
    queryKey: assessmentKeys.stats,
    queryFn: async () =>
      (await getData<FormStats[] | null>("/applications/forms")) ?? [],
    enabled: status === "authenticated",
  });
}

export function useAssessmentForm(formId: string) {
  return useQuery({
    queryKey: assessmentKeys.form(formId),
    queryFn: () => getData<AssessmentForm>(`/applications/form/${formId}`),
  });
}

/** The latest attempt (with `policy` and `benchmark`), or `null` before the first. */
export function useMySubmission(formId: string) {
  return useQuery({
    queryKey: assessmentKeys.mine(formId),
    queryFn: async () => {
      const data = await getData<Submission | null>(
        `/applications/my/${formId}`,
      );
      return data ? withClockOffset(data) : null;
    },
  });
}

/** Starts (or resumes) an attempt; 409 when no retake is allowed yet. */
export function useStartAssessment(formId: string) {
  return useMutation({
    mutationFn: async () =>
      withClockOffset(
        await sendData<Submission>("post", "/applications/start", { formId }),
      ),
  });
}

export type SaveInput = {
  formId: string;
  candidateName: string;
  positionName: string;
  durationMinutes: number;
  answers: AnswerPayload[];
};

export function useSaveDraft() {
  return useMutation({
    mutationFn: async (input: SaveInput) =>
      withClockOffset(
        await sendData<Submission>("post", "/applications/save", {
          candidateName: input.candidateName,
          positionName: input.positionName,
          date: new Date().toISOString(),
          time: input.durationMinutes,
          formId: input.formId,
          answers: input.answers,
        }),
      ),
  });
}

export function useSubmitAssessment(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (submissionId: string) =>
      sendData<Submission>(
        "patch",
        `/applications/${submissionId}/submit`,
        undefined,
        {
          timeout: SUBMIT_TIMEOUT_MS,
        },
      ),
    onSuccess: (submission) => {
      queryClient.setQueryData(
        assessmentKeys.mine(formId),
        withClockOffset(submission),
      );
      // Refetch for the candidate view with benchmark and retake policy.
      void queryClient.invalidateQueries({
        queryKey: assessmentKeys.mine(formId),
      });
      void queryClient.invalidateQueries({ queryKey: assessmentKeys.forms });
      void queryClient.invalidateQueries({ queryKey: assessmentKeys.stats });
    },
  });
}

/** Best effort: integrity signals must never get in the candidate's way. */
export async function recordIntegrity(
  submissionId: string,
  events: IntegrityEvent[],
) {
  for (let i = 0; i < events.length; i += INTEGRITY_BATCH) {
    try {
      await sendData("post", `/applications/${submissionId}/integrity`, {
        events: events.slice(i, i + INTEGRITY_BATCH),
      });
    } catch {
      // Dropped on purpose.
    }
  }
}
