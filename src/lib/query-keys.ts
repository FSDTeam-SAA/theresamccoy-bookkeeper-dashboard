import type { ListParams } from "@/lib/http";

/** One place for TanStack Query keys so mutations can invalidate precisely. */
export const queryKeys = {
  currentUser: ["user", "profile"] as const,
  bookkeeperProfile: ["bookkeeper", "profile"] as const,
  notificationsAll: ["notifications"] as const,
  notifications: ["notifications", "list"] as const,
  notificationsUnread: ["notifications", "unread"] as const,
  // Feature keys are added here as each feature is wired (Phase 4).
  list: (scope: string, params: ListParams = {}) => [scope, params] as const,
};
