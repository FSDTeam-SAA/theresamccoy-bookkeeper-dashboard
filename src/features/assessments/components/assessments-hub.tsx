"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useAssessmentForms } from "../api";
import { assessmentHref } from "../constants";
import type { FormSummary } from "../types";

const PILL: Record<string, { label: string; className: string }> = {
  available: { label: "Available", className: "bg-[#effff1] text-[#059669]" },
  draft: { label: "In progress", className: "bg-[#fff7e6] text-[#b45309]" },
  submitted: { label: "Under review", className: "bg-brand-50 text-brand-800" },
  reviewed: { label: "Reviewed", className: "bg-brand-50 text-brand-800" },
  approved: { label: "Approved", className: "bg-[#effff1] text-[#059669]" },
  rejected: { label: "Not approved", className: "bg-[#fdecec] text-[#b91c1c]" },
  locked: { label: "Locked", className: "bg-[#f1f1f1] text-[#6a6a6a]" },
};

function Card({ form, all }: { form: FormSummary; all: FormSummary[] }) {
  const pill = PILL[form.assessmentStatus];
  const prerequisite = all.find((f) => f._id === form.prerequisiteFormId);
  const action =
    form.assessmentStatus === "available"
      ? "Start assessment"
      : form.assessmentStatus === "draft"
        ? "Continue assessment"
        : "View result";
  return (
    <li
      aria-labelledby={`assessment-${form._id}`}
      className="flex flex-col gap-4 rounded-[8px] bg-white py-4 pr-4 pl-5 drop-shadow-[4px_6px_4px_rgba(0,0,0,0.12)] sm:min-h-[142px] sm:flex-row sm:items-center sm:gap-2 sm:pr-6 sm:pl-8"
    >
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-4">
        <div className="flex flex-wrap items-center gap-x-[19px] gap-y-2">
          <h2 id={`assessment-${form._id}`} className="text-[18px] text-ink">
            {form.title}
          </h2>
          {pill && (
            <span
              className={cn(
                "rounded-[8px] px-4 py-2 text-[12px] font-light",
                pill.className,
              )}
            >
              {pill.label}
            </span>
          )}
        </div>
        <p className="text-[16px] text-[#6a6a6a]">{form.description}</p>
        {form.locked && (
          <p className="text-[14px] text-[#6a6a6a]">
            Complete{" "}
            {prerequisite
              ? `“${prerequisite.title}”`
              : "the previous assessment"}{" "}
            and get it approved to unlock this one.
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-4 sm:w-[234px] sm:items-end">
        <p className="text-[16px] font-light text-[#6a6a6a]">
          Duration: {form.durationMinutes} min
        </p>
        {!form.locked && (
          <Button
            asChild
            variant={
              form.assessmentStatus === "available" ||
              form.assessmentStatus === "draft"
                ? "brand"
                : "brand-outline"
            }
            className="h-12 w-full rounded-[4px] px-4 text-[16px] sm:w-[234px]"
          >
            <Link href={assessmentHref(form._id)}>{action}</Link>
          </Button>
        )}
      </div>
    </li>
  );
}

export function AssessmentsHub() {
  const forms = useAssessmentForms();
  return (
    <div className="px-4 py-5 sm:px-10">
      {forms.isLoading ? (
        <p>Loading assessments…</p>
      ) : forms.isError ? (
        <p role="alert" className="text-red-600">
          {getErrorMessage(forms.error, "We couldn't load your assessments.")}
        </p>
      ) : !forms.data?.length ? (
        <p className="text-[#6a6a6a]">
          No assessments are available right now. Check back soon.
        </p>
      ) : (
        <ul className="flex flex-col gap-6" aria-label="Assessments">
          {forms.data.map((form) => (
            <Card key={form._id} form={form} all={forms.data} />
          ))}
        </ul>
      )}
    </div>
  );
}
