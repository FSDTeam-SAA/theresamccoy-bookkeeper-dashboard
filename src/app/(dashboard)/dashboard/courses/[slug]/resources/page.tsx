import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { CourseDetailFrame } from "@/features/courses/components/course-detail-frame";
import { ResourcesList } from "@/features/courses/components/resources-list";
import { COURSES_HREF } from "@/features/courses/constants";

export const metadata: Metadata = { title: "Resources | Bookkeeper Dashboard" };

export default async function CourseResourcesPage({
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
      <CourseDetailFrame courseId={slug} activeTab="resources">
        {(course) => <ResourcesList course={course} />}
      </CourseDetailFrame>
    </>
  );
}
