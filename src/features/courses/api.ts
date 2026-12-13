"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { api } from "@/lib/api";
import { getData, getPage, sendData, toFormData } from "@/lib/http";
import type {
  AssignmentSubmission,
  CheckoutIntent,
  CourseSummary,
  Enrollment,
  LearningOverview,
  LessonNote,
  MyCourse,
  QuizAttempt,
  QuizSubmitResult,
} from "./types";

const UPLOAD_TIMEOUT_MS = 60_000;

export const courseKeys = {
  all: ["courses"] as const,
  mine: ["courses", "mine"] as const,
  overview: ["courses", "overview"] as const,
  catalog: ["courses", "catalog"] as const,
  attempts: (id: string) => ["courses", "attempts", id] as const,
  submissions: (id: string) => ["courses", "submissions", id] as const,
  note: (id: string, lessonId: string) =>
    ["courses", "note", id, lessonId] as const,
};

const useAuthed = () => useSession().status === "authenticated";

export function useMyCourses() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: courseKeys.mine,
    queryFn: () => getData<MyCourse[]>("/course/my/all"),
    enabled,
  });
}

export function useLearningOverview() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: courseKeys.overview,
    queryFn: () => getData<LearningOverview>("/course/my/overview"),
    enabled,
  });
}

export function useCatalog() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: courseKeys.catalog,
    queryFn: async () =>
      (await getPage<CourseSummary>("/course", { limit: 50 })).data,
    enabled,
  });
}

const refreshProgress = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: courseKeys.mine }),
    queryClient.invalidateQueries({ queryKey: courseKeys.overview }),
  ]);

export function useEnroll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) =>
      sendData("post", `/course/${courseId}/enroll`),
    onSuccess: () =>
      Promise.all([
        refreshProgress(queryClient),
        queryClient.invalidateQueries({ queryKey: courseKeys.catalog }),
      ]),
  });
}

/** Creates the Stripe PaymentIntent for a paid course. */
export function useCourseCheckout() {
  return useMutation({
    mutationFn: (courseId: string) =>
      sendData<CheckoutIntent>("post", `/course/${courseId}/checkout`),
  });
}

/** Whether the webhook has created my enrolment for `courseId` yet. */
export async function isEnrolled(courseId: string) {
  const enrollments = await getData<Enrollment[]>("/course/enrollments/me");
  return (enrollments ?? []).some(
    (e) =>
      (typeof e.courseId === "object" ? e.courseId?._id : e.courseId) ===
      courseId,
  );
}

/** Refreshes everything that depends on my enrolments. */
export function useRefreshCourses() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      refreshProgress(queryClient),
      queryClient.invalidateQueries({ queryKey: courseKeys.catalog }),
    ]);
}

export function useCompleteLesson(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lessonId: string) =>
      sendData("post", `/course/${courseId}/lesson/${lessonId}/complete`),
    onSuccess: () => refreshProgress(queryClient),
  });
}

export function useQuizAttempts(courseId: string) {
  const enabled = useAuthed();
  return useQuery({
    queryKey: courseKeys.attempts(courseId),
    queryFn: () =>
      getData<QuizAttempt[]>(`/course/${courseId}/quiz-attempts/me`),
    enabled,
  });
}

export function useSubmitQuiz(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answers: { quizId: string; answer: string }[]) =>
      sendData<QuizSubmitResult>(
        "post",
        `/course/${courseId}/lesson/${lessonId}/quiz/submit`,
        { answers },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: courseKeys.attempts(courseId),
      }),
  });
}

export function useLessonNote(courseId: string, lessonId: string) {
  const enabled = useAuthed();
  return useQuery({
    queryKey: courseKeys.note(courseId, lessonId),
    queryFn: () =>
      getData<LessonNote>(`/course/${courseId}/lesson/${lessonId}/note`),
    enabled,
  });
}

export function useSaveNote(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (note: string) => {
      const { data } = await api.put(
        `/course/${courseId}/lesson/${lessonId}/note`,
        { note },
      );
      return data;
    },
    onSuccess: (_data, note) =>
      queryClient.setQueryData<LessonNote>(
        courseKeys.note(courseId, lessonId),
        {
          lessonId,
          note,
          updatedAt: new Date().toISOString(),
        },
      ),
  });
}

export function useSubmissions(courseId: string) {
  const enabled = useAuthed();
  return useQuery({
    queryKey: courseKeys.submissions(courseId),
    queryFn: () =>
      getData<AssignmentSubmission[]>(`/course/${courseId}/submissions/me`),
    enabled,
  });
}

export function useSubmitAssignment(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) =>
      sendData<AssignmentSubmission>(
        "post",
        `/course/${courseId}/lesson/${lessonId}/assignment`,
        toFormData({}, { file }),
        { timeout: UPLOAD_TIMEOUT_MS },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: courseKeys.submissions(courseId),
      }),
  });
}
