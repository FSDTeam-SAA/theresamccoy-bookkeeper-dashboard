"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/http";
import { useCertificate } from "../api";
import { CERTIFICATES_HREF } from "../constants";
import { CertificateViewer } from "./certificate-viewer";

export function CertificateDetail({ id }: { id: string }) {
  const query = useCertificate(id);
  if (query.isLoading)
    return <p className="px-4 py-5 sm:px-10">Loading certificate…</p>;
  if (query.isError || !query.data)
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-5 sm:px-10">
        <p role="alert" className="text-[16px] text-[#6a6a6a]">
          {getErrorMessage(query.error, "We couldn't find that certificate.")}
        </p>
        <Button asChild variant="brand">
          <Link href={CERTIFICATES_HREF}>Back to Certificates</Link>
        </Button>
      </div>
    );
  return <CertificateViewer certificate={query.data} />;
}
