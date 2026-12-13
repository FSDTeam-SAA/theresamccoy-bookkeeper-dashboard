/** Shapes returned by `/track/me` (learning-and-billing contract). */

export type TrackProgress = {
  steps?: unknown[];
  completedCourses: number;
  totalCourses: number;
  /** An assessment (capstone) must still be approved. */
  capstonePending: boolean;
  percentage: number;
  complete: boolean;
};

export type Track = {
  _id: string;
  name: string;
  description?: string;
  photo?: string;
  capstoneFormId?: string | null;
  progress: TrackProgress;
  completed: boolean;
  certificateID?: string | null;
  completedAt?: string | null;
};

export type TrackCertificateState = null | "valid" | "expiring" | "expired";

export type TrackCourseStep = {
  courseId: string;
  certificate: TrackCertificateState;
  done: boolean;
  course: {
    name: string;
    description?: string;
    level: string;
    price: number;
    photo?: string;
    instructor?: string;
  };
};

export type TrackDetail = Track & { courses: TrackCourseStep[] };
