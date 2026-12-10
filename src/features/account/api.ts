"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { getData, getErrorStatus } from "@/lib/http";
import { queryKeys } from "@/lib/query-keys";
import type { BookkeeperProfile, CurrentUser } from "@/types/domain";

export function fetchCurrentUser() {
  return getData<CurrentUser>("/user/profile");
}

/** The bookkeeper's own profile, or `null` before the application is started. */
export async function fetchBookkeeperProfile() {
  try {
    return await getData<BookkeeperProfile>("/bookkeeper/profile/me");
  } catch (error) {
    if (getErrorStatus(error) === 404) return null;
    throw error;
  }
}

export function useCurrentUser() {
  const { status } = useSession();
  return useQuery({
    queryKey: queryKeys.currentUser,
    queryFn: fetchCurrentUser,
    enabled: status === "authenticated",
    staleTime: 5 * 60_000,
  });
}

export function useBookkeeperProfile() {
  const { status } = useSession();
  return useQuery({
    queryKey: queryKeys.bookkeeperProfile,
    queryFn: fetchBookkeeperProfile,
    enabled: status === "authenticated",
    staleTime: 60_000,
  });
}
