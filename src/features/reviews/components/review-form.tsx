"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/http";
import { useSubmitReview } from "../api";
import { CYCLE_LABEL, DIMENSIONS } from "../constants";
import type { DimensionKey, DueReview } from "../types";

function Stars({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex items-center gap-1"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(n)}
          className={`text-[24px] leading-none ${n <= value ? "text-[#f59e0b]" : "text-[#cbd5d5]"}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

/** Submit a check-in or final review of the business owner. */
export function ReviewForm({ due }: { due: DueReview }) {
  const id = useId();
  const submit = useSubmitReview();
  const [rating, setRating] = useState(0);
  const [ratings, setRatings] = useState<Partial<Record<DimensionKey, number>>>(
    {},
  );
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const label = CYCLE_LABEL[due.cycle];

  const onSubmit = async () => {
    setError(null);
    try {
      await submit.mutateAsync({
        engagementId: due.engagementId,
        cycle: due.cycle,
        rating,
        comment: comment.trim(),
        ratings: Object.keys(ratings).length ? ratings : undefined,
      });
    } catch (e) {
      setError(getErrorMessage(e, "Could not submit your review."));
    }
  };

  return (
    <li className="flex flex-col gap-4 rounded-[8px] bg-white p-4 drop-shadow-[4px_6px_4px_rgba(0,0,0,0.12)] sm:p-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-[18px] font-semibold text-ink">{label}</h3>
        <p className="text-[14px] text-[#6a6a6a]">
          Project: {due.projectTitle ?? "Untitled project"}
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-[14px] text-[#6a6a6a]">Overall rating</span>
        <Stars
          label={`Overall rating for ${label}`}
          value={rating}
          onChange={setRating}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {DIMENSIONS.map((d) => (
          <div key={d.key} className="flex flex-col gap-1">
            <span className="text-[13px] text-[#6a6a6a]">
              {d.label} (optional)
            </span>
            <Stars
              label={`${d.label} rating`}
              value={ratings[d.key] ?? 0}
              onChange={(n) => setRatings((r) => ({ ...r, [d.key]: n }))}
            />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-comment`} className="text-[14px] text-[#6a6a6a]">
          Comments
        </label>
        <textarea
          id={`${id}-comment`}
          rows={3}
          maxLength={2000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="rounded-[6px] border border-[#e6e7e6] bg-mist px-3 py-2 text-[15px] outline-none focus:border-brand-800"
        />
      </div>
      {error && (
        <p role="alert" className="text-[14px] text-red-600">
          {error}
        </p>
      )}
      <Button
        variant="brand"
        className="self-start"
        disabled={
          rating === 0 || comment.trim().length === 0 || submit.isPending
        }
        onClick={() => void onSubmit()}
      >
        {submit.isPending ? "Submitting…" : "Submit review"}
      </Button>
    </li>
  );
}
