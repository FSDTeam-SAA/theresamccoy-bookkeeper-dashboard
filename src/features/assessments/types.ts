/**
 * Shapes returned by the `/applications/*` endpoints (see the integration
 * guide §3 and the backend's docs/assessment-engine.md).
 */

export type QuestionType =
  | "text"
  | "textarea"
  | "number"
  | "select"
  | "radio"
  | "checkbox"
  | "sub_question"
  | "table"
  /** Written answer to the scenario in `description`, marked against `rubric`. */
  | "case_study"
  /** Hands-on task answered in writing, marked against `rubric`. */
  | "practical";

export type Option = { label: string; value: string };

export type RubricCriterion = { criterion: string; maxPoints: number };

export type SubQuestion = {
  _id: string;
  label: string;
  question: string;
  type: Exclude<
    QuestionType,
    "sub_question" | "table" | "case_study" | "practical"
  >;
  required: boolean;
  options: Option[];
};

export type TableColumn = {
  key: string;
  label: string;
  inputType:
    "text" | "number" | "currency" | "select" | "checkbox" | "readonly";
  required: boolean;
  options: string[];
};

export type TableRow = {
  _id: string;
  label: string;
  /** Admin-provided static values; a cell with a value is shown, not edited. */
  cells: { key: string; value: unknown }[];
};

export type Question = {
  _id: string;
  number: string;
  title: string;
  description: string;
  type: QuestionType;
  required: boolean;
  placeholder: string;
  options: Option[];
  subQuestions: SubQuestion[];
  columns: TableColumn[];
  rows: TableRow[];
  /** Weight of a choice question in the overall score. */
  points?: number;
  /** Marking criteria for `case_study` / `practical` questions. */
  rubric?: RubricCriterion[];
};

export type Section = {
  _id: string;
  sectionNumber: number;
  title: string;
  description: string;
  questions: Question[];
};

export type AssessmentForm = {
  _id: string;
  title: string;
  description: string;
  version: number;
  durationMinutes: number;
  /** When true the server enforces `durationMinutes` from the attempt's start. */
  timed?: boolean;
  /** Industry-standard score (0–100) results are compared against. */
  benchmarkScore?: number;
  sections: Section[];
};

export type SubmissionStatus =
  "draft" | "submitted" | "reviewed" | "approved" | "rejected";

/** `GET /applications/forms`: per-form attempt counts and timing. */
export type FormStats = {
  _id: string;
  title: string;
  durationMinutes: number;
  timed: boolean;
  benchmarkScore: number;
  attemptsUsed: number;
  maxAttempts: number;
  mySubmission: {
    _id: string;
    status: SubmissionStatus;
    score: number | null;
    attempt: number;
    deadlineAt: string | null;
  } | null;
};

export type FormSummary = {
  _id: string;
  title: string;
  description: string;
  durationMinutes: number;
  prerequisiteFormId?: string;
  locked: boolean;
  assessmentStatus: "locked" | "available" | SubmissionStatus;
  submissionId: string | null;
  score: number | null;
};

export type AnswerPayload = {
  questionId: string;
  value?: unknown;
  subAnswers?: { subQuestionId: string; value: unknown }[];
  tableAnswers?: {
    rowId: string;
    cells: { columnKey: string; value: unknown }[];
  }[];
};

export type RubricResult = {
  question_id: string;
  criteria: {
    criterion: string;
    awarded: number;
    max_points: number;
    rationale: string;
  }[];
  total_awarded: number;
  total_max: number;
  feedback: string;
};

/** The candidate view of the grading: no per-question correct options. */
export type CalculationResult = {
  scores?: { overall_score?: number } | null;
  summary?: unknown;
  skill_gaps?: string[];
  core_competencies?: string[];
  rubric_results?: RubricResult[];
  [key: string]: unknown;
};

export type Benchmark = {
  /** Share of other scored attempts this one beat; null with no peers. */
  percentile: number | null;
  peers: number;
  benchmarkScore: number;
  meetsBenchmark: boolean;
};

export type AttemptPolicy = {
  attemptsUsed: number;
  maxAttempts: number;
  attemptsLeft: number;
  passed: boolean;
  /** ISO date before which a retake can't start; null when one can. */
  retakeAvailableAt: string | null;
};

export type Submission = {
  _id: string;
  formId: string;
  formVersion: number;
  status: SubmissionStatus;
  score: number;
  answers: AnswerPayload[];
  calculationResult?: CalculationResult | null;
  submittedAt?: string | null;
  /** 1 for the first attempt, 2 for the first retake, … */
  attempt?: number;
  startedAt?: string | null;
  /** Timed forms only: when the server stops accepting answers. */
  deadlineAt?: string | null;
  /** Server time when the response was built (clock-skew correction). */
  serverNow?: string;
  scoringStatus?: "scored" | "pending";
  autoSubmitted?: boolean;
  benchmark?: Benchmark | null;
  policy?: AttemptPolicy;
  /** Client-only: serverNow − Date.now() when the response arrived. */
  clockOffsetMs?: number;
};

export type IntegrityEventType =
  | "tab_hidden"
  | "window_blur"
  | "copy"
  | "paste"
  | "context_menu"
  | "fullscreen_exit"
  | "devtools_open";

export type IntegrityEvent = { type: IntegrityEventType; at: string };

/** Flat draft state: one key per input (see `answerKey` helpers). */
export type DraftValue = string | string[];
export type Draft = Record<string, DraftValue>;
