import type { BookkeeperProfile } from "@/types/domain";
import type {
  ApplicationFilters,
  ApplicationStatus,
  BookkeeperApplication,
  PageToken,
} from "./types";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
});

/** "Aug 08, 2026" */
export function formatSubmittedDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

/** "6 Years", "1 Year", "5.5 Years" */
export function formatExperience(years: string) {
  const n = Number(years);
  return `${n} ${n === 1 ? "Year" : "Years"}`;
}

/** API review status → the label shown in the table. */
const STATUS_LABEL: Record<BookkeeperProfile["status"], ApplicationStatus> = {
  pending: "Under Review",
  approved: "Approved",
  rejected: "Rejected",
};

/** "APP-04821": a stable, readable reference derived from the profile id. */
export function applicationCode(profileId: string) {
  const n = Number.parseInt(profileId.slice(-6), 16) % 100000;
  return `APP-${String(Number.isNaN(n) ? 0 : n).padStart(5, "0")}`;
}

/**
 * A bookkeeper has exactly one application: their profile. It appears in the
 * table only once it has been submitted (a draft is not an application yet).
 */
export function profileToApplication(
  profile: BookkeeperProfile | null | undefined,
): BookkeeperApplication | null {
  if (!profile || profile.applicationStatus !== "submitted") return null;
  const specializations = profile.specializations?.length
    ? profile.specializations
    : (profile.skills ?? []);
  return {
    id: applicationCode(profile._id),
    submittedAt: profile.applicationSubmittedAt ?? profile.createdAt ?? "",
    professionalTitle:
      profile.professionalTitle ||
      (profile.highestBookkeeperCredential &&
      profile.highestBookkeeperCredential !== "None"
        ? profile.highestBookkeeperCredential
        : "Bookkeeper"),
    experience:
      profile.yearsOfExperience != null
        ? formatExperience(String(profile.yearsOfExperience))
        : (profile.experience ?? "—"),
    specializations,
    status: STATUS_LABEL[profile.status] ?? "Under Review",
    resumeUrl: profile.uploadResume || undefined,
  };
}

export function filterApplications(
  applications: BookkeeperApplication[],
  { query, status, specialization }: ApplicationFilters,
) {
  const needle = query.trim().toLowerCase();
  return applications.filter((app) => {
    if (status !== "all" && app.status !== status) return false;
    if (
      specialization !== "all" &&
      !app.specializations.includes(specialization)
    ) {
      return false;
    }
    if (!needle) return true;
    return [app.id, app.professionalTitle, ...app.specializations].some(
      (field) => field.toLowerCase().includes(needle),
    );
  });
}

export function collectSpecializations(applications: BookkeeperApplication[]) {
  return Array.from(
    new Set(applications.flatMap((app) => app.specializations)),
  ).sort((a, b) => a.localeCompare(b));
}

/** Page buttons with ellipses, e.g. page 1 of 8 → 1 2 3 … 8. */
export function getPageTokens(current: number, total: number): PageToken[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3].forEach((p) => pages.add(p));
  if (current >= total - 2) [total - 1, total - 2].forEach((p) => pages.add(p));
  const sorted = [...pages]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);

  const tokens: PageToken[] = [];
  sorted.forEach((page, index) => {
    const prev = sorted[index - 1];
    if (prev !== undefined && page - prev === 2) tokens.push(prev + 1);
    else if (prev !== undefined && page - prev > 2) {
      tokens.push(page === total ? "ellipsis-end" : "ellipsis-start");
    }
    tokens.push(page);
  });
  return tokens;
}
