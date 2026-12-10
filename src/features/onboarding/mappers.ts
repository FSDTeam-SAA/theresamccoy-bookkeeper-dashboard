/**
 * Translates the wizard's friendly draft to and from the API's DTOs.
 *
 * This is the ONLY place the API's misspelled field names appear
 * (`resentEmployer`, `quiceBooksOnline`, `billMemo`, `specialyTrackInterest`,
 * `engagmentType`, `mountlyInterest`, `referralSourse`). Keep them exactly as
 * the backend spells them: the validation pipe silently drops unknown fields.
 */
import type { BookkeeperProfile } from "@/types/domain";
import {
  APPLY_STEPS,
  SOFTWARE,
  YEARS_OF_EXPERIENCE,
  type ApplyStepKey,
} from "./constants";
import {
  EMPTY_DRAFT,
  type ApplyDraft,
  type AvailabilityValues,
  type ExperienceValues,
  type PersonalValues,
  type SkillsValues,
} from "./schema";

/** Software row label → API field. */
const SOFTWARE_FIELDS: Record<(typeof SOFTWARE)[number], keyof BookkeeperProfile> = {
  "QuickBooks Online": "quiceBooksOnline",
  "QuickBooks Desktop": "quickBooksDesktop",
  Xero: "xero",
  FreshBooks: "freshBooks",
  "Wave Accounting": "waveAccounting",
  "Microsoft Excel / Google Sheets": "excelSheets",
  "Bill.com / Melio (A/P automation)": "billMemo",
  "Gusto / ADP (Payroll)": "gusto",
  "AI tools (Intuit Assist, Vic.ai, etc.)": "aiTools",
};

/**
 * The API treats "None" as "not used" (marketplace filters and matching skip
 * it); the wizard's wording is "Not used".
 */
const NOT_USED_UI = "Not used";
const NOT_USED_API = "None";

/** Lower bound of the selected range, for the numeric `yearsOfExperience`. */
const YEARS_NUMERIC: Record<(typeof YEARS_OF_EXPERIENCE)[number], number> = {
  "Less than 1 year": 0,
  "1–2 years": 1,
  "3–5 years": 3,
  "5+ years": 5,
};

const LIST_SEPARATOR = ", ";
const TRACK_SEPARATOR = "; ";

const blankToUndefined = (value: string) => (value.trim() ? value.trim() : undefined);
const splitList = (value: string | undefined, separator: string) =>
  value
    ? value
        .split(separator)
        .map((part) => part.trim())
        .filter(Boolean)
    : [];

/* ------------------------------ draft → API ------------------------------ */

export function personalToDto(v: PersonalValues) {
  return {
    firstName: v.firstName,
    lastName: v.lastName,
    email: blankToUndefined(v.email),
    phoneNumber: blankToUndefined(v.phone),
    city: v.city,
    state: v.state,
    zipCode: blankToUndefined(v.zip),
    linkedInProfile: blankToUndefined(v.linkedin),
  };
}

export function experienceToDto(v: ExperienceValues) {
  return {
    experience: blankToUndefined(v.yearsExperience),
    highestBookkeeperCredential: blankToUndefined(v.credential),
    resentEmployer: blankToUndefined(v.employer),
    industryExperience: v.industries.join(LIST_SEPARATOR),
    bookkeeperBackground: blankToUndefined(v.summary),
  };
}

/** Fields the submit rule needs, saved through `PATCH /bookkeeper/profile/me`. */
export function experienceToProfileExtras(v: ExperienceValues) {
  const years = YEARS_NUMERIC[v.yearsExperience as keyof typeof YEARS_NUMERIC];
  return {
    yearsOfExperience: years,
    educationalQualification: v.education,
  };
}

export function skillsToDto(v: SkillsValues) {
  const dto: Record<string, unknown> = {
    bookkeepingselect: v.coreSkills,
    specialyTrackInterest: v.tracks.join(TRACK_SEPARATOR),
  };
  for (const label of SOFTWARE) {
    const level = v.software[label];
    if (level) dto[SOFTWARE_FIELDS[label]] = level === NOT_USED_UI ? NOT_USED_API : level;
  }
  return dto;
}

/** The submit rule requires `skills`; the core skills the user picked are it. */
export function skillsToProfileExtras(v: SkillsValues) {
  return { skills: v.coreSkills };
}

export function availabilityToDto(v: AvailabilityValues) {
  return {
    workArrangement: v.workArrangement,
    engagmentType: v.engagementType,
    availabilityDays: v.days,
    hourRateRange: v.hourlyRate,
    mountlyInterest: blankToUndefined(v.retainerInterest),
    referralSourse: blankToUndefined(v.referralSource),
    referralName: blankToUndefined(v.referralName),
    additionalNote: blankToUndefined(v.notes),
  };
}

/* ------------------------------ API → draft ------------------------------ */

const fileNameFromUrl = (url?: string) => {
  if (!url) return "";
  try {
    const name = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
    return name || "Resume";
  } catch {
    return "Resume";
  }
};

/** Rebuilds the wizard draft from a saved profile (resume after a reload). */
export function profileToDraft(profile: BookkeeperProfile | null | undefined): ApplyDraft {
  if (!profile) return (JSON.parse(JSON.stringify(EMPTY_DRAFT)) as ApplyDraft);
  const software: Record<string, string> = {};
  for (const label of SOFTWARE) {
    const value = profile[SOFTWARE_FIELDS[label]];
    if (typeof value === "string" && value)
      software[label] = value === NOT_USED_API ? NOT_USED_UI : value;
  }
  return {
    personal: {
      firstName: profile.firstName ?? "",
      lastName: profile.lastName ?? "",
      email: profile.email ?? "",
      phone: profile.phoneNumber ?? "",
      city: profile.city ?? "",
      state: profile.state ?? "",
      zip: profile.zipCode ?? "",
      linkedin: profile.linkedInProfile ?? "",
    },
    experience: {
      yearsExperience: profile.experience ?? "",
      credential: profile.highestBookkeeperCredential ?? "",
      education: profile.educationalQualification ?? "",
      employer: profile.resentEmployer ?? "",
      industries: splitList(profile.industryExperience, LIST_SEPARATOR),
      summary: profile.bookkeeperBackground ?? "",
    },
    skills: {
      software,
      coreSkills: profile.bookkeepingselect ?? [],
      tracks: splitList(profile.specialyTrackInterest, TRACK_SEPARATOR),
    },
    assessment: {
      // Taking the assessment is tracked by the assessments feature, not here.
      assessmentCompleted: false,
      resumeFileName: fileNameFromUrl(profile.uploadResume),
    },
    availability: {
      workArrangement: profile.workArrangement ?? "",
      engagementType: profile.engagmentType ?? "",
      days: profile.availabilityDays ?? [],
      hourlyRate: profile.hourRateRange ?? "",
      retainerInterest: profile.mountlyInterest ?? "",
      referralSource: profile.referralSourse ?? "",
      referralName: profile.referralName ?? "",
      notes: profile.additionalNote ?? "",
      // Confirmations are re-given at submission, never pre-checked.
      confirmAccuracy: false,
      confirmContact: false,
      confirmTerms: false,
    },
  };
}

/** Which steps already hold saved data on the server. */
export function completedSteps(
  profile: BookkeeperProfile | null | undefined,
): Record<ApplyStepKey, boolean> {
  const filled = (...values: unknown[]) =>
    values.some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v)));
  return {
    personal: Boolean(profile?.firstName && profile?.city && profile?.state),
    experience: filled(profile?.industryExperience),
    skills: filled(
      profile?.bookkeepingselect,
      ...SOFTWARE.map((label) => profile?.[SOFTWARE_FIELDS[label]]),
    ),
    assessment: filled(profile?.uploadResume),
    availability: filled(profile?.workArrangement, profile?.hourRateRange),
  };
}

/** Index of the first step that still needs data (the last step if all done). */
export function firstIncompleteStep(profile: BookkeeperProfile | null | undefined) {
  const done = completedSteps(profile);
  const index = APPLY_STEPS.findIndex((step) => !done[step.key]);
  return index === -1 ? APPLY_STEPS.length - 1 : index;
}
