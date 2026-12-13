import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { MentoringPage } from "@/features/mentoring/components/mentoring-page";

export const metadata: Metadata = { title: "Mentoring | Bookkeeper Dashboard" };

export default function MentoringRoute() {
  return (
    <>
      <DashboardHeader
        title="Mentoring"
        subtitle="Book one-on-one sessions with a mentor."
      />
      <MentoringPage />
    </>
  );
}
