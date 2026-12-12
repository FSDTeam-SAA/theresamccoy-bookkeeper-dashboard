"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApplication } from "../api";
import { ApplicationsEmpty } from "./applications-empty";
import { ApplicationsList } from "./applications-list";

const banner =
  "mx-4 mt-6 flex flex-col gap-3 rounded-[8px] border p-4 font-onest sm:mx-10 sm:flex-row sm:items-center sm:justify-between";

/** The application status page: list, empty state, or a draft/rejection notice. */
export function ApplicationsOverview() {
  const { profile, application, isPending, isError, refetch } =
    useApplication();

  if (isPending)
    return (
      <div aria-busy="true" className="flex flex-col gap-4 px-4 py-12 sm:px-10">
        <span className="sr-only">Loading your application…</span>
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-40 w-full" />
      </div>
    );

  if (isError)
    return (
      <div role="alert" className="px-4 py-12 font-onest sm:px-10">
        We couldn’t load your application.{" "}
        <button
          type="button"
          className="underline"
          onClick={() => void refetch()}
        >
          Try again
        </button>
      </div>
    );

  const rejected = profile?.status === "rejected";
  const draft = Boolean(profile) && profile?.applicationStatus !== "submitted";

  return (
    <>
      {draft ? (
        <div role="status" className={`${banner} border-brand-100 bg-white`}>
          <p className="text-[16px] text-ink">
            You started an application but haven’t submitted it yet.
          </p>
          <Button asChild variant="brand" className="h-10 px-5">
            <Link href="/apply">Continue application</Link>
          </Button>
        </div>
      ) : null}
      {rejected ? (
        <div role="alert" className={`${banner} border-alert/30 bg-white`}>
          <div className="flex flex-col gap-1">
            <p className="text-[16px] font-medium text-alert">
              Your application was not approved.
            </p>
            {profile?.rejectionReason ? (
              <p className="text-[14px] text-muted-text">
                Reason: {profile.rejectionReason}
              </p>
            ) : null}
          </div>
          <Button asChild variant="brand" className="h-10 px-5">
            <Link href="/apply">Update and re-apply</Link>
          </Button>
        </div>
      ) : null}
      {application ? (
        <ApplicationsList applications={[application]} />
      ) : (
        <ApplicationsEmpty />
      )}
    </>
  );
}
