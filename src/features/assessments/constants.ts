export const ASSESSMENTS_HUB_HREF = "/dashboard/application";
export const assessmentHref = (formId: string) =>
  `${ASSESSMENTS_HUB_HREF}/assessments/${formId}`;

export const APPLICATION_SUBTITLE =
  "Complete assessments to verify your skills and advance your platform tier.";

/** Longest written answer the scorer reads (the API truncates beyond this). */
export const MAX_WRITTEN_ANSWER = 20_000;

/** Percentiles over fewer peers than this are too noisy to show. */
export const MIN_BENCHMARK_PEERS = 5;

export const INTEGRITY_NOTICE =
  "This assessment records when you leave the page, copy or paste, for review by our team.";
