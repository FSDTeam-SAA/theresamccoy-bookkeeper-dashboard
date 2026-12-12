/** The AI service's CV document (the backend's `AiCvDocument`). */
export type CvExperienceItem = {
  heading: string;
  period: string;
  description: string;
};

export type GeneratedCv = {
  name?: string;
  headline?: string;
  chips?: string[];
  summary?: string;
  coreCompetencies?: string[];
  assessment?: { highlights?: string[]; note?: string };
  industriesServed?: string[];
  experience?: CvExperienceItem[];
  ownWords?: { quote?: string; context?: string };
  education?: string;
};

/** Sections the AI can rewrite (`POST /bookkeeper/profile/me/cv/refine`). */
export const CV_SCOPES = [
  { value: "full", label: "Entire CV" },
  { value: "headline", label: "Headline" },
  { value: "chips", label: "Highlights" },
  { value: "summary", label: "Summary" },
  { value: "coreCompetencies", label: "Core competencies" },
  { value: "assessment", label: "Assessment" },
  { value: "industriesServed", label: "Industries served" },
  { value: "experience", label: "Experience" },
  { value: "ownWords", label: "In your own words" },
  { value: "education", label: "Education" },
] as const;
export type CvScope = (typeof CV_SCOPES)[number]["value"];

export const MAX_REFINE_INSTRUCTION = 2000;
