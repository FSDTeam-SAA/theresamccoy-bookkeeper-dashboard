import type { BookkeeperOverview } from "./types";

type Assessment = BookkeeperOverview["assessments"][number];

export const MARKETPLACE_BANNER: Record<
  BookkeeperOverview["marketplaceStatus"],
  { title: string; hint: string }
> = {
  approved: {
    title: "Verified Bookkeeper",
    hint: "Your profile is live in the marketplace.",
  },
  pending: {
    title: "Application under review",
    hint: "We’ll notify you as soon as it’s decided.",
  },
  rejected: {
    title: "Application not approved",
    hint: "Update your application and re-apply.",
  },
  not_started: {
    title: "Application not started",
    hint: "Finish your application to join the marketplace.",
  },
};

export const VETTING_LABEL: Record<
  BookkeeperOverview["vettingStatus"],
  { text: string; dot: string }
> = {
  approved: { text: "Profile Approved", dot: "#10b981" },
  pending: { text: "Under Review", dot: "#f59e0b" },
  rejected: { text: "Not Approved", dot: "#ef4444" },
  not_started: { text: "Not Started", dot: "#94a3b8" },
};

export const CHECKLIST_LABELS = [
  ["workExperience", "Work experience"],
  ["certifications", "Certifications"],
  ["portfolioSamples", "Portfolio samples"],
  ["hourlyRateSet", "Hourly rate set"],
] as const;

export function assessmentView(a: Assessment): {
  label: "Not Started" | "In Progress" | "Submitted" | "Approved";
  progress: number;
} {
  switch (a.status) {
    case "not_started":
      return { label: "Not Started", progress: 0 };
    case "draft":
      return { label: "In Progress", progress: 50 };
    case "approved":
      return { label: "Approved", progress: 100 };
    default:
      return { label: "Submitted", progress: 100 };
  }
}

/** The assessment to resume or start next, if any. */
export const nextAssessment = (list: Assessment[]) =>
  list.find((a) => a.status === "draft") ??
  list.find((a) => a.status === "not_started");
