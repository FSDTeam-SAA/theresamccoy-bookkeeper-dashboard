import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { ProjectDetail } from "@/features/engagement/components/project-detail";
import {
  ENGAGEMENT_SUBTITLE,
  ENGAGEMENT_TITLE,
} from "@/features/engagement/constants";

export const metadata: Metadata = { title: "Project | Bookkeeper Dashboard" };

/** `id` is the engagement id. */
export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <DashboardHeader
        title={ENGAGEMENT_TITLE}
        subtitle={ENGAGEMENT_SUBTITLE}
      />
      <ProjectDetail id={id} />
    </>
  );
}
