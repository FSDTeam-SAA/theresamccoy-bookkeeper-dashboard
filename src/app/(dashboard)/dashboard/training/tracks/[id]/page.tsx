import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { TRACKS_HREF } from "@/features/tracks/constants";
import { TrackDetailView } from "@/features/tracks/components/track-detail";

export const metadata: Metadata = {
  title: "Track | Bookkeeper Dashboard",
};

export default async function TrackPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <DashboardHeader back={{ href: TRACKS_HREF, label: "Back to Tracks" }} />
      <TrackDetailView id={id} />
    </>
  );
}
