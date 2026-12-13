import type { Certificate } from "./types";

/** Renewal opens this many days before expiry (and stays open after). */
export const EXPIRING_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

export type CertificateStatus = "never" | "valid" | "expiring" | "expired";

export function certificateStatus(
  certificate: Pick<Certificate, "expiresAt">,
  now = Date.now(),
): CertificateStatus {
  if (!certificate.expiresAt) return "never";
  const expires = new Date(certificate.expiresAt).getTime();
  if (Number.isNaN(expires)) return "never";
  if (expires <= now) return "expired";
  return expires - now <= EXPIRING_DAYS * DAY_MS ? "expiring" : "valid";
}

export const isRenewable = (status: CertificateStatus) =>
  status === "expiring" || status === "expired";
