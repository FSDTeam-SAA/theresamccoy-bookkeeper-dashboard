/**
 * Translates between the API's bookkeeper profile and the shapes the profile
 * screens use. Pure functions, so every rule is unit-tested.
 */
import type { BookkeeperProfile, CurrentUser } from "@/types/domain";
import type { GeneratedCv } from "./cv-types";
import type {
  Certificate,
  OtherDetails,
  PersonalInfo,
  PortfolioItem,
  Profile,
} from "./types";

let counter = 0;
/** Stable-enough ids for form rows (never sent to the API). */
export const rowId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(counter += 1)}`;

/** "Sarah Mei Chen" → first "Sarah", last "Mei Chen". One word → last "". */
export function splitName(fullName: string) {
  const [first = "", ...rest] = fullName.trim().split(/\s+/);
  return { firstName: first, lastName: rest.join(" ") };
}

/** "Sydney, Australia" → city "Sydney", state "Australia" (split at the last comma). */
export function splitLocation(location: string) {
  const text = location.trim();
  const at = text.lastIndexOf(",");
  if (at === -1) return { city: text, state: undefined };
  return {
    city: text.slice(0, at).trim(),
    state: text.slice(at + 1).trim() || undefined,
  };
}

const NOT_AVAILABLE = /(not available|unavailable|busy|booked)/i;
export const isAvailableNow = (availability?: string) =>
  Boolean(availability?.trim()) && !NOT_AVAILABLE.test(availability ?? "");

const fileNameFromUrl = (url?: string) => {
  if (!url) return undefined;
  try {
    return (
      decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "") ||
      undefined
    );
  } catch {
    return undefined;
  }
};

/* ------------------------------ API → UI ------------------------------ */

export function apiToProfile(
  api: BookkeeperProfile,
  user?: CurrentUser,
): Profile {
  const personal: PersonalInfo = {
    fullName:
      [api.firstName ?? user?.firstName, api.lastName ?? user?.lastName]
        .filter(Boolean)
        .join(" ") || "",
    email: user?.email ?? api.email ?? "",
    location: [api.city, api.state].filter(Boolean).join(", "),
    phone: api.phoneNumber ?? user?.phoneNumber ?? "",
    bio: api.professionalBio ?? "",
  };
  const other: OtherDetails = {
    hourlyRate: api.hourlyRate ?? 0,
    projectsDone: api.projectsCompleted ?? 0,
    experienceYears: api.yearsOfExperience ?? 0,
    languages: (api.languages ?? []).join(", "),
    availability: api.availability ?? "",
  };
  return {
    headline: api.professionalTitle ?? api.profileTagline ?? "",
    availableNow: isAvailableNow(api.availability),
    photoUrl: api.profilePicture ?? user?.profilePicture ?? "",
    resumeUrl: api.uploadResume || undefined,
    cv: (api.generatedCv as GeneratedCv | null | undefined) ?? undefined,
    cvGeneratedAt: api.cvGeneratedAt,
    status: api.status,
    personal,
    skills: api.skills ?? [],
    certificates: (api.certifications ?? []).map((c, i): Certificate => ({
      id: `cert-${i}`,
      title: c.title,
      issuer: c.issuer,
      year: c.year ? String(c.year) : "",
      documentUrl: c.documentUrl,
    })),
    portfolio: (api.portfolio ?? []).map((p, i): PortfolioItem => ({
      id: `portfolio-${i}`,
      title: p.title,
      description: p.description ?? "",
      department: p.department ?? "",
      fileUrl: p.fileUrl,
      fileName: fileNameFromUrl(p.fileUrl),
    })),
    other,
  };
}

/* ------------------------------ UI → API ------------------------------ */

/**
 * Email is intentionally not sent: the API would change the sign-in email
 * without re-verification. It is shown read-only instead.
 */
export function personalToFields(v: Omit<PersonalInfo, "email">) {
  const { firstName, lastName } = splitName(v.fullName);
  const { city, state } = splitLocation(v.location);
  return {
    firstName,
    lastName,
    city,
    state,
    phoneNumber: v.phone.trim(),
    professionalBio: v.bio.trim(),
  };
}

export function certificatesToFields(rows: Certificate[]) {
  return {
    certifications: rows
      .filter((r) => r.title.trim())
      .map((r) => ({
        title: r.title.trim(),
        ...(r.issuer ? { issuer: r.issuer } : {}),
        year: Number(r.year),
        ...(r.documentUrl ? { documentUrl: r.documentUrl } : {}),
      })),
  };
}

/** Portfolio items plus the new PDFs, each routed to its item by `uploadIndex`. */
export function portfolioToFields(rows: PortfolioItem[]) {
  const files: File[] = [];
  const portfolio = rows
    .filter((r) => r.title.trim())
    .map((r) => {
      const item: Record<string, unknown> = {
        title: r.title.trim(),
        description: r.description.trim(),
        department: r.department.trim(),
      };
      if (r.file) {
        item.uploadIndex = files.length;
        files.push(r.file);
      } else if (r.fileUrl) item.fileUrl = r.fileUrl;
      return item;
    });
  return { fields: { portfolio }, files };
}

export function otherToFields(v: {
  hourlyRate: number;
  projectsDone: number;
  experienceYears: number;
  languages: string;
  availability: string;
}) {
  return {
    hourlyRate: v.hourlyRate,
    projectsCompleted: v.projectsDone,
    yearsOfExperience: v.experienceYears,
    languages: v.languages
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean),
    availability: v.availability.trim(),
  };
}
