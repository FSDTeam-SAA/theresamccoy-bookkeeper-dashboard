import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { CertificateDetail } from "@/features/certificates/components/certificate-detail";
import {
  CERTIFICATES_SUBTITLE,
  CERTIFICATES_TITLE,
} from "@/features/certificates/constants";

export const metadata: Metadata = {
  title: "Certificate | Bookkeeper Dashboard",
};

export default async function CertificateRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <DashboardHeader
        title={CERTIFICATES_TITLE}
        subtitle={CERTIFICATES_SUBTITLE}
      />
      <CertificateDetail id={id} />
    </>
  );
}
