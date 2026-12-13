"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { courseHref } from "@/features/courses/constants";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useRenewCertificate } from "../api";
import type { Certificate } from "../types";
import {
  certificateStatus,
  isRenewable,
  type CertificateStatus,
} from "../utils";

const tones: Record<CertificateStatus, string> = {
  never: "bg-[rgba(0,149,255,0.16)] text-[#004d83]",
  valid: "bg-[rgba(0,255,47,0.11)] text-[#00832c]",
  expiring: "bg-[rgba(212,170,0,0.16)] text-[#7a4a00]",
  expired: "bg-[rgba(220,38,38,0.12)] text-[#b91c1c]",
};

export function statusLabel(certificate: Certificate) {
  const status = certificateStatus(certificate);
  switch (status) {
    case "never":
      return "Never expires";
    case "valid":
      return `Valid until ${formatDate(certificate.expiresAt)}`;
    case "expiring":
      return `Expiring ${formatDate(certificate.expiresAt)}`;
    default:
      return `Expired ${formatDate(certificate.expiresAt)}`;
  }
}

export function CertificateStatusBadge({
  certificate,
  className,
}: {
  certificate: Certificate;
  className?: string;
}) {
  const status = certificateStatus(certificate);
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-3 py-1 text-[12px] leading-[1.2] font-semibold whitespace-nowrap",
        tones[status],
        className,
      )}
    >
      {statusLabel(certificate)}
    </span>
  );
}

/** "Renew" for an expiring/expired certificate; confirms because progress restarts. */
export function RenewCertificateButton({
  certificate,
  className,
}: {
  certificate: Certificate;
  className?: string;
}) {
  const router = useRouter();
  const renew = useRenewCertificate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!isRenewable(certificateStatus(certificate))) return null;
  const course = certificate.courseId?.name ?? certificate.title;

  const confirm = async () => {
    setError(null);
    try {
      const { courseId } = await renew.mutateAsync(certificate._id);
      setOpen(false);
      router.push(courseHref(courseId));
    } catch (e) {
      setError(getErrorMessage(e, "Could not renew this certificate."));
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="brand-outline"
        className={className}
        aria-label={`Renew certificate for ${course}`}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Renew
      </Button>
      <Dialog open={open} onOpenChange={(o) => !renew.isPending && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renew {course}?</DialogTitle>
            <DialogDescription>
              Renewing restarts your progress and quiz attempts for this course.
              Complete it again and this same certificate is renewed.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-[14px] text-red-600">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="brand-outline"
              onClick={() => setOpen(false)}
              disabled={renew.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="brand"
              onClick={() => void confirm()}
              disabled={renew.isPending}
            >
              {renew.isPending ? "Renewing…" : "Restart course and renew"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
