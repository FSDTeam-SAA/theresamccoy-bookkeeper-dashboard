import { formatDate } from "@/lib/format";
import type { AttemptPolicy } from "./types";

const ISO_DATE =
  /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?/g;

/** "Dec 20, 2026 at 3:00 PM" in the browser's time zone. */
export const formatDateTime = (value: string) =>
  formatDate(value, "MMM d, yyyy 'at' h:mm a");

/** Rewrites ISO timestamps in a server message as readable local dates. */
export const humanizeDates = (message: string) =>
  message.replace(ISO_DATE, (iso) => {
    const readable = formatDateTime(iso);
    return readable === "—" ? iso : readable;
  });

/** "Attempt 2 of 3", or "Attempt 2" when the limit is unknown. */
export const attemptLabel = (attempt: number, maxAttempts?: number) =>
  maxAttempts ? `Attempt ${attempt} of ${maxAttempts}` : `Attempt ${attempt}`;

/** Why another attempt can or can't start, from the server's retake policy. */
export function retakeMessage(policy: AttemptPolicy): {
  canRetake: boolean;
  message: string;
} {
  if (policy.passed)
    return {
      canRetake: false,
      message: "You've passed this assessment — no retake is needed.",
    };
  if (policy.attemptsLeft <= 0)
    return {
      canRetake: false,
      message: `You've used all ${policy.maxAttempts} attempts for this assessment.`,
    };
  const left = `${policy.attemptsLeft} ${policy.attemptsLeft === 1 ? "attempt" : "attempts"} left`;
  if (policy.retakeAvailableAt)
    return {
      canRetake: false,
      message: `Retake available on ${formatDateTime(policy.retakeAvailableAt)} (${left}).`,
    };
  return {
    canRetake: true,
    message: `You can retake this assessment (${left}).`,
  };
}
