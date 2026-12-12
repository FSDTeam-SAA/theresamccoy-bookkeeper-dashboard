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
