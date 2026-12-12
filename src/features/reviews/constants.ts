export const REVIEWS_TITLE = "Reviews";
export const REVIEWS_SUBTITLE = "See reviews of the projects you have done";

export const CYCLE_LABEL = {
  "30_day": "30-day check-in",
  "90_day": "90-day check-in",
  final: "Final review",
} as const;

export const DIMENSIONS = [
  { key: "communication", label: "Communication" },
  { key: "accuracy", label: "Accuracy" },
  { key: "timeliness", label: "Timeliness" },
  { key: "expertise", label: "Expertise" },
] as const;
