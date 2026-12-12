"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ICONS,
  courseAssignmentsHref,
  courseHref,
  courseResourcesHref,
  lessonHref,
} from "../constants";
import type { MyCourse } from "../types";
import { capitalize } from "../utils";
import { Chip, ProgressBar } from "./course-ui";
import { CourseGate } from "./course-gate";

export type CourseTab = "modules" | "assignments" | "resources";

const TABS: { id: CourseTab; label: string; href: (id: string) => string }[] = [
  { id: "modules", label: "Modules & Lessons", href: courseHref },
  { id: "assignments", label: "Assignments", href: courseAssignmentsHref },
  { id: "resources", label: "Resources", href: courseResourcesHref },
];

function Frame({
  course,
  activeTab,
  children,
}: {
  course: MyCourse;
  activeTab: CourseTab;
  children: React.ReactNode;
}) {
  const resumeId = course.nextLessonId ?? course.modules[0]?.lessons[0]?._id;
  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex gap-4">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-[16px] bg-brand-800">
              <Image src={ICONS.book} width={24} height={24} alt="" />
            </span>
            <div className="flex min-w-0 flex-col gap-6">
              <div className="flex flex-col gap-1">
                <h1 className="text-[22px] leading-[1.2] font-semibold text-brand-900 sm:text-[24px]">
                  {course.name}
                </h1>
                <p className="text-[14px] font-light text-muted-text">
                  {course.instructor
                    ? `Instructor: ${course.instructor} · `
                    : ""}
                  {capitalize(course.level)} · {course.totalLessons} lessons
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone="neutral">{capitalize(course.level)}</Chip>
                <Chip tone="info">{course.progressPercentage}% Complete</Chip>
              </div>
            </div>
          </div>
          {resumeId && (
            <Button
              asChild
              variant="brand"
              className="h-[42px] shrink-0 rounded-[8px] p-4 text-[14px] font-semibold"
            >
              <Link href={lessonHref(course._id, resumeId)}>
                {course.completedLessons > 0 ? "Resume Lesson" : "Start Course"}
                <Image
                  src={ICONS.resumePlay}
                  width={9.46}
                  height={12.17}
                  alt=""
                />
              </Link>
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-[10px] rounded-[8px] border border-[#d5e4e3] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <p className="text-brand-900">Course Progress</p>
            <p className="font-medium text-brand-800">
              {course.completedLessons} of {course.totalLessons} lessons
              complete
            </p>
          </div>
          <ProgressBar
            size="sm"
            value={course.progressPercentage}
            label="Course progress"
            valueText={`${course.completedLessons} of ${course.totalLessons} lessons complete`}
          />
        </div>
      </div>

      <nav
        aria-label="Course sections"
        className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
      >
        <ul className="flex min-w-max">
          {TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <li key={tab.id}>
                <Link
                  href={tab.href(course._id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center justify-center border-b-2 px-4 text-center text-[14px] whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-brand-400/40",
                    active
                      ? "min-w-[135px] border-brand-900 font-semibold text-brand-900"
                      : "border-[#e1e4e3] font-light text-muted-text hover:text-brand-900",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {course.modules.length ? (
        children
      ) : (
        <p
          role="status"
          className="rounded-[8px] bg-white p-6 text-[16px] text-[#6a6a6a]"
        >
          Lessons for this course haven’t been published yet. Check back soon.
        </p>
      )}
    </div>
  );
}

/** Header, progress and tabs shared by Modules, Assignments and Resources. */
export function CourseDetailFrame({
  courseId,
  activeTab,
  children,
}: {
  courseId: string;
  activeTab: CourseTab;
  children: (course: MyCourse) => React.ReactNode;
}) {
  return (
    <CourseGate courseId={courseId}>
      {(course) => (
        <Frame course={course} activeTab={activeTab}>
          {children(course)}
        </Frame>
      )}
    </CourseGate>
  );
}
