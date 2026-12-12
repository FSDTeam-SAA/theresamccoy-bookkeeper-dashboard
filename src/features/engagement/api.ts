"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendData } from "@/lib/http";
import { requestKeys } from "@/features/interviews/api";
import type { ApiEngagement } from "@/features/interviews/types";

/** The bookkeeper reports progress; planning fields are the business owner's. */
export function useSetMilestoneStatus(engagementId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      milestoneId,
      status,
    }: {
      milestoneId: string;
      status: "pending" | "in_progress" | "done";
    }) =>
      sendData<ApiEngagement>(
        "patch",
        `/engagement/${engagementId}/milestones/${milestoneId}`,
        { status },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: requestKeys.all }),
  });
}
