import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { MeetingLinks } from "@/features/interviews/components/meeting-links";
import { REQUESTS_SUBTITLE } from "@/features/interviews/constants";

export const metadata: Metadata = {
  title: "Meeting Links | Bookkeeper Dashboard",
};

export default function MeetingsPage() {
  return (
    <>
      <DashboardHeader title="Meeting Link" subtitle={REQUESTS_SUBTITLE} />
      <MeetingLinks />
    </>
  );
}
