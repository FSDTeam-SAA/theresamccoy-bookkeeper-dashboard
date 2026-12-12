export type ReviewCycle = "30_day" | "90_day" | "final";
export type DimensionKey =
  "communication" | "accuracy" | "timeliness" | "expertise";

export type ApiReview = {
  _id: string;
  rating: number;
  comment: string;
  cycle: ReviewCycle;
  ratings?: Partial<Record<DimensionKey, number>>;
  createdAt: string;
  reviewerId?: { firstName?: string; lastName?: string } | string;
  engagementId?: { projectTitle?: string } | string;
};

export type ReviewSummary = {
  averageRating: number;
  totalReviews: number;
  dimensions: Record<DimensionKey, number | null>;
};

export type DueReview = {
  engagementId: string;
  projectTitle?: string;
  cycle: ReviewCycle;
};
