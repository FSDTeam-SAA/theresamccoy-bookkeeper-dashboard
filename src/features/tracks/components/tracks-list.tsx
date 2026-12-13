"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ProgressBar, Pill } from "@/features/courses/components/course-ui";
import { formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { useTracks } from "../api";
import { trackHref } from "../constants";
import type { Track } from "../types";

function TrackCard({ track }: { track: Track }) {
  const titleId = `track-${track._id}-title`;
  const { progress } = track;
  const summary = `${progress.completedCourses} of ${progress.totalCourses} courses`;
  return (
    <li
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-[12px] bg-white p-4 shadow-[4px_4px_10px_0px_rgba(0,0,0,0.1)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={titleId} className="text-[18px] font-semibold text-ink">
          {track.name}
        </h2>
        {track.completed && <Pill tone="success">Completed</Pill>}
      </div>
      {track.description && (
        <p className="text-[14px] text-[#4d5a6d]">{track.description}</p>
      )}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-[12px] text-[#4d5a6d]">
          <span>{summary}</span>
          <span>{progress.percentage}%</span>
        </div>
        <ProgressBar
          value={progress.percentage}
          label={`${track.name} progress`}
          valueText={`${summary}, ${progress.percentage}%`}
        />
      </div>
      {track.completed && track.certificateID && (
        <p className="text-[14px] text-[#4d5a6d]">
          Credential ID:{" "}
          <span className="font-medium text-ink">{track.certificateID}</span>
          {track.completedAt ? ` · ${formatDate(track.completedAt)}` : ""}
        </p>
      )}
      <Button
        asChild
        variant="brand-outline"
        className="h-11 self-start rounded-[8px] px-8 text-[16px] font-normal"
      >
        <Link
          href={trackHref(track._id)}
          aria-label={`View track ${track.name}`}
        >
          View track
        </Link>
      </Button>
    </li>
  );
}

/** Specialization tracks with my progress. */
export function TracksList() {
  const query = useTracks();
  if (query.isLoading)
    return <p className="px-4 py-5 sm:px-6">Loading tracks…</p>;
  if (query.isError)
    return (
      <p role="alert" className="px-4 py-5 text-red-600 sm:px-6">
        {getErrorMessage(query.error, "We couldn't load the tracks.")}
      </p>
    );
  if (!query.data?.length)
    return (
      <p
        role="status"
        className="m-4 rounded-[12px] bg-white p-6 text-[16px] text-[#6a6a6a] sm:m-6"
      >
        No specialization tracks are available yet.
      </p>
    );
  return (
    <ul
      aria-label="Specialization tracks"
      className="grid grid-cols-1 gap-6 px-4 py-5 sm:px-6 sm:py-6 lg:grid-cols-2"
    >
      {query.data.map((track) => (
        <TrackCard key={track._id} track={track} />
      ))}
    </ul>
  );
}
