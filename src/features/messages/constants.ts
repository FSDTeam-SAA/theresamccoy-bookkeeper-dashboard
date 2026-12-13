export const MESSAGES_HREF = "/dashboard/messages";
export const SUPPORT_ID = "support";
export const conversationHref = (id: string) => `${MESSAGES_HREF}/${id}`;

export const COMPOSER_PLACEHOLDER = "Type a message…";
export const MAX_LENGTH = 5000;

export const ICONS = {
  send: "/images/messages/send.svg",
  back: "/images/dashboard/arrow-up-line.svg",
} as const;

export const SUPPORT_AVATAR = "/images/messages/platform-support.png";

/** Messages per page returned by the API (`?before=` pages back). */
export const PAGE_SIZE = 50;
export const MAX_ATTACHMENTS = 5;
/** Matches the API's upload limit (50 MB). */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
