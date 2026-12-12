import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { AssignmentSubmit } from "@/features/courses/components/assignment-submit";
import { courseAssignmentsHref } from "@/features/courses/constants";

export const metadata: Metadata = {
  title: "Assignment | Bookkeeper Dashboard",
};

/** `assignmentId` is the id of the lesson that owns the assignment. */
export default async function AssignmentSubmitPage({
  params,
}: {
  params: Promise<{ slug: string; assignmentId: string }>;
}) {
  const { slug, assignmentId } = await params;
  return (
    <>
      <DashboardHeader
        back={{ href: courseAssignmentsHref(slug), label: "Back to Course" }}
      />
      <AssignmentSubmit courseId={slug} assignmentId={assignmentId} />
    </>
  );
}
