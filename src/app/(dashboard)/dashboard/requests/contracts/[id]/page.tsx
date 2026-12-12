import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { ContractDetail } from "@/features/interviews/components/contract-detail";
import { CONTRACT_DETAIL_SUBTITLE } from "@/features/interviews/constants";

export const metadata: Metadata = { title: "Contract | Bookkeeper Dashboard" };

/** `id` is the engagement id. */
export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <DashboardHeader title="Contract" subtitle={CONTRACT_DETAIL_SUBTITLE} />
      <ContractDetail id={id} />
    </>
  );
}
