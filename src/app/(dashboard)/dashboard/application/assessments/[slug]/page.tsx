import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { AssessmentPage } from "@/features/assessments/components/assessment-page";
import { APPLICATION_SUBTITLE } from "@/features/assessments/constants";

export const metadata: Metadata = {
  title: "Assessment | Bookkeeper Dashboard",
};

/** `slug` is the assessment form's id. */
export default async function AssessmentRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <>
      <DashboardHeader title="Assessments" subtitle={APPLICATION_SUBTITLE} />
      <AssessmentPage formId={slug} />
    </>
  );
}
