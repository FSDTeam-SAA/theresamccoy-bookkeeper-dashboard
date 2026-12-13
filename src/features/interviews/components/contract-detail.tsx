"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatCents, formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useSigningMode } from "@/features/docusign/api";
import {
  DocusignReturnNotice,
  DocusignSignButton,
} from "@/features/docusign/docusign-ui";
import { useDeclineContract, useEngagement, useSignContract } from "../api";
import { CONTRACTS_HREF, ICONS } from "../constants";
import { ENGAGEMENT_STATUS, engagementClient } from "../mappers";
import type { ApiEngagement } from "../types";
import {
  BackLink,
  ConfirmDialog,
  DetailRows,
  StatusBadge,
  dangerOutline,
} from "./request-ui";

const card = "flex flex-col gap-5 rounded-[12px] bg-white p-4 sm:p-5";
const cardTitle =
  "text-[22px] leading-[1.2] font-medium text-ink sm:text-[24px]";

const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : null);

const docusignButton =
  "inline-flex h-[50px] cursor-pointer items-center justify-center rounded-[8px] bg-brand-800 px-6 text-[16px] font-normal text-white hover:bg-brand-900 disabled:opacity-50 sm:w-[280px]";

/**
 * Signing: with DocuSign on (`GET /engagement/signing-mode`) the bookkeeper
 * signs in an embedded DocuSign session; otherwise they type their name
 * (`POST /engagement/:id/sign`).
 */
function SignatureActions({
  contract,
  client,
}: {
  contract: ApiEngagement;
  client: string;
}) {
  const router = useRouter();
  const nameId = useId();
  const agreeId = useId();
  const sign = useSignContract(contract._id);
  const decline = useDeclineContract(contract._id);
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const docusign = useSigningMode().data?.method === "docusign";

  if (contract.status !== "contacted") {
    const status = ENGAGEMENT_STATUS[contract.status];
    return (
      <div id="sign" className="flex flex-col items-end gap-2 text-right">
        <StatusBadge tone={status.tone} className="py-2 text-[14px]">
          {contract.status === "cancelled"
            ? `Contract declined${contract.declineReason ? ` — ${contract.declineReason}` : ""}`
            : status.label}
        </StatusBadge>
        {contract.bookkeeperSignedAt && (
          <p className="text-[12px] text-[#6a6a6a]">
            You signed on {formatDate(contract.bookkeeperSignedAt)}
          </p>
        )}
      </div>
    );
  }

  const onSign = async () => {
    setError(null);
    try {
      await sign.mutateAsync(name.trim());
      toast.success("Contract signed", {
        description: `${client} will be asked to countersign.`,
      });
    } catch (e) {
      setError(getErrorMessage(e, "Could not sign the contract."));
    }
  };
  const onDecline = async () => {
    setConfirmOpen(false);
    try {
      await decline.mutateAsync(reason.trim() || undefined);
      toast("Contract declined");
      router.push(CONTRACTS_HREF);
    } catch (e) {
      setError(getErrorMessage(e, "Could not decline the contract."));
    }
  };

  return (
    <section id="sign" aria-labelledby="sign-title" className={card}>
      <h2 id="sign-title" className={cardTitle}>
        Sign this contract
      </h2>
      {docusign ? (
        <p className="text-[15px] text-[#6a6a6a]">
          You will review the contract and sign it electronically in DocuSign.
          You will come straight back here afterwards.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor={nameId} className="text-[14px] text-[#6a6a6a]">
              Type your full legal name as your signature
            </label>
            <input
              id={nameId}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              className="h-11 rounded-[8px] border border-[#e6e7e6] bg-mist px-3 text-[16px] outline-none focus:border-brand-800"
            />
          </div>
          <label
            htmlFor={agreeId}
            className="flex items-start gap-2 text-[15px]"
          >
            <input
              id={agreeId}
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-1"
            />
            I have read and agree to the terms of this contract.
          </label>
        </>
      )}
      {error && (
        <p role="alert" className="text-[14px] text-[#b91c1c]">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={() => setConfirmOpen(true)}
          disabled={decline.isPending}
          className={cn(
            "h-[50px] rounded-[8px] px-6 text-[14px] font-light shadow-none sm:w-[156px]",
            dangerOutline,
          )}
        >
          Decline
        </Button>
        {docusign ? (
          <DocusignSignButton
            engagementId={contract._id}
            className={docusignButton}
          />
        ) : (
          <Button
            type="button"
            variant="brand"
            disabled={!agreed || name.trim().length < 2 || sign.isPending}
            onClick={() => void onSign()}
            className="h-[50px] rounded-[8px] px-6 text-[16px] font-normal sm:w-[240px]"
          >
            {sign.isPending ? "Signing…" : "Sign and accept"}
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Decline this contract?"
        description={`${client} will be told you've declined this engagement.`}
        confirmLabel="Decline contract"
        onConfirm={() => void onDecline()}
      />
      <div className="flex flex-col gap-1">
        <label
          htmlFor={`${nameId}-reason`}
          className="text-[12px] text-[#6a6a6a]"
        >
          Reason for declining (optional, shared with the business)
        </label>
        <input
          id={`${nameId}-reason`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={1000}
          className="h-10 rounded-[8px] border border-[#e6e7e6] bg-mist px-3 text-[14px] outline-none focus:border-brand-800"
        />
      </div>
    </section>
  );
}

function Timeline({ items }: { items: ApiEngagement["timeline"] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="timeline" className={card}>
      <h2 id="timeline" className={cardTitle}>
        Timeline
      </h2>
      <ol className="flex flex-col">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.title}-${index}`} className="flex gap-3">
              <div
                aria-hidden="true"
                className="flex shrink-0 flex-col items-center"
              >
                <Image src={ICONS.timelineDot} width={19} height={19} alt="" />
                {last ? null : (
                  <span className="-my-[5px] w-[3px] flex-1 bg-[#b5bec0]" />
                )}
              </div>
              <div
                className={cn(
                  "flex flex-col gap-2 leading-[1.2]",
                  !last && "pb-3",
                )}
              >
                {item.date && (
                  <p className="text-[16px] font-light text-[#6a6a6a]">
                    {item.date}
                  </p>
                )}
                <p className="text-[18px] text-ink sm:text-[20px]">
                  {item.title}
                  {item.completed ? " ✓" : ""}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Contract Signing Details, driven by `GET /engagement/:id`. */
export function ContractDetail({ id }: { id: string }) {
  const query = useEngagement(id);
  if (query.isLoading)
    return <p className="px-4 py-5 sm:px-6">Loading contract…</p>;
  if (query.isError || !query.data)
    return (
      <div className="flex flex-col gap-4 px-4 py-5 sm:px-6">
        <BackLink href={CONTRACTS_HREF} label="Back to Contract Requests" />
        <p role="alert" className="text-red-600">
          {getErrorMessage(query.error, "We couldn't find that contract.")}
        </p>
      </div>
    );

  const contract = query.data;
  const client = engagementClient(contract);
  const status = ENGAGEMENT_STATUS[contract.status];
  const info = [
    { label: "Client", value: client },
    { label: "Value", value: formatCents(contract.projectValueCents) },
    {
      label: "Deadline",
      value: contract.deadline ? formatDate(contract.deadline) : "—",
    },
    { label: "Status", value: status.label },
  ];

  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href={CONTRACTS_HREF} label="Back to Contract Requests" />
        <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,480px)]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="project-description" className={card}>
            <div className="flex flex-col gap-3">
              <h2 id="project-description" className={cardTitle}>
                Project Description
              </h2>
              <p className="text-[16px] leading-[1.5] font-light whitespace-pre-line text-ink-400">
                {contract.projectDetails}
              </p>
            </div>
            {contract.scopeSummary.length > 0 && (
              <>
                <h3 className="text-[20px] leading-[1.2] text-[#102a2b]">
                  Scope Summary
                </h3>
                <ul className="flex flex-col">
                  {contract.scopeSummary.map((item) => (
                    <li
                      key={item.title}
                      className="flex items-end justify-between gap-4 border-b border-[#f2f2f2] py-4 first:pt-0 last:border-b-0 last:pb-0"
                    >
                      <span className="text-[16px] text-ink-400 sm:text-[18px]">
                        {item.title}
                      </span>
                      <StatusBadge tone="neutral">{item.status}</StatusBadge>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {contract.contractText && (
            <section aria-labelledby="contract-terms" className={card}>
              <h2 id="contract-terms" className={cardTitle}>
                Contract Terms
              </h2>
              <p className="text-[15px] leading-[1.6] whitespace-pre-line text-ink-400">
                {contract.contractText}
              </p>
            </section>
          )}

          {contract.projectFiles.length > 0 && (
            <section aria-labelledby="project-files" className={card}>
              <h2 id="project-files" className={cardTitle}>
                Project Files
              </h2>
              <ul className="flex flex-col">
                {contract.projectFiles.map((file) => {
                  const url = safeUrl(file.url);
                  return (
                    <li
                      key={file.url}
                      className="flex items-center justify-between gap-4 border-b border-[#f2f2f2] py-4 first:pt-0 last:border-b-0 last:pb-0"
                    >
                      <span className="flex min-w-0 items-center gap-1">
                        <Image
                          src={ICONS.file}
                          width={20}
                          height={20}
                          alt=""
                          className="shrink-0"
                        />
                        <span className="truncate text-[16px] text-ink-400 sm:text-[18px]">
                          {file.name}
                        </span>
                      </span>
                      {url && (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Download ${file.name}`}
                          className="shrink-0 rounded px-1 text-[12px] font-light text-muted-text hover:text-brand-900"
                        >
                          Download
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="project-info" className={card}>
            <h2 id="project-info" className={cardTitle}>
              Project Info
            </h2>
            <DetailRows rows={info} />
          </section>
          <Timeline items={contract.timeline} />
        </div>
      </div>

      <DocusignReturnNotice
        engagementId={contract._id}
        onSynced={() => undefined}
      />
      <SignatureActions contract={contract} client={client} />
    </div>
  );
}
