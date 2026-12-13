import type { CourseAccent } from "./types";

export const COURSES_HREF = "/dashboard/courses";
export const COURSES_SUBTITLE = "Continue building your certification journey.";
export const SEARCH_PLACEHOLDER = "Search courses…";

export const courseHref = (slug: string) => `${COURSES_HREF}/${slug}`;
export const courseAssignmentsHref = (slug: string) =>
  `${courseHref(slug)}/assignments`;
export const courseResourcesHref = (slug: string) =>
  `${courseHref(slug)}/resources`;
export const assignmentHref = (slug: string, id: string) =>
  `${courseAssignmentsHref(slug)}/${id}`;
export const lessonHref = (slug: string, lessonId: string) =>
  `${courseHref(slug)}/lessons/${lessonId}`;

export const ICONS = {
  search: "/images/courses/search.svg",
  play: "/images/courses/play.svg",
  arrowOutline: "/images/courses/arrow-up-outline.svg",
  arrowLine: "/images/courses/arrow-up-line.svg",
  capCurrent: "/images/courses/cap-current.svg",
  certificate: "/images/courses/certificate-download.svg",
  playCircle: "/images/courses/play-circle.svg",
  book: "/images/courses/book.svg",
  resumePlay: "/images/courses/resume-play.svg",
  tick: "/images/courses/tick-circle.svg",
  caret: "/images/courses/caret-down.svg",
  moduleInProgress: "/images/courses/module-in-progress.svg",
  lessonCurrent: "/images/courses/lesson-current.svg",
  uploadLight: "/images/courses/upload-light.svg",
  uploadDropzone: "/images/courses/upload-dropzone.svg",
  file: "/images/courses/file.svg",
  download: "/images/courses/download.svg",
} as const;

export const ACCENTS: Record<
  CourseAccent,
  { border: string; tile: string; icon: string }
> = {
  blue: {
    border: "border-t-[#009cd5]",
    tile: "bg-[rgba(0,156,213,0.1)]",
    icon: "/images/courses/cap-blue.svg",
  },
  purple: {
    border: "border-t-[#8202be]",
    tile: "bg-[rgba(146,0,213,0.1)]",
    icon: "/images/courses/cap-purple.svg",
  },
  teal: {
    border: "border-t-[#02b8be]",
    tile: "bg-[rgba(2,184,190,0.1)]",
    icon: "/images/courses/cap-teal.svg",
  },
};

export const ACCENT_ORDER: CourseAccent[] = ["blue", "purple", "teal"];
export const accentFor = (index: number) =>
  ACCENT_ORDER[index % ACCENT_ORDER.length];

/** Mirrors the API's assignment whitelist (PDF, Word, Excel, CSV, text, images). */
export const UPLOAD_ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg";
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const CERTIFICATES_HREF = "/dashboard/certificates";

/** Paid-course checkout polls for the webhook-created enrolment. */
export const ENROLL_POLL_INTERVAL_MS = 2_000;
export const ENROLL_POLL_TIMEOUT_MS = 30_000;
