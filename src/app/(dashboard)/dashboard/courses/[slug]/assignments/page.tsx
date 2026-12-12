import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { AssignmentsTab } from "@/features/courses/components/assignments-tab";
import { CourseDetailFrame } from "@/features/courses/components/course-detail-frame";
import { COURSES_HREF } from "@/features/courses/constants";

export const metadata: Metadata = {
  title: "Assignments | Bookkeeper Dashboard",
};

export default async function CourseAssignmentsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <>
      <DashboardHeader
        back={{ href: COURSES_HREF, label: "Back to Courses" }}
      />
      <CourseDetailFrame courseId={slug} activeTab="assignments">
        {(course) => <AssignmentsTab course={course} />}
      </CourseDetailFrame>
    </>
  );
}
