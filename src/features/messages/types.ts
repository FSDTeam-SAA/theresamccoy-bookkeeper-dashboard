/** API shapes (integration guide §3.8). */

export type ApiUserRef = {
  _id: string;
  firstName?: string;
  lastName?: string;
  profilePicture?: string;
};

export type ApiMessage = {
  _id: string;
  text: string;
  senderId: string | { _id: string };
  /** Support messages only. */
  fromAdmin?: boolean;
  readAt?: string;
  createdAt: string;
};

export type ApiInbox = {
  supportThread: { title: string; lastMessage: ApiMessage | null };
  engagements: {
    engagementId: string;
    projectTitle?: string;
    status: string;
    otherParty: ApiUserRef | string;
    lastMessage: ApiMessage | null;
  }[];
};

export type ApiUnread = { engagement: { _id: string }; unreadCount: number }[];

export type Message = { id: string; mine: boolean; text: string; at: string };

export type Conversation = {
  id: string;
  kind: "support" | "engagement";
  name: string;
  subtitle: string;
  picture?: string;
  unread: number;
  last?: { text: string; at: string; mine: boolean };
};
