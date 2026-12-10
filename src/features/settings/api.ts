"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendData, toFormData } from "@/lib/http";
import { queryKeys } from "@/lib/query-keys";
import type { BookkeeperProfile, CurrentUser } from "@/types/domain";
import type { PersonalInfoValues } from "./schema";

/** Photo uploads can outlast the client-wide 10 s timeout. */
const UPLOAD_TIMEOUT_MS = 60_000;

/**
 * Saves name and phone. A bookkeeper with a profile must save through
 * `PATCH /bookkeeper/profile/me`: it updates the public marketplace profile
 * *and* syncs the account, whereas `PUT /user/profile` only touches the
 * account and would leave the marketplace showing the old name.
 */
export function useSavePersonalInfo(
  profile: BookkeeperProfile | null | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: PersonalInfoValues): Promise<void> => {
      const body = toFormData({
        firstName: values.firstName,
        lastName: values.lastName,
        phoneNumber: values.phoneNumber || undefined,
      });
      if (profile)
        await sendData<BookkeeperProfile>(
          "patch",
          "/bookkeeper/profile/me",
          body,
          {
            timeout: UPLOAD_TIMEOUT_MS,
          },
        );
      else
        await sendData<CurrentUser>("put", "/user/profile", body, {
          timeout: UPLOAD_TIMEOUT_MS,
        });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.currentUser }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.bookkeeperProfile,
        }),
      ]),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: { oldPassword: string; newPassword: string }) =>
      sendData<unknown>("post", "/auth/change-password", input),
  });
}
