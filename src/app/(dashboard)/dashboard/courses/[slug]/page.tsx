import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { CourseDetailFrame } from "@/features/courses/components/course-detail-frame";
import { ModulesList } from "@/features/courses/components/modules-list";
import { COURSES_HREF } from "@/features/courses/constants";

export const metadata: Metadata = { title: "Course | Bookkeeper Dashboard" };

/** `slug` is the course id. */
export default async function CourseModulesPage({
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
      <CourseDetailFrame courseId={slug} activeTab="modules">
        {(course) => <ModulesList course={course} />}
      </CourseDetailFrame>
    </>
  );
}
