"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { useSubmissions } from "../api";
import { ICONS, assignmentHref } from "../constants";
import type { AssignmentSubmission, MyCourse } from "../types";
import { allLessons } from "../utils";
import { StatusPill } from "./course-ui";

export function AssignmentStatus({
  submission,
}: {
  submission?: AssignmentSubmission;
}) {
  if (!submission) return <StatusPill tone="pending">Not Submitted</StatusPill>;
  return submission.status === "reviewed" ? (
    <StatusPill tone="completed">
      Reviewed
      {submission.score !== undefined ? ` · ${submission.score}/100` : ""}
    </StatusPill>
  ) : (
    <StatusPill tone="in-progress">Submitted</StatusPill>
  );
}

/** One assignment per lesson that defines an `assignmentTitle`. */
export function AssignmentsTab({ course }: { course: MyCourse }) {
  const submissions = useSubmissions(course._id);
  const lessons = allLessons(course).filter((l) => l.assignmentTitle);
  if (!lessons.length)
    return (
      <p
        role="status"
        className="rounded-[8px] bg-white p-6 text-[16px] text-[#6a6a6a]"
      >
        This course has no assignments.
      </p>
    );

  return (
    <ul className="flex flex-col gap-4">
      {lessons.map((lesson) => {
        const submission = submissions.data?.find(
          (s) => String(s.lessonId) === lesson._id,
        );
        const titleId = `assignment-${lesson._id}-title`;
        return (
          <li
            key={lesson._id}
            aria-labelledby={titleId}
            className="flex flex-col items-start gap-6 rounded-[8px] bg-white p-4"
          >
            <div className="flex w-full flex-col-reverse items-start gap-3 sm:flex-row sm:items-center sm:gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
                <h2
                  id={titleId}
                  className="text-[20px] leading-[1.2] font-semibold text-ink sm:text-[24px]"
                >
                  {lesson.assignmentTitle}
                </h2>
                <p className="text-[14px] text-[#6a6a6a]">
                  {lesson.assignmentDueDate
                    ? `Due: ${formatDate(lesson.assignmentDueDate)} · `
                    : ""}
                  Lesson: {lesson.name}
                </p>
              </div>
              {submissions.isSuccess && (
                <AssignmentStatus submission={submission} />
              )}
            </div>
            {lesson.assignmentInstructions && (
              <div className="flex w-full flex-col gap-4 rounded-[8px] bg-[#f5f5f5] p-4">
                <h3 className="text-[20px] font-semibold text-ink">
                  Instructions
                </h3>
                <p className="text-[16px] leading-[1.5] whitespace-pre-line text-[#6a6a6a]">
                  {lesson.assignmentInstructions}
                </p>
              </div>
            )}
            {submission?.feedback && (
              <div className="w-full rounded-[8px] border border-[#d5e4e3] p-4 text-[15px]">
                <p className="font-semibold text-ink">Instructor feedback</p>
                <p className="text-[#6a6a6a]">{submission.feedback}</p>
              </div>
            )}
            <Button
              asChild
              variant="brand"
              className="h-[42px] rounded-[8px] p-4 text-[14px] font-semibold"
            >
              <Link href={assignmentHref(course._id, lesson._id)}>
                {submission ? "Replace Submission" : "Submit Assignment"}
                <Image src={ICONS.uploadLight} width={18} height={18} alt="" />
              </Link>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
