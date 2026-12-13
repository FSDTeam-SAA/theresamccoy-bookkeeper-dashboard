/** Shapes returned by the `/course/*` endpoints (integration guide §3.5). */

export type CourseAccent = "blue" | "purple" | "teal";

export type ApiQuiz = { _id: string; question: string; options: string[] };

export type ApiLesson = {
  _id: string;
  name: string;
  description?: string;
  durationMinutes: number;
  video?: string;
  resource?: string;
  /** Lesson text, Markdown (render with `@/lib/markdown`, never as HTML). */
  body?: string;
  /** The pasted YouTube/Vimeo link; players must iframe `videoEmbedUrl` only. */
  videoUrl?: string;
  videoEmbedUrl?: string;
  resources: { name: string; url: string }[];
  thumbnail?: string;
  quizzes: ApiQuiz[];
  assignmentTitle?: string;
  assignmentInstructions?: string;
  assignmentDueDate?: string;
};

export type ApiModule = { _id: string; name: string; lessons: ApiLesson[] };

export type CourseSummary = {
  _id: string;
  name: string;
  description?: string;
  price: number;
  level: string;
  instructor?: string;
  photo?: string;
};

/** `POST /course/:id/checkout` (paid courses). */
export type CheckoutIntent = {
  clientSecret: string;
  paymentIntentId: string;
  amount: number;
};

/** `GET /course/enrollments/me` item; `courseId` is populated or a bare id. */
export type Enrollment = {
  _id: string;
  courseId: string | { _id: string };
};

/** An enrolled course (`GET /course/my/all`): full syllabus plus progress. */
export type MyCourse = CourseSummary & {
  modules: ApiModule[];
  progress: { completedLessonIds: string[] } | null;
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
  nextLessonId: string | null;
  currentModule: { id: string; name: string; number: number } | null;
  remainingMinutes: number;
};

export type LearningOverview = {
  completedCourses: number;
  remainingLessons: number;
  currentCourse: {
    courseId: string;
    name: string;
    totalModules: number;
    currentModule: { id: string; name: string; number: number } | null;
    nextLessonId: string | null;
    remainingMinutes: number;
    progressPercentage: number;
    completedLessons: number;
    totalLessons: number;
  } | null;
};

export type QuizAttempt = {
  _id: string;
  lessonId: string;
  score: number;
  passed: boolean;
  correctAnswers: number;
  totalQuestions: number;
  createdAt: string;
};

/** Per-question marks returned only by the submit call (not stored attempts). */
export type QuizQuestionResult = {
  quizId: string;
  correct: boolean;
  /** Present only once the attempt passed. */
  correctAnswer?: string;
};

export type QuizSubmitResult = QuizAttempt & { results?: QuizQuestionResult[] };

export type AssignmentSubmission = {
  _id: string;
  lessonId: string;
  file: string;
  status: "submitted" | "reviewed";
  score?: number;
  feedback?: string;
};

export type LessonNote = {
  lessonId: string;
  note: string;
  updatedAt: string | null;
};

export type LessonStatus = "done" | "current" | "upcoming";
