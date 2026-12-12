// Shapes returned by the NestJS backend (theresamccoy_backend_nestjs).
// Contact fields (email, phone, address, ...) are redacted by the API unless
// the caller owns the record or a paid engagement unlocked them, so they are
// always optional here. Feature-specific shapes live in features/<x>/types.ts.

export type Id = string;

/** A populated `User` reference (`firstName lastName profilePicture`). */
export type UserRef = {
  _id: Id;
  firstName?: string;
  lastName?: string;
  profilePicture?: string;
  role?: string;
  email?: string;
};

export type CurrentUser = UserRef & {
  email?: string;
  phoneNumber?: string;
  address?: string;
  role: string;
  status?: "active" | "suspended";
  createdAt?: string;
};

export type BookkeeperStatus = "pending" | "approved" | "rejected";

export type Certification = {
  title: string;
  issuer?: string;
  year?: number;
  documentUrl?: string;
};

export type PortfolioItem = {
  title: string;
  description?: string;
  department?: string;
  fileUrl?: string;
};

export type WorkHistoryItem = {
  title: string;
  industry?: string;
  employmentType?: string;
  workMode?: string;
  startYear?: number;
  endYear?: number;
  isCurrent?: boolean;
  description?: string;
};

/**
 * The signed-in bookkeeper's own profile (GET /bookkeeper/profile/me).
 * Own-record reads include contact fields. Fields keep the API's spellings
 * (see features/onboarding/mappers.ts for the wizard's misspelled DTO names).
 */
export type BookkeeperProfile = {
  _id: Id;
  userId: Id;
  status: BookkeeperStatus;
  /** `draft` until the application is submitted. */
  applicationStatus?: "draft" | "submitted";
  applicationSubmittedAt?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  linkedInProfile?: string;
  profilePicture?: string;
  professionalTitle?: string;
  profileTagline?: string;
  professionalBio?: string;
  education?: string;
  lastEducationalQualification?: string;
  educationalQualification?: string;
  industryExperience?: string;
  languages?: string[];
  skills?: string[];
  specializations?: string[];
  certifications?: Certification[];
  portfolio?: PortfolioItem[];
  workHistory?: WorkHistoryItem[];
  assessmentHighlights?: string[];
  ownWordsQuote?: string;
  ownWordsContext?: string;
  hourlyRate?: number;
  projectsCompleted?: number;
  yearsOfExperience?: number;
  availability?: string;
  uploadResume?: string;
  uploadCoverLetter?: string;
  // Application wizard fields. Names keep the API's spellings (e.g.
  // `resentEmployer`, `quiceBooksOnline`); they are translated only in
  // features/onboarding/mappers.ts.
  experience?: string;
  highestBookkeeperCredential?: string;
  resentEmployer?: string;
  bookkeeperBackground?: string;
  quiceBooksOnline?: string;
  quickBooksDesktop?: string;
  xero?: string;
  freshBooks?: string;
  waveAccounting?: string;
  excelSheets?: string;
  billMemo?: string;
  gusto?: string;
  aiTools?: string;
  bookkeepingselect?: string[];
  specialyTrackInterest?: string;
  workArrangement?: string;
  engagmentType?: string;
  availabilityDays?: string[];
  hourRateRange?: string;
  mountlyInterest?: string;
  referralSourse?: string;
  referralName?: string;
  additionalNote?: string;
  generatedCv?: Record<string, unknown> | null;
  cvGeneratedAt?: string;
  createdAt?: string;
};
