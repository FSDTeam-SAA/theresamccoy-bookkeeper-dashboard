"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBookkeeperProfile, useCurrentUser } from "@/features/account/api";
import { AI_REQUEST_TIMEOUT_MS, sendData, toFormData } from "@/lib/http";
import { queryKeys } from "@/lib/query-keys";
import type { BookkeeperProfile } from "@/types/domain";
import { apiToProfile } from "./mappers";
import type { CvScope, GeneratedCv } from "./cv-types";
import type { Profile } from "./types";

/** Document and photo uploads can outlast the client-wide 10 s timeout. */
const UPLOAD_TIMEOUT_MS = 60_000;

/** The signed-in bookkeeper's profile in the shape the screens use. */
export function useProfile(): {
  profile: Profile | undefined;
  /** `true` once loaded but no profile exists yet (application not started). */
  missing: boolean;
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
} {
  const api = useBookkeeperProfile();
  const user = useCurrentUser();
  const loaded = !api.isPending && !user.isPending;
  return {
    profile: api.data ? apiToProfile(api.data, user.data) : undefined,
    missing: loaded && !api.isError && api.data === null,
    isPending: api.isPending || user.isPending,
    isError: api.isError || user.isError,
    refetch: () => {
      void api.refetch();
      void user.refetch();
    },
  };
}

export type ProfileFiles = {
  profilePicture?: File;
  uploadResume?: File;
  uploadCoverLetter?: File;
  portfolioFiles?: File[];
  certificateDocuments?: File[];
};

/** `PATCH /bookkeeper/profile/me`: one endpoint saves every profile section. */
export function useSaveProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      fields,
      files = {},
    }: {
      fields: Record<string, unknown>;
      files?: ProfileFiles;
    }) =>
      sendData<BookkeeperProfile>(
        "patch",
        "/bookkeeper/profile/me",
        toFormData(fields, files),
        { timeout: UPLOAD_TIMEOUT_MS },
      ),
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.bookkeeperProfile, profile);
      // The account shares name, phone and photo with the profile.
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
    },
  });
}

/* -------------------------------- AI CV -------------------------------- */

type CvResult = {
  bookkeeperId: string;
  cvGeneratedAt: string;
  generatedCv: GeneratedCv;
};

/** Merges a fresh CV into the cached profile so the page updates immediately. */
function useStoreCv() {
  const queryClient = useQueryClient();
  return (result: CvResult) =>
    queryClient.setQueryData<BookkeeperProfile | null>(
      queryKeys.bookkeeperProfile,
      (old) =>
        old
          ? {
              ...old,
              generatedCv: result.generatedCv as Record<string, unknown>,
              cvGeneratedAt: result.cvGeneratedAt,
            }
          : old,
    );
}

/** AI calls take up to ~45 s server-side, hence the 60 s client timeout. */
export function useGenerateCv() {
  const store = useStoreCv();
  return useMutation({
    mutationFn: () =>
      sendData<CvResult>(
        "post",
        "/bookkeeper/profile/me/cv/generate",
        {},
        {
          timeout: AI_REQUEST_TIMEOUT_MS,
        },
      ),
    onSuccess: store,
  });
}

export function useRefineCv() {
  const store = useStoreCv();
  return useMutation({
    mutationFn: (input: {
      scope: CvScope;
      index?: number;
      instruction: string;
    }) =>
      sendData<CvResult>("post", "/bookkeeper/profile/me/cv/refine", input, {
        timeout: AI_REQUEST_TIMEOUT_MS,
      }),
    onSuccess: store,
  });
}
