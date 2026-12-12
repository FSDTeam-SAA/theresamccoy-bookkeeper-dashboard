"use client";

import { DashboardHeader } from "@/components/layout/dashboard-header";
import { DisputesPage } from "@/features/disputes/disputes-page";
import { useEngagements } from "@/features/interviews/api";
import { engagementClient } from "@/features/interviews/mappers";

export default function Page() {
  const { data } = useEngagements();
  const options = (data ?? [])
    .filter((e) => e.status === "active" || e.status === "completed")
    .map((e) => ({
      id: e._id,
      title: `${e.projectTitle || "Untitled project"} · ${engagementClient(e)}`,
    }));
  return (
    <>
      <DashboardHeader
        title="Disputes"
        subtitle="Report a problem with a project and follow its resolution."
      />
      <DisputesPage options={options} />
    </>
  );
}
