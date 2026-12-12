"use client";

import { useState } from "react";
import Link from "next/link";
import { ApplicationsPagination } from "@/features/applications/components/applications-pagination";
import { useEngagements } from "@/features/interviews/api";
import { CONTRACTS_HREF } from "@/features/interviews/constants";
import {
  ENGAGEMENT_STATUS,
  engagementClient,
} from "@/features/interviews/mappers";
import { contractCode, formatCents, formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import {
  ENGAGEMENTS_PAGE_SIZE,
  ENGAGEMENT_SECTION_DESCRIPTION,
  ENGAGEMENT_SECTION_TITLE,
  engagementHref,
} from "../constants";

const COLUMNS = [
  "Engagement ID",
  "Client",
  "Project / Work",
  "Contract Date",
  "Deadline",
  "Contract Value",
  "Status",
] as const;
const TONES = {
  success: "bg-[rgba(69,132,93,0.1)] text-[#45845d]",
  warning: "bg-[rgba(96,157,207,0.1)] text-[#609dcf]",
  neutral: "bg-[rgba(164,141,7,0.1)] text-[#a48d07]",
  danger: "bg-[#fdecec] text-[#b91c1c]",
} as const;
const pill =
  "inline-flex items-center justify-center rounded-[4px] p-2 text-[14px] leading-[1.2] font-medium whitespace-nowrap";
const cell =
  "h-[72px] px-6 py-4 text-center text-[16px] leading-[1.2] font-light whitespace-nowrap text-muted-text";

/** All of my contracts and projects (`GET /engagement`). */
export function EngagementTable() {
  const query = useEngagements();
  const [page, setPage] = useState(1);
  const all = query.data ?? [];
  const total = all.length;
  const pageCount = Math.max(1, Math.ceil(total / ENGAGEMENTS_PAGE_SIZE));
  const start = (Math.min(page, pageCount) - 1) * ENGAGEMENTS_PAGE_SIZE;
  const rows = all.slice(start, start + ENGAGEMENTS_PAGE_SIZE);

  return (
    <section
      aria-labelledby="engagement-section-title"
      className="flex flex-col gap-6 px-4 py-6 sm:px-6"
    >
      <div className="flex flex-col gap-2 leading-[1.2]">
        <h2
          id="engagement-section-title"
          className="text-[24px] font-medium text-brand-900"
        >
          {ENGAGEMENT_SECTION_TITLE}
        </h2>
        <p className="text-[16px] font-light text-muted-text">
          {ENGAGEMENT_SECTION_DESCRIPTION}
        </p>
      </div>

      {query.isLoading ? (
        <p>Loading engagements…</p>
      ) : query.isError ? (
        <p role="alert" className="text-red-600">
          {getErrorMessage(query.error, "We couldn't load your engagements.")}
        </p>
      ) : total === 0 ? (
        <p className="rounded-[12px] bg-white p-6 text-[16px] text-[#6a6a6a]">
          No engagements yet. They appear here once a business sends you a
          contract.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-[12px] border border-[#e6e7e6] bg-white">
            <table className="w-full min-w-[960px] border-collapse">
              <caption className="sr-only">Engagements</caption>
              <thead>
                <tr className="bg-brand-50">
                  {COLUMNS.map((c, i) => (
                    <th
                      key={c}
                      scope="col"
                      className={cn(
                        "h-11 px-6 py-3 text-[12px] leading-[1.2] font-light whitespace-nowrap text-ink",
                        i === 0 ? "text-left" : "text-center",
                      )}
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const status = ENGAGEMENT_STATUS[e.status];
                  const href =
                    e.status === "contacted"
                      ? `${CONTRACTS_HREF}/${e._id}#sign`
                      : engagementHref(e._id);
                  return (
                    <tr
                      key={e._id}
                      className="border-b border-[#e6e7e6] last:border-b-0"
                    >
                      <th
                        scope="row"
                        className="h-[72px] px-6 py-4 text-left text-[16px] font-normal whitespace-nowrap text-[#102a2b]"
                      >
                        <Link
                          href={engagementHref(e._id)}
                          className="underline-offset-4 hover:underline"
                        >
                          {contractCode(e._id)}
                        </Link>
                      </th>
                      <td className={cell}>{engagementClient(e)}</td>
                      <td className={cell}>{e.projectTitle ?? "—"}</td>
                      <td className={cell}>{formatDate(e.createdAt)}</td>
                      <td className={cell}>
                        {e.deadline ? formatDate(e.deadline) : "—"}
                      </td>
                      <td className={cell}>
                        {formatCents(e.projectValueCents)}
                      </td>
                      <td className={cell}>
                        <Link
                          href={href}
                          className={cn(pill, TONES[status.tone])}
                        >
                          {e.status === "contacted" ? "Sign" : status.label}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p
              aria-live="polite"
              className="font-sans text-[16px] text-[#68706a]"
            >
              Showing {start + 1} to {start + rows.length} of {total} results
            </p>
            <ApplicationsPagination
              page={page}
              pageCount={pageCount}
              onPageChange={setPage}
            />
          </div>
        </>
      )}
    </section>
  );
}
