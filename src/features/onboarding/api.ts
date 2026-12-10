"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendData, toFormData } from "@/lib/http";
import { queryKeys } from "@/lib/query-keys";
import { recaptchaHeaders } from "@/lib/recaptcha";
import type { BookkeeperProfile } from "@/types/domain";
import type { ApplyStepKey } from "./constants";
import {
  availabilityToDto,
  experienceToDto,
  experienceToProfileExtras,
  personalToDto,
  skillsToDto,
  skillsToProfileExtras,
} from "./mappers";
import type { ApplyDraft } from "./schema";

/** Resume uploads can outlast the client-wide 10 s timeout. */
const UPLOAD_TIMEOUT_MS = 60_000;

export type SaveStepInput = {
  key: ApplyStepKey;
  draft: ApplyDraft;
  profileId: string | null;
  resumeFile: File | null;
};

/**
 * Saves one wizard step and returns the profile id. Every endpoint used here
 * is an idempotent `$set`, so retrying or re-saving a step is safe.
 */
export async function saveWizardStep({
  key,
  draft,
  profileId,
  resumeFile,
}: SaveStepInput): Promise<string> {
  if (key === "personal") {
    const dto = personalToDto(draft.personal);
    if (profileId) {
      // `POST /bookkeeper` is create-only (409 if a profile exists), and
      // `PATCH /bookkeeper/profile/me` has no zipCode/linkedIn fields.
      await sendData<BookkeeperProfile>(
        "patch",
        `/bookkeeper/${profileId}`,
        toFormData(dto),
      );
      return profileId;
    }
    return (await sendData<BookkeeperProfile>("post", "/bookkeeper", dto))._id;
  }

  if (!profileId) throw new Error("Save your personal information first.");

  if (key === "experience") {
    await sendData("post", `/bookkeeper/${profileId}/experience`, experienceToDto(draft.experience));
    await sendData("patch", "/bookkeeper/profile/me", toFormData(experienceToProfileExtras(draft.experience)));
  } else if (key === "skills") {
    await sendData("post", `/bookkeeper/${profileId}/skills`, skillsToDto(draft.skills));
    await sendData("patch", "/bookkeeper/profile/me", toFormData(skillsToProfileExtras(draft.skills)));
  } else if (key === "assessment") {
    // Only a newly chosen file is uploaded; a resume already on the server stays.
    if (resumeFile)
      await sendData(
        "post",
        `/bookkeeper/${profileId}/assessment`,
        toFormData({}, { uploadResume: resumeFile }),
        { timeout: UPLOAD_TIMEOUT_MS },
      );
  } else {
    await sendData("post", `/bookkeeper/${profileId}/availability`, availabilityToDto(draft.availability));
  }
  return profileId;
}

/** `POST /bookkeeper/profile/me/application/submit` (reCAPTCHA-protected). */
export async function submitApplication() {
  return sendData<BookkeeperProfile>("post", "/bookkeeper/profile/me/application/submit", undefined, {
    headers: await recaptchaHeaders("bookkeeper_application"),
  });
}

export function useSaveWizardStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveWizardStep,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.bookkeeperProfile }),
  });
}

export function useSubmitApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: submitApplication,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.bookkeeperProfile }),
  });
}
