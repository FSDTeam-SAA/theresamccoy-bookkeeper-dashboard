"use client";

import { useDeferredValue, useId, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MaskIcon } from "@/components/layout/mask-icon";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import {
  useCatalog,
  useEnroll,
  useLearningOverview,
  useMyCourses,
} from "../api";
import {
  ACCENTS,
  CERTIFICATES_HREF,
  ICONS,
  SEARCH_PLACEHOLDER,
  accentFor,
  courseHref,
  lessonHref,
} from "../constants";
import type { CourseSummary, MyCourse } from "../types";
import { capitalize, formatMinutes } from "../utils";
import { CourseCheckoutDialog } from "./course-checkout-dialog";
import { Pill, ProgressBar } from "./course-ui";

const statCard =
  "flex min-h-[112px] flex-col justify-center gap-4 rounded-[8px] bg-mist-50 p-4 drop-shadow-[0px_4px_3px_rgba(0,0,0,0.1)] sm:min-h-[139px]";
const outlineButton =
  "h-[46px] rounded-[8px] border-brand-900 bg-white px-8 text-[16px] leading-[1.2] font-normal";

const meta = (c: { instructor?: string; level: string }) =>
  `${c.instructor ? `Instructor: ${c.instructor} · ` : ""}${capitalize(c.level)}`;

function CurrentCourseCard({ course }: { course: MyCourse }) {
  const href = course.nextLessonId
    ? lessonHref(course._id, course.nextLessonId)
    : courseHref(course._id);
  const facts = [
    {
      label: "CURRENT MODULE",
      value: course.currentModule
        ? `Module ${course.currentModule.number} · ${course.currentModule.name}`
        : "—",
    },
    { label: "TIME REMAINING", value: formatMinutes(course.remainingMinutes) },
  ];
  return (
    <section
      aria-labelledby="current-course-title"
      className="flex flex-col overflow-hidden rounded-[24px] drop-shadow-[4px_4px_5px_rgba(0,0,0,0.1)] md:flex-row"
    >
      <div className="flex shrink-0 flex-col items-center justify-center gap-3 bg-brand-900 px-6 py-8 text-center md:w-[201px]">
        <span className="flex size-[58px] items-center justify-center rounded-[10px] bg-white/10">
          <Image src={ICONS.capCurrent} width={29.5} height={25.5} alt="" />
        </span>
        <p className="text-[18px] leading-[1.2] font-semibold text-mist-50">
          Current Course
        </p>
        <Pill tone="onDark">In Progress</Pill>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-6 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-2">
          <Pill tone="info" className="self-end">
            {course.progressPercentage}% Complete
          </Pill>
          <h2
            id="current-course-title"
            className="text-[18px] leading-[1.2] font-semibold text-ink"
          >
            {course.name}
          </h2>
          <p className="text-[14px] font-light text-[#4d5a6d]">
            {meta(course)}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-right text-[12px] text-brand-900">
            {course.completedLessons} of {course.totalLessons} lessons
          </p>
          <ProgressBar
            value={course.progressPercentage}
            label={`${course.name} progress`}
            valueText={`${course.completedLessons} of ${course.totalLessons} lessons`}
          />
        </div>
        <dl className="grid grid-cols-1 gap-4 sm:flex sm:flex-wrap sm:gap-6">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col gap-[9px]">
              <dt className="text-[12px] font-light text-[#64748b]">
                {f.label}
              </dt>
              <dd className="text-[14px] font-medium text-ink">{f.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            asChild
            variant="brand"
            className="h-[46px] gap-[10px] rounded-[8px] px-8 text-[16px] font-normal text-white sm:w-[211px]"
          >
            <Link href={href}>
              <Image src={ICONS.play} width={16} height={16} alt="" />
              Continue Learning
            </Link>
          </Button>
          <Button
            asChild
            variant="brand-outline"
            className={cn(outlineButton, "sm:w-[211px]")}
          >
            <Link href={courseHref(course._id)}>View Course</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function AssignedCourseCard({
  course,
  index,
  wide,
}: {
  course: MyCourse;
  index: number;
  wide: boolean;
}) {
  const accent = ACCENTS[accentFor(index)];
  const completed = course.progressPercentage === 100;
  const titleId = `course-${course._id}-title`;
  return (
    <li
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col gap-6 rounded-[12px] border-t-4 bg-white p-4 shadow-[4px_4px_10px_0px_rgba(0,0,0,0.1)] sm:p-6",
        accent.border,
        wide && "lg:col-span-2",
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex size-[58px] shrink-0 items-center justify-center rounded-[10px]",
            accent.tile,
          )}
        >
          <Image src={accent.icon} width={30.4} height={26.4} alt="" />
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <h3
            id={titleId}
            className="text-[18px] leading-[1.2] font-semibold text-ink"
          >
            {course.name}
          </h3>
          <p className="text-[14px] font-light text-[#4d5a6d]">
            {meta(course)}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-[12px]">
          <p className="text-[#4d5a6d]">
            {course.completedLessons} of {course.totalLessons} lessons
          </p>
          <p
            className={
              completed ? "font-semibold text-[#00832c]" : "text-brand-900"
            }
          >
            {course.progressPercentage}%
          </p>
        </div>
        <ProgressBar
          value={course.progressPercentage}
          label={`${course.name} progress`}
          valueText={`${course.completedLessons} of ${course.totalLessons} lessons`}
          fillClassName={completed ? "bg-[#00832c]" : undefined}
        />
      </div>
      {completed ? (
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="success">Completed</Pill>
          <Button
            asChild
            variant="brand-outline"
            className={cn(outlineButton, "h-11 w-[211px] gap-[10px]")}
          >
            <Link href={CERTIFICATES_HREF}>
              Certificate
              <Image src={ICONS.certificate} width={16} height={16} alt="" />
            </Link>
          </Button>
        </div>
      ) : (
        <Button
          asChild
          variant="brand-outline"
          className={cn(outlineButton, "h-11 w-full gap-[10px] sm:w-[211px]")}
        >
          <Link href={courseHref(course._id)}>
            {course.completedLessons > 0 ? "Continue Course" : "Start Course"}
            <MaskIcon src={ICONS.arrowLine} size={22} className="rotate-90" />
          </Link>
        </Button>
      )}
    </li>
  );
}

function AvailableCourses({ enrolledIds }: { enrolledIds: Set<string> }) {
  const catalog = useCatalog();
  const enroll = useEnroll();
  const [error, setError] = useState<string | null>(null);
  const [buying, setBuying] = useState<CourseSummary | null>(null);
  const available = (catalog.data ?? []).filter((c) => !enrolledIds.has(c._id));
  if (!available.length) return null;

  const onEnroll = async (course: CourseSummary) => {
    setError(null);
    try {
      await enroll.mutateAsync(course._id);
    } catch (e) {
      setError(getErrorMessage(e, "Could not enroll in this course."));
    }
  };

  return (
    <section
      aria-labelledby="available-courses"
      className="flex flex-col gap-6"
    >
      <h2
        id="available-courses"
        className="text-[24px] leading-[1.2] font-semibold text-ink"
      >
        Available Courses
      </h2>
      {error && (
        <p role="alert" className="text-[14px] text-red-600">
          {error}
        </p>
      )}
      <ul className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {available.map((course) => (
          <li
            key={course._id}
            className="flex flex-col gap-4 rounded-[12px] bg-white p-4 shadow-[4px_4px_10px_0px_rgba(0,0,0,0.1)] sm:p-6"
          >
            <div className="flex flex-col gap-1">
              <h3 className="text-[18px] font-semibold text-ink">
                {course.name}
              </h3>
              <p className="text-[14px] font-light text-[#4d5a6d]">
                {meta(course)}
              </p>
              {course.description && (
                <p className="text-[14px] text-[#6a6a6a]">
                  {course.description}
                </p>
              )}
            </div>
            {course.price > 0 ? (
              <Button
                variant="brand"
                className={cn(outlineButton, "h-11 w-full sm:w-[211px]")}
                aria-label={`Buy ${course.name} for ${formatCurrency(course.price)}`}
                onClick={() => setBuying(course)}
              >
                Buy · {formatCurrency(course.price)}
              </Button>
            ) : (
              <Button
                variant="brand-outline"
                className={cn(outlineButton, "h-11 w-full sm:w-[211px]")}
                disabled={enroll.isPending}
                onClick={() => void onEnroll(course)}
              >
                Enroll for free
              </Button>
            )}
          </li>
        ))}
      </ul>
      {buying && (
        <CourseCheckoutDialog course={buying} onClose={() => setBuying(null)} />
      )}
    </section>
  );
}

/** Courses hub: my courses with progress, plus courses I can enroll in. */
export function CoursesOverview() {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const mine = useMyCourses();
  const overview = useLearningOverview();

  const courses = useMemo(() => mine.data ?? [], [mine.data]);
  const currentId = overview.data?.currentCourse?.courseId;
  const current = courses.find(
    (c) => c._id === currentId && c.progressPercentage < 100,
  );
  const assigned = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    return courses
      .filter((c) => c._id !== current?._id)
      .filter(
        (c) =>
          !needle ||
          [c.name, c.instructor ?? "", c.level].some((f) =>
            f.toLowerCase().includes(needle),
          ),
      );
  }, [courses, current, deferredQuery]);

  const stats = [
    {
      label: "Remaining Lessons",
      value: String(overview.data?.remainingLessons ?? 0),
      dot: "#f59e0b",
    },
    {
      label: "Completed Courses",
      value: String(overview.data?.completedCourses ?? 0),
      dot: "#10b981",
    },
    {
      label: "Training Progress",
      value: current?.currentModule
        ? `Module ${current.currentModule.number} of ${current.modules.length}`
        : "—",
      dot: "#3b82f6",
    },
  ];

  if (mine.isLoading)
    return <p className="px-4 py-5 sm:px-6">Loading your courses…</p>;
  if (mine.isError)
    return (
      <p role="alert" className="px-4 py-5 text-red-600 sm:px-6">
        {getErrorMessage(mine.error, "We couldn't load your courses.")}
      </p>
    );

  const continueHref = current?.nextLessonId
    ? lessonHref(current._id, current.nextLessonId)
    : null;

  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
        <div className="flex h-[52px] shrink-0 items-center gap-2 rounded-[12px] border border-brand-900/20 px-4 shadow-[1px_4px_8px_0px_rgba(0,0,0,0.12)] focus-within:ring-[3px] focus-within:ring-brand-400/40 lg:flex-1">
          <Image src={ICONS.search} width={20} height={20} alt="" />
          <label htmlFor={searchId} className="sr-only">
            Search courses
          </label>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={SEARCH_PLACEHOLDER}
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-[#54595e]"
          />
        </div>
        {current && continueHref && (
          <Button
            asChild
            variant="brand"
            className="h-[50px] gap-[10px] rounded-[8px] px-6 text-[16px] font-normal whitespace-normal text-white lg:w-[479px] lg:px-8"
          >
            <Link href={continueHref}>
              <Image src={ICONS.play} width={16} height={16} alt="" />
              <span className="truncate">
                Continue Learning — {current.name}
              </span>
              <MaskIcon
                src={ICONS.arrowOutline}
                size={16}
                className="rotate-90"
              />
            </Link>
          </Button>
        )}
      </div>

      <ul
        className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6"
        aria-label="Course stats"
      >
        {stats.map((stat) => (
          <li key={stat.label} className={statCard}>
            <p className="font-wix text-[14px] text-grey-300">{stat.label}</p>
            <p className="flex items-center gap-3 text-[20px] font-semibold text-brand-900 sm:text-[24px]">
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: stat.dot }}
              />
              {stat.value}
            </p>
          </li>
        ))}
      </ul>

      {current && <CurrentCourseCard course={current} />}

      <section
        aria-labelledby="assigned-courses"
        className="flex flex-col gap-6"
      >
        <h2
          id="assigned-courses"
          className="text-[24px] leading-[1.2] font-semibold text-ink"
        >
          My Courses
        </h2>
        {assigned.length ? (
          <ul className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {assigned.map((course, index) => (
              <AssignedCourseCard
                key={course._id}
                course={course}
                index={index}
                wide={index === 0 && assigned.length % 2 === 1}
              />
            ))}
          </ul>
        ) : (
          <p
            role="status"
            className="rounded-[12px] bg-white p-6 text-[16px] text-[#6a6a6a]"
          >
            {courses.length === 0
              ? "You haven’t enrolled in a course yet. Pick one below to get started."
              : deferredQuery.trim()
                ? `No courses match “${deferredQuery.trim()}”.`
                : "You’re working on your current course."}
          </p>
        )}
      </section>

      <AvailableCourses enrolledIds={new Set(courses.map((c) => c._id))} />
    </div>
  );
}
