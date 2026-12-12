"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBookkeeperProfile } from "@/features/account/api";
import { submitApplication } from "@/features/onboarding/api";
import { sendData, toFormData } from "@/lib/http";
import { queryKeys } from "@/lib/query-keys";
import type { BookkeeperProfile, CurrentUser } from "@/types/domain";
import type { ApplicationFormValues } from "./schema";
import { profileToApplication } from "./utils";

/** Document uploads can outlast the client-wide 10 s timeout. */
const UPLOAD_TIMEOUT_MS = 60_000;

/** The bookkeeper's single application, derived from their profile. */
export function useApplication() {
  const profile = useBookkeeperProfile();
  return {
    profile: profile.data ?? null,
    application: profileToApplication(profile.data),
    isPending: profile.isPending,
    isError: profile.isError,
    refetch: profile.refetch,
  };
}

export type QuickApplyInput = {
  values: ApplicationFormValues;
  profile: BookkeeperProfile | null;
  user: CurrentUser;
};

/** Certifications for the PATCH body, with `uploadIndex` routing each new PDF. */
export function buildCertifications(
  rows: ApplicationFormValues["certifications"],
) {
  const files: File[] = [];
  const items = rows
    .filter((row) => row.title.trim())
    .map((row) => {
      const item: Record<string, unknown> = {
        title: row.title.trim(),
        year: Number(row.year),
      };
      if (row.document) {
        item.uploadIndex = files.length;
        files.push(row.document);
      } else if (row.fileUrl) item.fileUrl = row.fileUrl;
      return item;
    });
  return { items, files };
}

/**
 * The single-page application (Figma "Apply as a Bookkeeper"): make sure a
 * profile exists, save the answers and documents, then submit for review.
 */
export async function quickApply({ values, profile, user }: QuickApplyInput) {
  if (!profile)
    await sendData("post", "/bookkeeper", {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
    });
  const { items, files } = buildCertifications(values.certifications);
  await sendData(
    "patch",
    "/bookkeeper/profile/me",
    toFormData(
      {
        yearsOfExperience: Number(values.experience),
        skills: values.skills,
        specializations: values.specializations,
        educationalQualification: values.qualification,
        ...(items.length ? { certifications: items } : {}),
      },
      {
        uploadResume: values.resume,
        uploadCoverLetter: values.coverLetter,
        certificateDocuments: files,
      },
    ),
    { timeout: UPLOAD_TIMEOUT_MS },
  );
  return submitApplication();
}

export function useQuickApply() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: quickApply,
    // Refresh even on failure: the first requests may have saved data.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.bookkeeperProfile }),
  });
}
