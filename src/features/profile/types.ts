import type { GeneratedCv } from "./cv-types";

export type PersonalInfo = {
  fullName: string;
  email: string;
  location: string;
  phone: string;
  bio: string;
};

export type Certificate = {
  id: string;
  title: string;
  /** Issuing body, shown under the title on the view page (not edited in the design). */
  issuer?: string;
  year: string;
  /** Uploaded certificate PDF (kept as-is when the row is saved). */
  documentUrl?: string;
};

export type PortfolioItem = {
  id: string;
  title: string;
  description: string;
  department: string;
  /** Name of the PDF, shown in the form (from the saved URL or a new choice). */
  fileName?: string;
  /** Saved PDF on the server. */
  fileUrl?: string;
  /** A newly chosen PDF, uploaded on save (form state only). */
  file?: File;
};

export type OtherDetails = {
  hourlyRate: number;
  projectsDone: number;
  experienceYears: number;
  languages: string;
  availability: string;
};

export type Profile = {
  /** AI-generated CV, once generated (see `cv-types.ts`). */
  cv?: GeneratedCv;
  cvGeneratedAt?: string;
  headline: string;
  availableNow: boolean;
  /** Uploaded profile photo; empty when none (initials are shown instead). */
  photoUrl: string;
  resumeUrl?: string;
  /** Review state of the marketplace profile. */
  status?: "pending" | "approved" | "rejected";
  personal: PersonalInfo;
  skills: string[];
  certificates: Certificate[];
  portfolio: PortfolioItem[];
  other: OtherDetails;
};
