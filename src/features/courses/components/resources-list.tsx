"use client";

import Image from "next/image";
import { MaskIcon } from "@/components/layout/mask-icon";
import { ICONS } from "../constants";
import type { MyCourse } from "../types";
import { allLessons } from "../utils";

/** Everything lessons attach for download: `resources[]` plus the single `resource` link. */
export function ResourcesList({ course }: { course: MyCourse }) {
  const items = allLessons(course).flatMap((lesson) => [
    ...(lesson.resources ?? []).map((r) => ({
      key: `${lesson._id}-${r.url}`,
      name: r.name,
      url: r.url,
      lesson: lesson.name,
    })),
    ...(lesson.resource
      ? [
          {
            key: `${lesson._id}-single`,
            name: `${lesson.name} — resource`,
            url: lesson.resource,
            lesson: lesson.name,
          },
        ]
      : []),
  ]);

  if (!items.length)
    return (
      <p
        role="status"
        className="rounded-[8px] bg-white p-6 text-[16px] text-[#6a6a6a]"
      >
        No resources have been attached to this course yet.
      </p>
    );

  return (
    <ul className="flex flex-col gap-4" aria-label="Course resources">
      {items.map((item) => (
        <li
          key={item.key}
          className="flex min-h-[82px] items-center gap-2 rounded-[8px] bg-white p-4 drop-shadow-[4px_2px_3px_rgba(0,0,0,0.1)]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-[10px]">
            <Image src={ICONS.file} width={32} height={32} alt="" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="truncate text-[16px] font-semibold text-ink sm:text-[18px]">
                {item.name}
              </p>
              <p className="text-[14px] text-[#6a6a6a] sm:text-[16px]">
                From lesson: {item.lesson}
              </p>
            </div>
          </div>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Download ${item.name}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-[8px] border border-[#e3e3e3] bg-white px-3 py-2 text-[16px] font-medium text-[#6a6a6a] hover:bg-mist hover:text-brand-900 sm:px-4"
          >
            <MaskIcon src={ICONS.download} size={20} />
            <span className="hidden sm:inline">Download</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
