/** Shapes returned by the `/applications/*` endpoints (see the integration guide §3). */

export type QuestionType =
  | "text"
  | "textarea"
  | "number"
  | "select"
  | "radio"
  | "checkbox"
  | "sub_question"
  | "table";

export type Option = { label: string; value: string };

export type SubQuestion = {
  _id: string;
  label: string;
  question: string;
  type: Exclude<QuestionType, "sub_question" | "table">;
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
  sections: Section[];
};

export type SubmissionStatus =
  "draft" | "submitted" | "reviewed" | "approved" | "rejected";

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

export type Submission = {
  _id: string;
  formId: string;
  formVersion: number;
  status: SubmissionStatus;
  score: number;
  answers: AnswerPayload[];
  calculationResult?: {
    scores?: { overall_score?: number };
    skills_assessment_highlights?: unknown[];
    [key: string]: unknown;
  } | null;
  submittedAt?: string | null;
};

/** Flat draft state: one key per input (see `answerKey` helpers). */
export type DraftValue = string | string[];
export type Draft = Record<string, DraftValue>;
