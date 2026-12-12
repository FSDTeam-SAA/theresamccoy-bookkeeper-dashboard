"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useBookkeeperProfile } from "@/features/account/api";

/**
 * Not in Figma: nudges bookkeepers who have not finished their application.
 * Hidden while loading, on errors, and once an application is under review or
 * approved. A rejected applicant is invited to update and re-apply.
 */
export function OnboardingPrompt() {
  const profile = useBookkeeperProfile();
  if (profile.isPending || profile.isError) return null;

  const saved = profile.data;
  const rejected = saved?.status === "rejected";
  const submitted = saved?.applicationStatus === "submitted" && !rejected;
  if (submitted) return null;

  return (
    <section
      aria-label="Finish your application"
      className="flex flex-col gap-4 rounded-[8px] border border-brand-100 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-col gap-1 leading-[1.2]">
        <h2 className="text-[18px] font-semibold text-ink">
          {rejected
            ? "Update your application and re-apply"
            : "Finish joining the CPA-Vetted Bookkeeper Network"}
        </h2>
        <p className="text-[14px] font-light text-muted-text">
          {rejected
            ? "Review the feedback on your application, update your details and submit again."
            : "Complete your 5-step application to get matched with growing businesses."}
        </p>
      </div>
      <Button
        asChild
        variant="brand"
        className="h-12 rounded-[4px] px-6 text-[16px] font-medium"
      >
        <Link href="/apply">
          {rejected ? "Update application" : "Continue application"}
        </Link>
      </Button>
    </section>
  );
}
