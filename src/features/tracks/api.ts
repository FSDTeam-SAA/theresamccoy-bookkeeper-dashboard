"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { getData } from "@/lib/http";
import type { Track, TrackDetail } from "./types";

export const trackKeys = {
  all: ["tracks"] as const,
  list: ["tracks", "list"] as const,
  one: (id: string) => ["tracks", "one", id] as const,
};

const useAuthed = () => useSession().status === "authenticated";

export function useTracks() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: trackKeys.list,
    queryFn: () => getData<Track[]>("/track/me"),
    enabled,
  });
}

export function useTrack(id: string) {
  const enabled = useAuthed();
  return useQuery({
    queryKey: trackKeys.one(id),
    queryFn: () => getData<TrackDetail>(`/track/me/${id}`),
    enabled,
  });
}
