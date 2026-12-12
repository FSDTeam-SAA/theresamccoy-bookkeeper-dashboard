import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { DocumentsVault } from "@/features/documents/components/documents-vault";

export const metadata: Metadata = {
  title: "Documents | Bookkeeper Dashboard",
};

export default function DocumentsPage() {
  return (
    <>
      <DashboardHeader
        title="Documents"
        subtitle="Securely store your resume, certificates, contracts and project files."
      />
      <DocumentsVault />
    </>
  );
}
