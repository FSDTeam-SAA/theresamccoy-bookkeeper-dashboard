"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { getData, getPage, sendData } from "@/lib/http";
import type { ApiEngagement, ApiMeeting, ApiRequest } from "./types";

export const requestKeys = {
  all: ["requests"] as const,
  requests: ["requests", "list"] as const,
  meetings: ["requests", "meetings"] as const,
  engagements: ["requests", "engagements"] as const,
  engagement: (id: string) => ["requests", "engagement", id] as const,
};

const useAuthed = () => useSession().status === "authenticated";

export function useRequests() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: requestKeys.requests,
    queryFn: async () =>
      (await getPage<ApiRequest>("/request/my-requests", { limit: 50 })).data,
    enabled,
  });
}

export function useRespondToRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string;
      decision: "accept" | "reject";
    }) => sendData("patch", `/request/${decision}/${id}`),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: requestKeys.all }),
  });
}

export function useMeetings() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: requestKeys.meetings,
    queryFn: async () =>
      (
        await getPage<ApiMeeting>("/meeting-schedule/my-schedules", {
          limit: 50,
        })
      ).data,
    enabled,
  });
}

export function useMeetingStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "completed" | "cancelled";
    }) => sendData("patch", `/meeting-schedule/${id}/status`, { status }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: requestKeys.meetings }),
  });
}

export function useEngagements() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: requestKeys.engagements,
    queryFn: () => getData<ApiEngagement[]>("/engagement"),
    enabled,
  });
}

export function useEngagement(id: string) {
  const enabled = useAuthed();
  return useQuery({
    queryKey: requestKeys.engagement(id),
    queryFn: () => getData<ApiEngagement>(`/engagement/${id}`),
    enabled,
  });
}

const refreshEngagements = (queryClient: ReturnType<typeof useQueryClient>) =>
  queryClient.invalidateQueries({ queryKey: requestKeys.all });

export function useSignContract(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (signature: string) =>
      sendData("post", `/engagement/${id}/sign`, { signature, accepted: true }),
    onSuccess: () => refreshEngagements(queryClient),
  });
}

export function useDeclineContract(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason?: string) =>
      sendData("post", `/engagement/${id}/decline`, reason ? { reason } : {}),
    onSuccess: () => refreshEngagements(queryClient),
  });
}
