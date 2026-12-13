"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useBadges, useCertificates } from "../api";
import { CERTIFICATE_ICONS, certificateHref } from "../constants";
import type { Certificate } from "../types";
import {
  CertificateStatusBadge,
  RenewCertificateButton,
} from "./certificate-status";
import { DownloadPdfButton } from "./download-pdf-button";

const divider = "sm:border-r-[0.5px] sm:border-[#787878]";

function Detail({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col justify-center gap-1", className)}>
      <dt className="text-[12px] leading-[1.5] text-[#6a6a6a] uppercase">
        {label}
      </dt>
      <dd className="text-[18px] leading-[1.5] text-ink">{value}</dd>
    </div>
  );
}

function CertificateCard({ certificate }: { certificate: Certificate }) {
  const titleId = `certificate-${certificate._id}-title`;
  const course = certificate.courseId?.name ?? certificate.title;

  return (
    <li
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-[8px] bg-white p-4 drop-shadow-[4px_4px_4px_rgba(0,0,0,0.1)] sm:pr-6 sm:pl-8 min-[1760px]:min-h-[142px] min-[1760px]:flex-row min-[1760px]:items-stretch min-[1760px]:gap-2"
    >
      <dl className="grid grid-cols-2 gap-4 sm:flex sm:flex-wrap sm:gap-y-4 min-[1760px]:flex-nowrap">
        <div
          className={cn(
            "col-span-2 flex flex-col justify-center gap-4 sm:w-[315px] sm:pr-5",
            divider,
          )}
        >
          <div className="flex flex-col gap-1 leading-[1.5]">
            <dt className="text-[12px] text-[#6a6a6a] uppercase">
              Certificate of Completion
            </dt>
            <dd id={titleId} className="text-[18px] text-ink">
              {course}
            </dd>
          </div>
          <p className="text-[16px] leading-[1.2] text-[#6a6a6a]">
            Earned {formatDate(certificate.issueDate)}
          </p>
          <CertificateStatusBadge certificate={certificate} />
        </div>
        <Detail
          label="Issued"
          value={formatDate(certificate.issueDate)}
          className={cn("sm:w-[185px] sm:px-5", divider)}
        />
        <Detail
          label="Certificate ID"
          value={certificate.certificateID}
          className={cn("sm:w-[190px] sm:px-5", divider)}
        />
        <Detail
          label="Instructor"
          value={certificate.courseId?.instructor ?? "—"}
          className="sm:w-[144px] sm:px-5"
        />
      </dl>

      <div className="flex min-w-0 flex-1 flex-col gap-4 min-[1760px]:items-end min-[1760px]:justify-end min-[1760px]:gap-6">
        <div className="flex flex-col gap-2 sm:flex-row min-[1760px]:justify-end">
          <Button
            asChild
            variant="brand"
            className="h-11 gap-[10px] rounded-[8px] px-8 text-[16px] leading-[1.2] font-normal text-white sm:w-[211px]"
          >
            <Link
              href={certificateHref(certificate._id)}
              aria-label={`View certificate for ${course}`}
            >
              <Image
                src={CERTIFICATE_ICONS.badge}
                width={16}
                height={16}
                alt=""
              />
              View Certificate
            </Link>
          </Button>
          <DownloadPdfButton
            variant="brand-outline"
            certificate={certificate}
            className="sm:w-[211px]"
          />
          <RenewCertificateButton
            certificate={certificate}
            className="h-11 rounded-[8px] px-8 text-[16px] font-normal sm:w-[211px]"
          />
        </div>
      </div>
    </li>
  );
}

function Badges() {
  const badges = useBadges();
  if (!badges.data?.length) return null;
  return (
    <section
      aria-labelledby="badges-title"
      className="mb-8 flex flex-col gap-3"
    >
      <h2 id="badges-title" className="text-[20px] font-semibold text-ink">
        Badges
      </h2>
      <ul className="flex flex-wrap gap-3">
        {badges.data.map((badge) => (
          <li
            key={badge.key}
            className="flex flex-col rounded-[8px] bg-white px-4 py-3 drop-shadow-[2px_3px_3px_rgba(0,0,0,0.1)]"
          >
            <span className="text-[16px] font-medium text-brand-900">
              {badge.name}
            </span>
            <span className="text-[12px] text-[#6a6a6a]">
              Earned {formatDate(badge.earnedAt)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Earned certificates and badges. Certificates are issued automatically when a course is completed. */
export function CertificatesList() {
  const query = useCertificates();
  return (
    <div className="px-4 py-5 sm:px-10 sm:py-[38px]">
      <Badges />
      {query.isLoading ? (
        <p>Loading certificates…</p>
      ) : query.isError ? (
        <p role="alert" className="text-red-600">
          {getErrorMessage(query.error, "We couldn't load your certificates.")}
        </p>
      ) : !query.data?.length ? (
        <p className="rounded-[8px] bg-white p-6 text-[16px] text-[#6a6a6a]">
          No certificates yet. Finish every lesson in a course and your
          certificate appears here automatically.
        </p>
      ) : (
        <ul className="flex flex-col gap-5" aria-label="Earned certificates">
          {query.data.map((certificate) => (
            <CertificateCard key={certificate._id} certificate={certificate} />
          ))}
        </ul>
      )}
    </div>
  );
}
