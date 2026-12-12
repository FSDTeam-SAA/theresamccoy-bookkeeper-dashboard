"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MaskIcon } from "@/components/layout/mask-icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/http";
import { downloadCertificatePdf } from "../api";
import { CERTIFICATE_ICONS } from "../constants";
import type { Certificate } from "../types";

/** "Download PDF": the API renders the certificate on demand. */
export function DownloadPdfButton({
  variant,
  certificate,
  className,
}: {
  variant: "brand" | "brand-outline";
  certificate: Certificate;
  className?: string;
}) {
  const outline = variant === "brand-outline";
  const [busy, setBusy] = useState(false);
  const course = certificate.courseId?.name ?? certificate.title;
  const download = async () => {
    setBusy(true);
    try {
      await downloadCertificatePdf(certificate);
    } catch (e) {
      toast.error(getErrorMessage(e, "Could not download the certificate."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      type="button"
      variant={variant}
      aria-label={`Download PDF certificate for ${course}`}
      disabled={busy}
      onClick={() => void download()}
      className={cn(
        "h-11 gap-[10px] rounded-[8px] px-8 text-[16px] leading-[1.2] font-normal",
        outline ? "bg-white" : "text-white",
        className,
      )}
    >
      {outline ? (busy ? "Preparing…" : "Download PDF") : null}
      <MaskIcon
        src={CERTIFICATE_ICONS.arrowBrand}
        size={22}
        className="rotate-180"
      />
      {outline ? null : busy ? "Preparing…" : "Download PDF"}
    </Button>
  );
}
