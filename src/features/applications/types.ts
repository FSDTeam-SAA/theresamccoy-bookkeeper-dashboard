export type ApplicationStatus =
  "Submitted" | "Under Review" | "Approved" | "Rejected";

/** One row of the applications table, derived from the bookkeeper's profile. */
export type BookkeeperApplication = {
  id: string;
  submittedAt: string; // ISO date
  professionalTitle: string;
  experience: string; // e.g. "5 Years"
  specializations: string[];
  status: ApplicationStatus;
  /** URL of the uploaded resume, when there is one. */
  resumeUrl?: string;
};

export type CertificationRow = {
  title: string;
  year: string;
  document?: File;
};

export type ApplicationFilters = {
  query: string;
  status: ApplicationStatus | "all";
  specialization: string | "all";
};

export type PageToken = number | "ellipsis-start" | "ellipsis-end";
