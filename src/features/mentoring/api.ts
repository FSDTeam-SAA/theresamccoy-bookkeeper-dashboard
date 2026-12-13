"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { getData, sendData } from "@/lib/http";
import type { MentoringSession } from "./types";

export const mentoringKeys = {
  all: ["mentoring"] as const,
  slots: ["mentoring", "slots"] as const,
  mine: ["mentoring", "mine"] as const,
};

const useAuthed = () => useSession().status === "authenticated";

export function useSlots() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: mentoringKeys.slots,
    queryFn: () => getData<MentoringSession[]>("/mentoring/slots"),
    enabled,
  });
}

export function useMySessions() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: mentoringKeys.mine,
    queryFn: () => getData<MentoringSession[]>("/mentoring/me"),
    enabled,
  });
}

/** Both lists change on book/cancel, and a failed booking means the slot list is stale. */
function useRefreshMentoring() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: mentoringKeys.all });
}

export function useBookSlot() {
  const refresh = useRefreshMentoring();
  return useMutation({
    mutationFn: (id: string) =>
      sendData<MentoringSession>("post", `/mentoring/slots/${id}/book`),
    onSettled: refresh,
  });
}

export function useCancelSession() {
  const refresh = useRefreshMentoring();
  return useMutation({
    mutationFn: (id: string) =>
      sendData<MentoringSession>("post", `/mentoring/${id}/cancel`),
    onSettled: refresh,
  });
}
