"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/http";
import { useMyCourses } from "../api";
import { COURSES_HREF } from "../constants";
import type { MyCourse } from "../types";

/** Resolves the enrolled course for a route and handles loading / error / not-enrolled. */
export function CourseGate({
  courseId,
  children,
}: {
  courseId: string;
  children: (course: MyCourse) => React.ReactNode;
}) {
  const query = useMyCourses();
  if (query.isLoading)
    return <p className="px-4 py-5 sm:px-6">Loading course…</p>;
  if (query.isError)
    return (
      <p role="alert" className="px-4 py-5 text-red-600 sm:px-6">
        {getErrorMessage(query.error, "We couldn't load this course.")}
      </p>
    );
  const course = query.data?.find((c) => c._id === courseId);
  if (!course)
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-5 sm:px-6">
        <p className="text-[16px] text-[#6a6a6a]">
          You aren’t enrolled in this course, or it is no longer available.
        </p>
        <Button asChild variant="brand">
          <Link href={COURSES_HREF}>Back to Courses</Link>
        </Button>
      </div>
    );
  return <>{children(course)}</>;
}
