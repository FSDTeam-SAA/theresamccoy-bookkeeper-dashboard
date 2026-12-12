export const REQUESTS_HREF = "/dashboard/requests";
export const CONTRACTS_HREF = `${REQUESTS_HREF}/contracts`;
export const MEETINGS_HREF = `${REQUESTS_HREF}/meetings`;
export const contractHref = (id: string) => `${CONTRACTS_HREF}/${id}`;

export const REQUESTS_SUBTITLE =
  "Interview and contract requests from business owners.";
export const CONTRACT_DETAIL_SUBTITLE =
  "Your active marketplace engagements and project workspaces.";

export const ICONS = {
  avatar: "/images/interviews/client-avatar.svg",
  upload: "/images/interviews/upload-cloud.svg",
  file: "/images/interviews/file.svg",
  timelineDot: "/images/interviews/timeline-dot.svg",
} as const;
