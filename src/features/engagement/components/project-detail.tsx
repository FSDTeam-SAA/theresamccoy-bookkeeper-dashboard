"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  downloadDocument,
  useDocuments,
  useUploadDocument,
} from "@/features/documents/api";
import {
  formatFileSize,
  ACCEPTED_EXTENSIONS,
} from "@/features/documents/types";
import { useEngagement } from "@/features/interviews/api";
import { CONTRACTS_HREF } from "@/features/interviews/constants";
import {
  ENGAGEMENT_STATUS,
  engagementClient,
} from "@/features/interviews/mappers";
import type { ApiMilestone } from "@/features/interviews/types";
import { Button } from "@/components/ui/button";
import { contractCode, formatCents, formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { useSetMilestoneStatus } from "../api";
import { ENGAGEMENT_HREF } from "../constants";

const card = "flex flex-col gap-4 rounded-[12px] bg-white p-4 sm:p-5";
const title = "text-[22px] leading-[1.2] font-medium text-ink sm:text-[24px]";
const STATUS_LABEL = {
  pending: "Pending",
  in_progress: "In progress",
  done: "Done",
} as const;

function Milestones({
  engagementId,
  items,
  active,
}: {
  engagementId: string;
  items: ApiMilestone[];
  active: boolean;
}) {
  const update = useSetMilestoneStatus(engagementId);
  const [error, setError] = useState<string | null>(null);
  const done = items.filter((m) => m.status === "done").length;

  const change = async (
    milestoneId: string,
    status: ApiMilestone["status"],
  ) => {
    setError(null);
    try {
      await update.mutateAsync({ milestoneId, status });
    } catch (e) {
      setError(getErrorMessage(e, "Could not update this milestone."));
    }
  };

  return (
    <section aria-labelledby="milestones" className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="milestones" className={title}>
          Milestones
        </h2>
        {items.length > 0 && (
          <span className="text-[14px] text-[#6a6a6a]">
            {done} of {items.length} done
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[14px] text-red-600">
          {error}
        </p>
      )}
      {items.length === 0 ? (
        <p className="text-[16px] text-[#6a6a6a]">
          {active
            ? "The business owner hasn’t added milestones yet."
            : "No milestones were added to this project."}
        </p>
      ) : (
        <ul className="flex flex-col">
          {items.map((m) => (
            <li
              key={m._id}
              className="flex flex-col gap-2 border-b border-[#f2f2f2] py-4 first:pt-0 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-[17px] text-ink">{m.title}</p>
                <p className="text-[13px] text-[#6a6a6a]">
                  {m.dueDate ? `Due ${formatDate(m.dueDate)}` : "No due date"}
                  {m.completedAt
                    ? ` · Completed ${formatDate(m.completedAt)}`
                    : ""}
                </p>
                {m.description && (
                  <p className="text-[14px] text-[#6a6a6a]">{m.description}</p>
                )}
              </div>
              {active ? (
                <select
                  aria-label={`Status of ${m.title}`}
                  value={m.status}
                  disabled={update.isPending}
                  onChange={(e) =>
                    void change(m._id, e.target.value as ApiMilestone["status"])
                  }
                  className="rounded border border-[#e6e7e6] bg-mist px-2 py-1.5 text-[14px]"
                >
                  {Object.entries(STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-[14px] text-[#6a6a6a]">
                  {STATUS_LABEL[m.status]}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Deliverables({
  engagementId,
  canUpload,
}: {
  engagementId: string;
  canUpload: boolean;
}) {
  const docs = useDocuments({ engagementId, limit: 50 });
  const upload = useUploadDocument();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const onPick = async (file?: File) => {
    if (!file) return;
    setError(null);
    try {
      await upload.mutateAsync({ file, category: "deliverable", engagementId });
    } catch (e) {
      setError(getErrorMessage(e, "Upload failed. Please try again."));
    }
  };

  return (
    <section aria-labelledby="deliverables" className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="deliverables" className={title}>
          Deliverables
        </h2>
        {canUpload && (
          <>
            <input
              ref={input}
              type="file"
              hidden
              accept={ACCEPTED_EXTENSIONS}
              aria-label="Upload deliverable"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void onPick(f);
              }}
            />
            <Button
              variant="brand"
              disabled={upload.isPending}
              onClick={() => input.current?.click()}
              className="h-9 rounded-[4px] px-4 text-[13px]"
            >
              {upload.isPending ? "Uploading…" : "Upload deliverable"}
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[14px] text-red-600">
          {error}
        </p>
      )}
      {docs.isLoading ? (
        <p>Loading files…</p>
      ) : docs.isError ? (
        <p role="alert" className="text-red-600">
          {getErrorMessage(docs.error, "Could not load files.")}
        </p>
      ) : !docs.data?.data.length ? (
        <p className="text-[16px] text-[#6a6a6a]">
          No files shared yet. Both you and the business owner can see files
          added here.
        </p>
      ) : (
        <ul className="flex flex-col">
          {docs.data.data.map((d) => (
            <li
              key={d._id}
              className="flex items-center justify-between gap-4 border-b border-[#f2f2f2] py-3 first:pt-0 last:border-b-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="truncate text-[16px] text-ink">{d.title}</p>
                <p className="text-[12px] text-[#6a6a6a]">
                  {d.latest
                    ? `${formatFileSize(d.latest.size)} · ${formatDate(d.latest.uploadedAt)}`
                    : ""}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void downloadDocument(d).catch((e) =>
                    setError(getErrorMessage(e, "Download failed.")),
                  )
                }
              >
                Download
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** One project: status, contract info, milestones and shared files. */
export function ProjectDetail({ id }: { id: string }) {
  const query = useEngagement(id);
  if (query.isLoading)
    return <p className="px-4 py-5 sm:px-6">Loading project…</p>;
  if (query.isError || !query.data)
    return (
      <div className="flex flex-col gap-4 px-4 py-5 sm:px-6">
        <Link
          href={ENGAGEMENT_HREF}
          className="text-[14px] text-muted-text hover:text-brand-900"
        >
          ← Back to Engagements
        </Link>
        <p role="alert" className="text-red-600">
          {getErrorMessage(query.error, "We couldn't find that project.")}
        </p>
      </div>
    );

  const e = query.data;
  const status = ENGAGEMENT_STATUS[e.status];
  const active = e.status === "active";
  const filesVisible = ["active", "completed"].includes(e.status);

  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={ENGAGEMENT_HREF}
          className="text-[14px] text-muted-text hover:text-brand-900"
        >
          ← Back to Engagements
        </Link>
        <span className="rounded-full bg-brand-50 px-3 py-1 text-[12px] text-brand-800">
          {status.label}
        </span>
      </div>

      <section aria-labelledby="project-title" className={card}>
        <div className="flex flex-col gap-1">
          <h1
            id="project-title"
            className="text-[24px] font-medium text-brand-900"
          >
            {e.projectTitle ?? "Project"}
          </h1>
          <p className="text-[14px] text-[#6a6a6a]">
            {contractCode(e._id)} · Client: {engagementClient(e)}
          </p>
        </div>
        <p className="text-[16px] leading-[1.5] whitespace-pre-line text-ink-400">
          {e.projectDetails}
        </p>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-[12px] text-[#6a6a6a]">Value</dt>
            <dd className="text-[16px]">{formatCents(e.projectValueCents)}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#6a6a6a]">Deadline</dt>
            <dd className="text-[16px]">
              {e.deadline ? formatDate(e.deadline) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#6a6a6a]">Payment</dt>
            <dd className="text-[16px] capitalize">{e.paymentStatus}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#6a6a6a]">Contract</dt>
            <dd className="text-[16px]">
              <Link className="underline" href={`${CONTRACTS_HREF}/${e._id}`}>
                View contract
              </Link>
            </dd>
          </div>
        </dl>
      </section>

      {["contacted", "bookkeeper_signed", "awaiting_payment"].includes(
        e.status,
      ) && (
        <p
          role="status"
          className="rounded-[12px] bg-white p-5 text-[16px] text-[#6a6a6a]"
        >
          {e.status === "contacted"
            ? "This contract is waiting for your signature."
            : e.status === "bookkeeper_signed"
              ? "You’ve signed. Waiting for the business owner to countersign."
              : "Waiting for the business owner to pay the platform fee. The project starts as soon as payment clears."}
        </p>
      )}
      {e.status === "cancelled" && (
        <p
          role="status"
          className="rounded-[12px] bg-white p-5 text-[16px] text-[#6a6a6a]"
        >
          This contract was declined
          {e.declineReason ? `: ${e.declineReason}` : "."}
        </p>
      )}

      {filesVisible && (
        <>
          <Milestones
            engagementId={e._id}
            items={e.milestones ?? []}
            active={active}
          />
          <Deliverables engagementId={e._id} canUpload={active} />
        </>
      )}
    </div>
  );
}
