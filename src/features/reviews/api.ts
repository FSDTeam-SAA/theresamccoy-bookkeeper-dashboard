"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { api } from "@/lib/api";
import { getData, sendData, type ApiEnvelope } from "@/lib/http";
import type {
  ApiReview,
  DimensionKey,
  DueReview,
  ReviewCycle,
  ReviewSummary,
} from "./types";

export const reviewKeys = {
  all: ["reviews"] as const,
  mine: ["reviews", "mine"] as const,
  due: ["reviews", "due"] as const,
};

const useAuthed = () => useSession().status === "authenticated";

/** `GET /reviews/me` returns the list in `data` and the rating summary in `meta`. */
export function useMyReviews() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: reviewKeys.mine,
    queryFn: async () => {
      const { data } =
        await api.get<ApiEnvelope<ApiReview[], ReviewSummary>>("/reviews/me");
      return { reviews: data.data ?? [], summary: data.meta };
    },
    enabled,
  });
}

export function useDueReviews() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: reviewKeys.due,
    queryFn: () => getData<DueReview[]>("/reviews/due"),
    enabled,
  });
}

export type SubmitReviewInput = {
  engagementId: string;
  cycle: ReviewCycle;
  rating: number;
  comment: string;
  ratings?: Partial<Record<DimensionKey, number>>;
};

export function useSubmitReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitReviewInput) =>
      sendData("post", "/reviews", input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: reviewKeys.all }),
  });
}
