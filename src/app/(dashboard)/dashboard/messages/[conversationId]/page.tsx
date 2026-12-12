import type { Metadata } from "next";
import { Inbox } from "@/features/messages/components/inbox";

export const metadata: Metadata = { title: "Messages | Bookkeeper Dashboard" };

/** `conversationId` is `support` or an engagement id. */
export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  return <Inbox conversationId={conversationId} />;
}
