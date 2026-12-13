/** `GET /certificate` (bookkeeper view) — populated refs. */
export type Certificate = {
  _id: string;
  title: string;
  certificateID: string;
  issueDate: string;
  grade?: string;
  /** Absent = never expires. */
  expiresAt?: string | null;
  renewedAt?: string | null;
  certificateUrl?: string;
  bookkeeperId: { firstName?: string; lastName?: string };
  courseId: { _id?: string; name?: string; instructor?: string } | null;
};

export type Badge = {
  key: string;
  name: string;
  kind: "course" | "milestone";
  earnedAt: string;
};
