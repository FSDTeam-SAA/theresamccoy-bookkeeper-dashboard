/** API shapes (integration guide §3.7). Requests/meetings use profile ids; engagements use user ids. */

export type DetailRow = { label: string; value: string };

/** What a request/contract card displays. */
export type BusinessRequest = {
  id: string;
  company: string;
  received: string;
  project: string;
  value: string;
  deadline: string;
};

export type ApiRequest = {
  _id: string;
  status: "pending" | "accepted" | "rejected";
  projectTitle?: string;
  projectValue?: number;
  deadline?: string;
  note?: string;
  createdAt: string;
  businessId?: { businessName?: string; fullName?: string } | string;
};

export type ApiMeeting = {
  _id: string;
  date: string;
  time: string;
  meetingLink: string;
  status: "pending" | "scheduled" | "completed" | "cancelled";
  meetingNote?: string;
  requestId?: { projectTitle?: string } | string;
  businessId?: { businessName?: string; fullName?: string } | string;
};

export type EngagementStatus =
  | "contacted"
  | "bookkeeper_signed"
  | "awaiting_payment"
  | "active"
  | "completed"
  | "cancelled";

export type ApiEngagement = {
  _id: string;
  status: EngagementStatus;
  paymentStatus: "unpaid" | "paid";
  projectTitle?: string;
  projectDetails: string;
  contractText?: string;
  projectValueCents?: number;
  deadline?: string;
  createdAt: string;
  bookkeeperSignedAt?: string;
  businessSignedAt?: string;
  declineReason?: string;
  businessId?: { firstName?: string; lastName?: string } | string;
  scopeSummary: { title: string; status: string }[];
  projectFiles: { name: string; url: string }[];
  timeline: { title: string; date?: string; completed?: boolean }[];
  milestones?: ApiMilestone[];
};

export type ApiMilestone = {
  _id: string;
  title: string;
  description?: string;
  dueDate?: string;
  status: "pending" | "in_progress" | "done";
  completedAt?: string;
};
