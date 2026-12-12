"use client";

import { formatDate, fullName } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { useDueReviews, useMyReviews } from "../api";
import { CYCLE_LABEL, DIMENSIONS } from "../constants";
import type { ApiReview, ReviewSummary } from "../types";
import { ReviewForm } from "./review-form";

const stars = (n: number) =>
  "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));

function Summary({ summary }: { summary: ReviewSummary }) {
  return (
    <section
      aria-label="Rating summary"
      className="flex flex-col gap-4 rounded-[8px] bg-white p-4 drop-shadow-[4px_6px_4px_rgba(0,0,0,0.12)] sm:p-6"
    >
      <p className="flex items-center gap-3">
        <span className="text-[32px] font-semibold text-[#1e1e1e]">
          {summary.averageRating.toFixed(1)}
        </span>
        <span aria-hidden="true" className="text-[20px] text-[#f59e0b]">
          {stars(summary.averageRating)}
        </span>
        <span className="text-[14px] text-[#6a6a6a]">
          {summary.totalReviews}{" "}
          {summary.totalReviews === 1 ? "review" : "reviews"}
        </span>
      </p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {DIMENSIONS.map((d) => {
          const value = summary.dimensions?.[d.key];
          return (
            <div key={d.key}>
              <dt className="text-[12px] text-[#6a6a6a]">{d.label}</dt>
              <dd className="text-[16px]">{value ? value.toFixed(1) : "—"}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function ReviewCard({ review }: { review: ApiReview }) {
  const reviewer =
    typeof review.reviewerId === "object"
      ? fullName(review.reviewerId, "A client")
      : "A client";
  const project =
    typeof review.engagementId === "object"
      ? review.engagementId?.projectTitle
      : undefined;
  const titleId = `review-${review._id}`;
  return (
    <li>
      <article
        aria-labelledby={titleId}
        className="flex h-full flex-col gap-6 rounded-[8px] bg-white px-4 py-4 drop-shadow-[4px_6px_4px_rgba(0,0,0,0.12)] sm:px-8 lg:min-h-[200px]"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-[11px]">
              <span
                aria-hidden="true"
                className="text-[28px] leading-[1.2] font-semibold text-[#1e1e1e] sm:text-[32px]"
              >
                {review.rating.toFixed(1)}
              </span>
              <span aria-hidden="true" className="text-[18px] text-[#f59e0b]">
                {stars(review.rating)}
              </span>
              <span className="sr-only">
                Rated {review.rating.toFixed(1)} out of 5 stars
              </span>
            </p>
            <p className="text-[16px] font-light text-[#6a6a6a]">
              {formatDate(review.createdAt, "MMMM yyyy")}
            </p>
          </div>
          <p className="text-[12px] tracking-wide text-brand-800 uppercase">
            {CYCLE_LABEL[review.cycle ?? "final"]}
          </p>
          <blockquote className="text-[16px] leading-[1.5] text-ink sm:text-[18px]">
            “{review.comment}”
          </blockquote>
        </div>
        <div className="mt-auto flex flex-col gap-1">
          <p className="text-[16px] text-[#6a6a6a]">Project :</p>
          <h2 id={titleId} className="text-[18px] font-semibold text-ink">
            {project ?? "Project"}
          </h2>
          <p className="text-[14px] text-[#6a6a6a]">From {reviewer}</p>
        </div>
      </article>
    </li>
  );
}

/** Reviews I've received, the rating breakdown, and check-ins I can submit now. */
export function ReviewsList() {
  const mine = useMyReviews();
  const due = useDueReviews();

  if (mine.isLoading)
    return <p className="px-4 py-5 sm:px-6">Loading reviews…</p>;
  if (mine.isError)
    return (
      <p role="alert" className="px-4 py-5 text-red-600 sm:px-6">
        {getErrorMessage(mine.error, "We couldn't load your reviews.")}
      </p>
    );

  const reviews = mine.data?.reviews ?? [];
  const summary = mine.data?.summary;
  const prompts = due.data ?? [];

  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6 lg:px-7">
      {prompts.length > 0 && (
        <section aria-labelledby="due-reviews" className="flex flex-col gap-4">
          <h2 id="due-reviews" className="text-[22px] font-medium text-ink">
            Reviews to submit
          </h2>
          <ul className="flex flex-col gap-4">
            {prompts.map((p) => (
              <ReviewForm key={`${p.engagementId}-${p.cycle}`} due={p} />
            ))}
          </ul>
        </section>
      )}

      {summary && summary.totalReviews > 0 && <Summary summary={summary} />}

      {reviews.length === 0 ? (
        <p
          role="status"
          className="rounded-[8px] bg-white p-6 text-[16px] leading-[1.5] text-[#6a6a6a]"
        >
          You don’t have any reviews yet. They’ll appear here once clients rate
          your projects.
        </p>
      ) : (
        <ul
          aria-label="Client reviews"
          className="grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
          {reviews.map((review) => (
            <ReviewCard key={review._id} review={review} />
          ))}
        </ul>
      )}
    </div>
  );
}
