"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { useMeetingStatus, useMeetings } from "../api";
import { meetingCompany, meetingProject } from "../mappers";
import type { ApiMeeting } from "../types";
import { RequestsTabs, StatusBadge } from "./request-ui";

const TONE = {
  pending: "neutral",
  scheduled: "warning",
  completed: "success",
  cancelled: "danger",
} as const;

/** Only http(s) links are rendered as links. */
const safeLink = (url: string) => (/^https?:\/\//i.test(url) ? url : null);

function MeetingRow({ meeting }: { meeting: ApiMeeting }) {
  const update = useMeetingStatus();
  const link = safeLink(meeting.meetingLink);
  const set = async (status: "completed" | "cancelled") => {
    try {
      await update.mutateAsync({ id: meeting._id, status });
      toast.success(
        status === "completed" ? "Meeting marked as done" : "Meeting cancelled",
      );
    } catch (e) {
      toast.error(getErrorMessage(e, "Could not update this meeting."));
    }
  };
  return (
    <li className="flex flex-col gap-4 rounded-[12px] bg-white p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-[18px] font-medium text-ink">
          {meetingProject(meeting)}
        </p>
        <p className="text-[14px] text-[#6a6a6a]">
          {meetingCompany(meeting)} · {formatDate(meeting.date)} ·{" "}
          {meeting.time}
        </p>
        {meeting.meetingNote && (
          <p className="text-[14px] text-[#6a6a6a]">{meeting.meetingNote}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge
          tone={TONE[meeting.status]}
          className="py-2 text-[14px] capitalize"
        >
          {meeting.status}
        </StatusBadge>
        {meeting.status === "scheduled" && (
          <>
            {link && (
              <Button asChild variant="brand" className="h-11 rounded-[8px]">
                <a href={link} target="_blank" rel="noopener noreferrer">
                  Join meeting
                </a>
              </Button>
            )}
            <Button
              variant="brand-outline"
              className="h-11 rounded-[8px]"
              disabled={update.isPending}
              onClick={() => void set("completed")}
            >
              Mark done
            </Button>
            <Button
              variant="outline"
              className="h-11 rounded-[8px]"
              disabled={update.isPending}
              onClick={() => void set("cancelled")}
            >
              Cancel
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

/** Requests → Meeting Link tab: interviews the admin has scheduled for me. */
export function MeetingLinks() {
  const query = useMeetings();
  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6">
      <RequestsTabs active="meetings" />
      <section aria-labelledby="meetings" className="flex flex-col gap-4">
        <h2
          id="meetings"
          className="text-[22px] leading-[1.2] font-medium text-ink sm:text-[24px]"
        >
          Scheduled Meetings
        </h2>
        {query.isLoading ? (
          <p>Loading meetings…</p>
        ) : query.isError ? (
          <p role="alert" className="text-red-600">
            {getErrorMessage(query.error, "We couldn't load your meetings.")}
          </p>
        ) : !query.data?.length ? (
          <p className="rounded-[12px] bg-white p-6 text-[16px] text-[#6a6a6a]">
            No meetings yet. When you accept an interview, the team schedules it
            and the link appears here.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {query.data.map((m) => (
              <MeetingRow key={m._id} meeting={m} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
