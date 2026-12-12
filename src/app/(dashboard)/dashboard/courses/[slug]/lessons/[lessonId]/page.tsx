import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { LessonPlayer } from "@/features/courses/components/lesson-player";
import { COURSES_SUBTITLE } from "@/features/courses/constants";

export const metadata: Metadata = { title: "Lesson | Bookkeeper Dashboard" };

export default async function LessonPage({
  params,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
}) {
  const { slug, lessonId } = await params;
  return (
    <>
      <DashboardHeader title="Courses" subtitle={COURSES_SUBTITLE} />
      <LessonPlayer courseId={slug} lessonId={lessonId} />
    </>
  );
}
