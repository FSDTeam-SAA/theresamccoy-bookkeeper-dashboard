"use client";

import { MIN_BENCHMARK_PEERS } from "../constants";
import type { AssessmentForm, RubricResult, Submission } from "../types";

const STATUS_COPY: Record<string, string> = {
  submitted: "Submitted — under review",
  reviewed: "Reviewed",
  approved: "Approved",
  rejected: "Not approved",
};

const chip =
  "rounded-full border border-[#e6e7e6] bg-white px-3 py-1 text-[13px] text-ink";

const strings = (list: unknown) =>
  Array.isArray(list)
    ? list.filter((s): s is string => typeof s === "string" && !!s.trim())
    : [];

function Chips({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[15px] font-medium text-ink">{title}</h3>
      <ul className="flex flex-wrap gap-2" aria-label={title}>
        {items.map((item) => (
          <li key={item} className={chip}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RubricFeedback({
  result,
  title,
}: {
  result: RubricResult;
  title: string;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-[6px] border border-[#e6e7e6] bg-white p-3">
      <p className="text-[15px] font-medium text-ink">
        {title}{" "}
        <span className="font-normal text-[#6a6a6a]">
          — {result.total_awarded} / {result.total_max} points
        </span>
      </p>
      <ul className="flex flex-col gap-1 text-[14px]">
        {(result.criteria ?? []).map((c) => (
          <li key={c.criterion}>
            <span className="font-medium">{c.criterion}</span>: {c.awarded} /{" "}
            {c.max_points}
            {c.rationale && (
              <span className="text-[#6a6a6a]"> — {c.rationale}</span>
            )}
          </li>
        ))}
      </ul>
      {result.feedback && (
        <p className="text-[14px] whitespace-pre-line text-ink">
          <span className="font-medium">Feedback:</span> {result.feedback}
        </p>
      )}
    </li>
  );
}

/** Score, benchmark and marking feedback for a submitted attempt. */
export function ResultsCard({
  submission,
  form,
}: {
  submission: Submission;
  form: AssessmentForm;
}) {
  const result = submission.calculationResult ?? null;
  const benchmark = submission.benchmark ?? null;
  const rubric = Array.isArray(result?.rubric_results)
    ? result.rubric_results
    : [];
  const titles = new Map(
    form.sections.flatMap((s) => s.questions).map((q) => [q._id, q.title]),
  );
  const pending = submission.scoringStatus === "pending";
  const showPercentile =
    !!benchmark &&
    benchmark.percentile !== null &&
    benchmark.peers >= MIN_BENCHMARK_PEERS;

  return (
    <section
      aria-label="Assessment result"
      className="flex flex-col gap-4 rounded-[8px] border border-[#e6e7e6] bg-brand-50 p-5"
    >
      <h2 className="text-[20px] font-semibold text-brand-800">
        {STATUS_COPY[submission.status] ?? submission.status}
      </h2>
      {typeof submission.score === "number" && (
        <p className="text-[16px]">
          Your score: <strong>{Math.round(submission.score)}</strong> / 100
        </p>
      )}
      {pending && (
        <p className="text-[15px] text-[#b45309]">
          Your answers are being marked; your score may change.
        </p>
      )}
      {submission.autoSubmitted && (
        <p className="text-[15px] text-[#6a6a6a]">
          Submitted automatically when time ran out.
        </p>
      )}
      {benchmark && (
        <div className="flex flex-col gap-1 text-[15px]">
          {showPercentile && (
            <p>You scored higher than {benchmark.percentile}% of candidates.</p>
          )}
          <p>
            Industry standard: {benchmark.benchmarkScore}% —{" "}
            {benchmark.meetsBenchmark ? (
              <span className="text-[#059669]">you meet it</span>
            ) : (
              <span className="text-[#b91c1c]">not met yet</span>
            )}
          </p>
        </div>
      )}
      <Chips title="Strengths" items={strings(result?.core_competencies)} />
      <Chips title="Areas to improve" items={strings(result?.skill_gaps)} />
      {rubric.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-[15px] font-medium text-ink">Marking feedback</h3>
          <ul className="flex flex-col gap-3">
            {rubric.map((r) => (
              <RubricFeedback
                key={r.question_id}
                result={r}
                title={titles.get(r.question_id) ?? "Written answer"}
              />
            ))}
          </ul>
        </div>
      )}
      <p className="text-[13px] font-light text-[#6a6a6a]">
        An admin reviews every assessment before your application moves forward.
      </p>
    </section>
  );
}
