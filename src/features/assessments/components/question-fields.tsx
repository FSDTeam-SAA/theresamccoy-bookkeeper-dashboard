"use client";

import { cn } from "@/lib/utils";
import { qKey, sKey, staticCell, tKey } from "../answers";
import type {
  Draft,
  DraftValue,
  Option,
  Question,
  SubQuestion,
  TableColumn,
} from "../types";

type Change = (key: string, value: DraftValue) => void;

const field =
  "w-full rounded-[6px] border border-[#e6e7e6] bg-mist px-3 py-2 text-[16px] text-ink outline-none focus:border-brand-800 disabled:opacity-70";

type FieldProps = {
  id: string;
  label: string;
  type: SubQuestion["type"];
  options: Option[];
  placeholder?: string;
  value: DraftValue | undefined;
  readOnly: boolean;
  onChange: (value: DraftValue) => void;
};

/** One input for any of the six simple question types. */
function Field({
  id,
  label,
  type,
  options,
  placeholder,
  value,
  readOnly,
  onChange,
}: FieldProps) {
  const str = typeof value === "string" ? value : "";
  switch (type) {
    case "textarea":
      return (
        <textarea
          id={id}
          aria-label={label}
          rows={5}
          className={field}
          placeholder={placeholder}
          value={str}
          disabled={readOnly}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "select":
      return (
        <select
          id={id}
          aria-label={label}
          className={field}
          value={str}
          disabled={readOnly}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Select…</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case "radio":
      return (
        <div
          role="radiogroup"
          aria-label={label}
          className="flex flex-col gap-2"
        >
          {options.map((o) => (
            <label
              key={o.value}
              className="flex items-center gap-2 text-[16px]"
            >
              <input
                type="radio"
                name={id}
                checked={str === o.value}
                disabled={readOnly}
                onChange={() => onChange(o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
      );
    case "checkbox": {
      const selected = Array.isArray(value) ? value : [];
      return (
        <div role="group" aria-label={label} className="flex flex-col gap-2">
          {options.map((o) => (
            <label
              key={o.value}
              className="flex items-center gap-2 text-[16px]"
            >
              <input
                type="checkbox"
                checked={selected.includes(o.value)}
                disabled={readOnly}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, o.value]
                      : selected.filter((v) => v !== o.value),
                  )
                }
              />
              {o.label}
            </label>
          ))}
        </div>
      );
    }
    default:
      return (
        <input
          id={id}
          aria-label={label}
          type={type === "number" ? "number" : "text"}
          className={field}
          placeholder={placeholder}
          value={str}
          disabled={readOnly}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

function TableCellInput({
  question,
  rowId,
  column,
  draft,
  readOnly,
  onChange,
}: {
  question: Question;
  rowId: string;
  column: TableColumn;
  draft: Draft;
  readOnly: boolean;
  onChange: Change;
}) {
  const fixed = staticCell(question, rowId, column.key);
  if (fixed !== null && fixed !== undefined && fixed !== "")
    return <span className="text-[16px]">{String(fixed)}</span>;
  if (column.inputType === "readonly") return null;
  const key = tKey(question._id, rowId, column.key);
  const asField =
    column.inputType === "select"
      ? "select"
      : column.inputType === "checkbox"
        ? "checkbox"
        : column.inputType === "number" || column.inputType === "currency"
          ? "number"
          : "text";
  return (
    <Field
      id={key}
      label={`${column.label} for row ${rowId}`}
      type={asField}
      options={column.options.map((o) => ({ label: o, value: o }))}
      value={draft[key]}
      readOnly={readOnly}
      onChange={(v) => onChange(key, v)}
    />
  );
}

export function QuestionBlock({
  question,
  draft,
  readOnly,
  onChange,
}: {
  question: Question;
  draft: Draft;
  readOnly: boolean;
  onChange: Change;
}) {
  const titleId = `q-${question._id}`;
  return (
    <fieldset
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-[8px] border border-[#e6e7e6] bg-white p-4"
    >
      <legend className="sr-only">{question.title}</legend>
      <div className="flex flex-col gap-1">
        <p id={titleId} className="text-[16px] font-medium text-ink">
          <span className="text-brand-800">Question {question.number}</span>{" "}
          {question.title}
          {question.required && <span className="text-red-600"> *</span>}
        </p>
        {question.description && (
          <p className="text-[14px] font-light text-[#6a6a6a]">
            {question.description}
          </p>
        )}
      </div>

      {question.type === "sub_question" ? (
        question.subQuestions.map((s) => (
          <div key={s._id} className="flex flex-col gap-2">
            <p className="text-[15px] text-ink">
              {s.label}. {s.question}
              {s.required && <span className="text-red-600"> *</span>}
            </p>
            <Field
              id={sKey(question._id, s._id)}
              label={`${question.number}${s.label}`}
              type={s.type}
              options={s.options}
              value={draft[sKey(question._id, s._id)]}
              readOnly={readOnly}
              onChange={(v) => onChange(sKey(question._id, s._id), v)}
            />
          </div>
        ))
      ) : question.type === "table" ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr>
                <th className="border-b p-2 font-medium" />
                {question.columns.map((c) => (
                  <th key={c.key} className="border-b p-2 font-medium">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {question.rows.map((row) => (
                <tr key={row._id}>
                  <th scope="row" className={cn("border-b p-2 font-normal")}>
                    {row.label}
                  </th>
                  {question.columns.map((c) => (
                    <td key={c.key} className="border-b p-2">
                      <TableCellInput
                        question={question}
                        rowId={row._id}
                        column={c}
                        draft={draft}
                        readOnly={readOnly}
                        onChange={onChange}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Field
          id={qKey(question._id)}
          label={question.title}
          type={question.type}
          options={question.options}
          placeholder={question.placeholder}
          value={draft[qKey(question._id)]}
          readOnly={readOnly}
          onChange={(v) => onChange(qKey(question._id), v)}
        />
      )}
    </fieldset>
  );
}
