/** `GET /dashboard/bookkeeper` (integration guide §3.1). */
export type BookkeeperOverview = {
  bookkeeperId: string | null;
  marketplaceStatus: "not_started" | "pending" | "approved" | "rejected";
  availability: string | null;
  vettingStatus: "not_started" | "pending" | "approved" | "rejected";
  assessmentScore: number | null;
  profileCompletion: {
    percentage: number;
    checklist: {
      workExperience: boolean;
      certifications: boolean;
      portfolioSamples: boolean;
      hourlyRateSet: boolean;
    };
  };
  trainingProgress: {
    enrolledCourses: number;
    completedCourses: number;
    totalLessons: number;
    completedLessons: number;
    remainingLessons: number;
    percentage: number;
  };
  assessments: {
    formId: string;
    title: string;
    status:
      | "not_started"
      | "draft"
      | "submitted"
      | "reviewed"
      | "approved"
      | "rejected";
    score: number | null;
  }[];
  activeProjectsCount: number;
  pendingRequestsCount: number;
};
