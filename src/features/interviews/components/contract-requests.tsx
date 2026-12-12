"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useEngagements } from "../api";
import { contractHref } from "../constants";
import { ENGAGEMENT_STATUS, engagementToCard } from "../mappers";
import type { ApiEngagement } from "../types";
import {
  CountBadge,
  RequestCard,
  RequestsTabs,
  StatusBadge,
  primaryAction,
} from "./request-ui";

function ContractActions({ contract }: { contract: ApiEngagement }) {
  const href = contractHref(contract._id);
  const status = ENGAGEMENT_STATUS[contract.status];
  const needsSignature = contract.status === "contacted";
  return (
    <>
      <Button
        asChild
        variant="brand"
        className={cn(primaryAction, "text-mist")}
      >
        <Link
          href={href}
          aria-label={`View contract: ${contract.projectTitle ?? "project"}`}
        >
          View
        </Link>
      </Button>
      {needsSignature ? (
        <Button
          asChild
          variant="brand-outline"
          className={cn(primaryAction, "border-brand-800 text-brand-800")}
        >
          <Link
            href={`${href}#sign`}
            aria-label={`Sign contract: ${contract.projectTitle ?? "project"}`}
          >
            Sign
          </Link>
        </Button>
      ) : (
        <StatusBadge tone={status.tone} className="min-h-11 text-[14px]">
          {status.label}
        </StatusBadge>
      )}
    </>
  );
}

/** Requests → Contract Signing tab: one card per engagement the admin created for me. */
export function ContractRequests() {
  const query = useEngagements();
  const contracts = [...(query.data ?? [])].sort(
    (a, b) =>
      Number(b.status === "contacted") - Number(a.status === "contacted"),
  );
  const pending = contracts.filter((c) => c.status === "contacted").length;

  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6">
      <RequestsTabs active="contracts" />
      <section
        aria-labelledby="contract-requests"
        className="flex flex-col gap-4"
      >
        <div className="flex items-end gap-2">
          <h2
            id="contract-requests"
            className="text-[22px] leading-[1.2] font-medium text-ink sm:text-[24px]"
          >
            Contract Requests
          </h2>
          <CountBadge count={pending} label="contracts awaiting signature" />
        </div>
        {query.isLoading ? (
          <p>Loading contracts…</p>
        ) : query.isError ? (
          <p role="alert" className="text-red-600">
            {getErrorMessage(query.error, "We couldn't load your contracts.")}
          </p>
        ) : contracts.length === 0 ? (
          <p className="rounded-[12px] bg-white p-6 text-[16px] text-[#6a6a6a]">
            No contracts yet. After an interview, the team prepares a contract
            and it appears here to sign.
          </p>
        ) : (
          <ul className="flex flex-col gap-6">
            {contracts.map((contract) => (
              <RequestCard
                key={contract._id}
                request={engagementToCard(contract)}
                actions={<ContractActions contract={contract} />}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
