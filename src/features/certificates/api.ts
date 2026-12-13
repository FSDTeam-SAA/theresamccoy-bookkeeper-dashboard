"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { api } from "@/lib/api";
import { getData, getPage, sendData } from "@/lib/http";
import type { Badge, Certificate } from "./types";

export const certificateKeys = {
  all: ["certificates"] as const,
  list: ["certificates", "list"] as const,
  one: (id: string) => ["certificates", "one", id] as const,
  badges: ["certificates", "badges"] as const,
};

const useAuthed = () => useSession().status === "authenticated";

export function useCertificates() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: certificateKeys.list,
    queryFn: async () =>
      (
        await getPage<Certificate>("/certificate", {
          limit: 50,
          sortBy: "issueDate",
          sortOrder: "desc",
        })
      ).data,
    enabled,
  });
}

export function useCertificate(id: string) {
  const enabled = useAuthed();
  return useQuery({
    queryKey: certificateKeys.one(id),
    queryFn: () => getData<Certificate>(`/certificate/${id}`),
    enabled,
  });
}

export function useBadges() {
  const enabled = useAuthed();
  return useQuery({
    queryKey: certificateKeys.badges,
    queryFn: () => getData<Badge[]>("/certificate/badges/me"),
    enabled,
  });
}

/** Starts a renewal: resets the learner's progress for the course. */
export function useRenewCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      sendData<{ courseId: string }>("post", `/certificate/${id}/renew`),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: certificateKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["courses"] }),
        queryClient.invalidateQueries({ queryKey: ["tracks"] }),
      ]),
  });
}

/** The PDF is rendered by the API on demand; fetch it with the bearer token and save it. */
export async function downloadCertificatePdf(certificate: Certificate) {
  const { data } = await api.get<Blob>(`/certificate/${certificate._id}/pdf`, {
    responseType: "blob",
    timeout: 60_000,
  });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `certificate-${certificate.certificateID}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const holderName = (c: Certificate) =>
  `${c.bookkeeperId?.firstName ?? ""} ${c.bookkeeperId?.lastName ?? ""}`.trim();
