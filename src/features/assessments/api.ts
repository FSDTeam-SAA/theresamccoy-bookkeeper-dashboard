"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { getData, sendData } from "@/lib/http";
import type {
  AnswerPayload,
  AssessmentForm,
  FormSummary,
  Submission,
} from "./types";

/** Scoring calls the AI service synchronously (up to ~45 s on the server). */
const SUBMIT_TIMEOUT_MS = 90_000;

export const assessmentKeys = {
  all: ["assessments"] as const,
  forms: ["assessments", "forms"] as const,
  form: (id: string) => ["assessments", "form", id] as const,
  mine: (id: string) => ["assessments", "mine", id] as const,
};

export function useAssessmentForms() {
  const { status } = useSession();
  return useQuery({
    queryKey: assessmentKeys.forms,
    queryFn: () => getData<FormSummary[]>("/applications/forms/published"),
    enabled: status === "authenticated",
  });
}

export function useAssessmentForm(formId: string) {
  return useQuery({
    queryKey: assessmentKeys.form(formId),
    queryFn: () => getData<AssessmentForm>(`/applications/form/${formId}`),
  });
}

/** `null` until the first autosave creates a draft. */
export function useMySubmission(formId: string) {
  return useQuery({
    queryKey: assessmentKeys.mine(formId),
    queryFn: async () =>
      (await getData<Submission | null>(`/applications/my/${formId}`)) ?? null,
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
    mutationFn: (input: SaveInput) =>
      sendData<Submission>("post", "/applications/save", {
        candidateName: input.candidateName,
        positionName: input.positionName,
        date: new Date().toISOString(),
        time: input.durationMinutes,
        formId: input.formId,
        answers: input.answers,
      }),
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
      queryClient.setQueryData(assessmentKeys.mine(formId), submission);
      void queryClient.invalidateQueries({ queryKey: assessmentKeys.forms });
    },
  });
}
