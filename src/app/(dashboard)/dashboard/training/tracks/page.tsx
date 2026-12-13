import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { TracksList } from "@/features/tracks/components/tracks-list";

export const metadata: Metadata = {
  title: "Specialization Tracks | Bookkeeper Dashboard",
};

export default function TracksPage() {
  return (
    <>
      <DashboardHeader
        title="Specialization Tracks"
        subtitle="Complete a series of courses to earn a track credential."
      />
      <TracksList />
    </>
  );
}
