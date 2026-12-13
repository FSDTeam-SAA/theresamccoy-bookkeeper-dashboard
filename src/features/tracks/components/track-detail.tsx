"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useEnroll, useMyCourses } from "@/features/courses/api";
import { CourseCheckoutDialog } from "@/features/courses/components/course-checkout-dialog";
import { Pill, ProgressBar } from "@/features/courses/components/course-ui";
import { CERTIFICATES_HREF, courseHref } from "@/features/courses/constants";
import { capitalize } from "@/features/courses/utils";
import { formatCurrency, formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { useTrack } from "../api";
import { ASSESSMENTS_HREF, TRACKS_HREF } from "../constants";
import type { TrackCertificateState, TrackCourseStep } from "../types";

const certLabel: Record<
  Exclude<TrackCertificateState, null>,
  { label: string; className: string }
> = {
  valid: {
    label: "Certificate valid",
    className: "bg-[rgba(0,255,47,0.11)] text-[#00832c]",
  },
  expiring: {
    label: "Certificate expiring",
    className: "bg-[rgba(212,170,0,0.16)] text-[#7a4a00]",
  },
  expired: {
    label: "Certificate expired",
    className: "bg-[rgba(220,38,38,0.12)] text-[#b91c1c]",
  },
};

function CertChip({ state }: { state: TrackCertificateState }) {
  if (!state)
    return (
      <span className="inline-flex rounded-full bg-[rgba(95,114,117,0.1)] px-3 py-1 text-[12px] font-medium text-muted-text">
        No certificate yet
      </span>
    );
  const { label, className } = certLabel[state];
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-[12px] font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

function Step({
  step,
  index,
  enrolled,
  onBuy,
  onEnroll,
  busy,
}: {
  step: TrackCourseStep;
  index: number;
  enrolled: boolean;
  onBuy: (step: TrackCourseStep) => void;
  onEnroll: (step: TrackCourseStep) => void;
  busy: boolean;
}) {
  const { course } = step;
  const needsRenewal =
    step.certificate === "expired" || step.certificate === "expiring";
  return (
    <li className="flex flex-col gap-3 rounded-[12px] bg-white p-4 shadow-[4px_4px_10px_0px_rgba(0,0,0,0.1)] sm:flex-row sm:items-center sm:p-6">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-900/9 text-[14px] font-bold text-brand-900"
      >
        {step.done ? "✓" : index + 1}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="text-[16px] font-semibold text-ink">
          <span className="sr-only">Step {index + 1}: </span>
          {course.name}
        </h3>
        <p className="text-[13px] font-light text-[#4d5a6d]">
          {course.instructor ? `Instructor: ${course.instructor} · ` : ""}
          {capitalize(course.level)}
          {course.price > 0 ? ` · ${formatCurrency(course.price)}` : " · Free"}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <CertChip state={step.certificate} />
          {step.done && <Pill tone="success">Done</Pill>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {enrolled ? (
          <Button asChild variant="brand-outline">
            <Link
              href={courseHref(step.courseId)}
              aria-label={`Open course ${course.name}`}
            >
              Open course
            </Link>
          </Button>
        ) : course.price > 0 ? (
          <Button
            variant="brand"
            aria-label={`Buy ${course.name} for ${formatCurrency(course.price)}`}
            onClick={() => onBuy(step)}
          >
            Buy · {formatCurrency(course.price)}
          </Button>
        ) : (
          <Button
            variant="brand-outline"
            disabled={busy}
            aria-label={`Enroll in ${course.name}`}
            onClick={() => onEnroll(step)}
          >
            Enroll
          </Button>
        )}
        {needsRenewal && (
          <Button asChild variant="brand-outline">
            <Link href={CERTIFICATES_HREF}>Renew in Certificates</Link>
          </Button>
        )}
      </div>
    </li>
  );
}

/** One track: ordered course steps, capstone state, and the credential when complete. */
export function TrackDetailView({ id }: { id: string }) {
  const query = useTrack(id);
  const mine = useMyCourses();
  const enroll = useEnroll();
  const [buying, setBuying] = useState<TrackCourseStep | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (query.isLoading)
    return <p className="px-4 py-5 sm:px-6">Loading track…</p>;
  if (query.isError || !query.data)
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-5 sm:px-6">
        <p role="alert" className="text-[16px] text-red-600">
          {getErrorMessage(query.error, "We couldn't find that track.")}
        </p>
        <Button asChild variant="brand">
          <Link href={TRACKS_HREF}>Back to Tracks</Link>
        </Button>
      </div>
    );

  const track = query.data;
  const { progress } = track;
  const enrolledIds = new Set((mine.data ?? []).map((c) => c._id));
  const summary = `${progress.completedCourses} of ${progress.totalCourses} courses`;

  const onEnroll = async (step: TrackCourseStep) => {
    setError(null);
    try {
      await enroll.mutateAsync(step.courseId);
    } catch (e) {
      setError(getErrorMessage(e, "Could not enroll in this course."));
    }
  };

  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6">
      <section className="flex flex-col gap-3 rounded-[12px] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[22px] font-semibold text-brand-900 sm:text-[24px]">
            {track.name}
          </h1>
          {track.completed && <Pill tone="success">Completed</Pill>}
        </div>
        {track.description && (
          <p className="text-[15px] text-[#4d5a6d]">{track.description}</p>
        )}
        <div className="flex items-center justify-between text-[12px] text-[#4d5a6d]">
          <span>{summary}</span>
          <span>{progress.percentage}%</span>
        </div>
        <ProgressBar
          value={progress.percentage}
          label={`${track.name} progress`}
          valueText={`${summary}, ${progress.percentage}%`}
        />
        {track.completed && track.certificateID && (
          <p
            role="status"
            className="rounded-[8px] bg-[rgba(0,255,47,0.11)] p-3 text-[15px] text-[#00832c]"
          >
            Track complete. Credential ID:{" "}
            <strong>{track.certificateID}</strong>
            {track.completedAt
              ? ` · Issued ${formatDate(track.completedAt)}`
              : ""}
          </p>
        )}
        {progress.capstonePending && (
          <p
            role="status"
            className="rounded-[8px] bg-[rgba(212,170,0,0.12)] p-3 text-[15px] text-[#7a4a00]"
          >
            Capstone assessment pending: complete and get your assessment
            approved to finish this track.{" "}
            <Link href={ASSESSMENTS_HREF} className="font-semibold underline">
              Go to assessments
            </Link>
          </p>
        )}
      </section>

      {error && (
        <p role="alert" className="text-[14px] text-red-600">
          {error}
        </p>
      )}
      <ol aria-label="Track courses" className="flex flex-col gap-4">
        {track.courses.map((step, index) => (
          <Step
            key={step.courseId}
            step={step}
            index={index}
            enrolled={enrolledIds.has(step.courseId)}
            onBuy={setBuying}
            onEnroll={(s) => void onEnroll(s)}
            busy={enroll.isPending}
          />
        ))}
      </ol>
      {buying && (
        <CourseCheckoutDialog
          course={{
            _id: buying.courseId,
            name: buying.course.name,
            price: buying.course.price,
            level: buying.course.level,
          }}
          onClose={() => setBuying(null)}
        />
      )}
    </div>
  );
}
