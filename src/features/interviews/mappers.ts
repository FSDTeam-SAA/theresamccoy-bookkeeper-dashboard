import {
  formatCents,
  formatCurrency,
  formatDate,
  fullName,
  timeAgo,
} from "@/lib/format";
import type {
  ApiEngagement,
  ApiMeeting,
  ApiRequest,
  BusinessRequest,
  EngagementStatus,
} from "./types";

const businessLabel = (b: ApiRequest["businessId"]) =>
  typeof b === "object" && b
    ? b.businessName || b.fullName || "Business owner"
    : "Business owner";

export function requestToCard(r: ApiRequest): BusinessRequest {
  return {
    id: r._id,
    company: businessLabel(r.businessId),
    received: `Interview request ${timeAgo(r.createdAt)}`,
    project: r.projectTitle || "Untitled project",
    value: r.projectValue != null ? formatCurrency(r.projectValue) : "—",
    deadline: r.deadline ? formatDate(r.deadline) : "—",
  };
}

export const meetingCompany = (m: ApiMeeting) => businessLabel(m.businessId);
export const meetingProject = (m: ApiMeeting) =>
  typeof m.requestId === "object" && m.requestId
    ? m.requestId.projectTitle || "Interview"
    : "Interview";

export const engagementClient = (e: ApiEngagement) =>
  typeof e.businessId === "object" && e.businessId
    ? fullName(e.businessId, "Business owner")
    : "Business owner";

export function engagementToCard(e: ApiEngagement): BusinessRequest {
  return {
    id: e._id,
    company: engagementClient(e),
    received: `Contract sent ${timeAgo(e.createdAt)}`,
    project: e.projectTitle || "Untitled project",
    value: formatCents(e.projectValueCents),
    deadline: e.deadline ? formatDate(e.deadline) : "—",
  };
}

export const ENGAGEMENT_STATUS: Record<
  EngagementStatus,
  { label: string; tone: "success" | "warning" | "neutral" | "danger" }
> = {
  contacted: { label: "Awaiting your signature", tone: "warning" },
  bookkeeper_signed: { label: "Awaiting business signature", tone: "neutral" },
  awaiting_payment: { label: "Awaiting payment", tone: "neutral" },
  active: { label: "Active", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};
