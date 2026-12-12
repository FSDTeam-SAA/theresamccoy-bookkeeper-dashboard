import type {
  AnswerPayload,
  AssessmentForm,
  Draft,
  DraftValue,
  Question,
  Submission,
} from "./types";

export const qKey = (q: string) => `q:${q}`;
export const sKey = (q: string, s: string) => `s:${q}:${s}`;
export const tKey = (q: string, row: string, col: string) =>
  `t:${q}:${row}:${col}`;

const isEmpty = (v: DraftValue | undefined) =>
  v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");

const toValue = (type: string, v: DraftValue | undefined): unknown => {
  if (isEmpty(v)) return null;
  if (Array.isArray(v)) return v;
  return type === "number" || type === "currency" ? Number(v) : v;
};

/** The cells an admin pre-filled; users only answer the rest. */
export const staticCell = (question: Question, rowId: string, key: string) =>
  question.rows.find((r) => r._id === rowId)?.cells.find((c) => c.key === key)
    ?.value ?? null;

export function draftToAnswers(
  form: AssessmentForm,
  draft: Draft,
): AnswerPayload[] {
  const answers: AnswerPayload[] = [];
  for (const section of form.sections)
    for (const q of section.questions) {
      if (q.type === "sub_question") {
        const subAnswers = q.subQuestions
          .filter((s) => !isEmpty(draft[sKey(q._id, s._id)]))
          .map((s) => ({
            subQuestionId: s._id,
            value: toValue(s.type, draft[sKey(q._id, s._id)]),
          }));
        if (subAnswers.length) answers.push({ questionId: q._id, subAnswers });
      } else if (q.type === "table") {
        const tableAnswers = q.rows
          .map((row) => ({
            rowId: row._id,
            cells: q.columns
              .filter((c) => !isEmpty(draft[tKey(q._id, row._id, c.key)]))
              .map((c) => ({
                columnKey: c.key,
                value: toValue(c.inputType, draft[tKey(q._id, row._id, c.key)]),
              })),
          }))
          .filter((row) => row.cells.length);
        if (tableAnswers.length)
          answers.push({ questionId: q._id, tableAnswers });
      } else if (!isEmpty(draft[qKey(q._id)])) {
        answers.push({
          questionId: q._id,
          value: toValue(q.type, draft[qKey(q._id)]),
        });
      }
    }
  return answers;
}

const asDraftValue = (v: unknown): DraftValue | undefined =>
  Array.isArray(v)
    ? v.map(String)
    : v === null || v === undefined
      ? undefined
      : String(v);

export function answersToDraft(answers: Submission["answers"] = []): Draft {
  const draft: Draft = {};
  for (const a of answers) {
    const qid = String(a.questionId);
    const v = asDraftValue(a.value);
    if (v !== undefined) draft[qKey(qid)] = v;
    for (const s of a.subAnswers ?? []) {
      const sv = asDraftValue(s.value);
      if (sv !== undefined) draft[sKey(qid, String(s.subQuestionId))] = sv;
    }
    for (const row of a.tableAnswers ?? [])
      for (const c of row.cells) {
        const cv = asDraftValue(c.value);
        if (cv !== undefined)
          draft[tKey(qid, String(row.rowId), c.columnKey)] = cv;
      }
  }
  return draft;
}

/** Questions with no answer at all, for the "submit anyway?" prompt. */
export function unansweredCount(form: AssessmentForm, draft: Draft) {
  const answered = new Set(
    draftToAnswers(form, draft).map((a) => a.questionId),
  );
  return form.sections
    .flatMap((s) => s.questions)
    .filter((q) => !answered.has(q._id)).length;
}
