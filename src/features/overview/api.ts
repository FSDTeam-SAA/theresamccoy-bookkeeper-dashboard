"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { getData } from "@/lib/http";
import type { BookkeeperOverview } from "./types";

export function useBookkeeperOverview() {
  const { status } = useSession();
  return useQuery({
    queryKey: ["dashboard", "bookkeeper"],
    queryFn: () => getData<BookkeeperOverview>("/dashboard/bookkeeper"),
    enabled: status === "authenticated",
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}
