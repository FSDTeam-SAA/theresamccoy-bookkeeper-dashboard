/** `/mentoring` session (learning-and-billing contract). */
export type MentoringSession = {
  _id: string;
  mentorName: string;
  startsAt: string;
  durationMinutes: number;
  topic?: string;
  /** Only present on `GET /mentoring/me`. */
  meetingLink?: string;
  status: "open" | "booked" | "completed" | "cancelled";
  bookedBy?: string;
  bookedAt?: string;
  notes?: string;
};
