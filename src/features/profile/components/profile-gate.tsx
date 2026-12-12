"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfile } from "../api";
import type { Profile } from "../types";

/**
 * Loads the profile and renders `children` once it exists. Handles the three
 * non-happy states every profile screen shares: loading, a failed request and
 * "no profile yet" (the application has not been started).
 */
export function ProfileGate({
  children,
}: {
  children: (profile: Profile) => ReactNode;
}) {
  const { profile, missing, isPending, isError, refetch } = useProfile();

  if (isPending)
    return (
      <div
        aria-busy="true"
        aria-label="Loading profile"
        className="flex flex-col gap-4"
      >
        <Skeleton className="h-[214px] w-full rounded-[8px] bg-white" />
        <Skeleton className="h-[320px] w-full rounded-[12px] bg-white" />
      </div>
    );
  if (isError)
    return (
      <div role="alert" className="rounded-[8px] bg-white p-6 font-onest">
        We couldn’t load your profile.{" "}
        <button type="button" className="underline" onClick={refetch}>
          Try again
        </button>
      </div>
    );
  if (missing || !profile)
    return (
      <section className="flex flex-col items-start gap-4 rounded-[8px] bg-white p-6 font-onest">
        <h2 className="text-[20px] font-semibold text-ink">
          Your profile starts with your application
        </h2>
        <p className="text-[16px] font-light text-muted-text">
          Complete the application to create your marketplace profile.
        </p>
        <Button asChild variant="brand" className="h-12 px-6">
          <Link href="/apply">Start your application</Link>
        </Button>
      </section>
    );
  return <>{children(profile)}</>;
}
