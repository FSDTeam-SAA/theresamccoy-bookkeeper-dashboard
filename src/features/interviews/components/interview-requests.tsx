"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useRequests, useRespondToRequest } from "../api";
import { requestToCard } from "../mappers";
import type { ApiRequest } from "../types";
import {
  ConfirmDialog,
  CountBadge,
  RequestCard,
  RequestsTabs,
  StatusBadge,
  dangerOutline,
  primaryAction,
} from "./request-ui";

function InterviewActions({ request }: { request: ApiRequest }) {
  const respond = useRespondToRequest();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const card = requestToCard(request);

  const run = async (decision: "accept" | "reject") => {
    try {
      await respond.mutateAsync({ id: request._id, decision });
      toast.success(
        decision === "accept" ? "Interview accepted" : "Interview rejected",
        {
          description: `${card.company} will be notified.`,
        },
      );
    } catch (e) {
      toast.error(getErrorMessage(e, "Could not update this request."));
    }
  };

  if (request.status !== "pending") {
    return (
      <StatusBadge
        tone={request.status === "accepted" ? "success" : "danger"}
        className="py-2 text-[14px]"
      >
        {request.status === "accepted"
          ? "Interview accepted"
          : "Interview rejected"}
      </StatusBadge>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="brand"
        disabled={respond.isPending}
        onClick={() => void run("accept")}
        className={cn(primaryAction, "text-mist")}
      >
        Accept Interview
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={respond.isPending}
        onClick={() => setConfirmOpen(true)}
        className={cn(primaryAction, "shadow-none", dangerOutline)}
      >
        Reject
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Reject this interview?"
        description={`${card.company} will be told you're not available for “${card.project}”.`}
        confirmLabel="Reject interview"
        onConfirm={() => {
          setConfirmOpen(false);
          void run("reject");
        }}
      />
    </>
  );
}

/** Requests → Interview tab. Pending requests first; answered ones stay visible with their outcome. */
export function InterviewRequests() {
  const query = useRequests();
  const all = query.data ?? [];
  const requests = [...all].sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
  );
  const pending = all.filter((r) => r.status === "pending").length;

  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6">
      <RequestsTabs active="interview" />
      <section
        aria-labelledby="interview-requests"
        className="flex flex-col gap-4"
      >
        <div className="flex items-end gap-2">
          <h2
            id="interview-requests"
            className="text-[22px] leading-[1.2] font-medium text-ink sm:text-[24px]"
          >
            Interview Requests
          </h2>
          <CountBadge count={pending} label="pending interview requests" />
        </div>
        {query.isLoading ? (
          <p>Loading requests…</p>
        ) : query.isError ? (
          <p role="alert" className="text-red-600">
            {getErrorMessage(query.error, "We couldn't load your requests.")}
          </p>
        ) : requests.length === 0 ? (
          <p className="rounded-[12px] bg-white p-6 text-[16px] text-[#6a6a6a]">
            No interview requests yet. Once your profile is approved, business
            owners can invite you here.
          </p>
        ) : (
          <ul className="flex flex-col gap-6">
            {requests.map((request) => (
              <RequestCard
                key={request._id}
                request={requestToCard(request)}
                actions={<InterviewActions request={request} />}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
