"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/http";
import { Markdown } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import {
  useCompleteLesson,
  useLessonNote,
  useQuizAttempts,
  useSaveNote,
  useSubmitQuiz,
} from "../api";
import { assignmentHref, courseHref, lessonHref } from "../constants";
import type { ApiLesson, LessonStatus, MyCourse } from "../types";
import { findLesson, isHttps, lessonStatus, safeEmbedUrl } from "../utils";
import { CourseGate } from "./course-gate";
import { Pill } from "./course-ui";

const panel = "rounded-[12px] bg-white";
const NOTE_SAVE_MS = 1200;
const statusPill: Record<
  LessonStatus,
  { label: string; tone: "info" | "success" }
> = {
  done: { label: "Completed", tone: "success" },
  current: { label: "In Progress", tone: "info" },
  upcoming: { label: "Not Started", tone: "info" },
};

function Notes({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const notesId = useId();
  const saved = useLessonNote(courseId, lessonId);
  const save = useSaveNote(courseId, lessonId);
  const [text, setText] = useState<string | null>(null);
  const value = text ?? saved.data?.note ?? "";

  useEffect(() => {
    if (text === null || text === (saved.data?.note ?? "")) return;
    const t = setTimeout(() => save.mutate(text), NOTE_SAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <section className={cn(panel, "flex flex-col gap-2 p-4 sm:p-6")}>
      <label
        htmlFor={notesId}
        className="text-[18px] leading-[1.2] font-semibold text-ink"
      >
        My Notes
      </label>
      <textarea
        id={notesId}
        value={value}
        disabled={saved.isLoading}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add notes for this lesson…"
        rows={6}
        className="min-h-[170px] w-full resize-y rounded-[8px] bg-[rgba(95,114,117,0.1)] p-4 text-[14px] leading-[1.5] font-light text-ink outline-none placeholder:text-[#4d5a6d] focus-visible:ring-[3px] focus-visible:ring-brand-400/40"
      />
      <p className="text-[12px] text-[#6a6a6a]" aria-live="polite">
        {save.isPending
          ? "Saving…"
          : save.isError
            ? "Couldn't save your note — it will retry on your next edit."
            : "Notes are saved to your account."}
      </p>
    </section>
  );
}

function Quiz({ course, lesson }: { course: MyCourse; lesson: ApiLesson }) {
  const attempts = useQuizAttempts(course._id);
  const submit = useSubmitQuiz(course._id, lesson._id);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const mine = (attempts.data ?? []).filter(
    (a) => String(a.lessonId) === lesson._id,
  );
  const passed = mine.some((a) => a.passed);
  const last = submit.data ?? mine[0];
  const complete = lesson.quizzes.every((q) => answers[q._id]);
  // Marks for the attempt just submitted; cleared once an answer changes.
  const [showMarks, setShowMarks] = useState(false);
  const marks = new Map(
    showMarks ? (submit.data?.results ?? []).map((r) => [r.quizId, r]) : [],
  );

  const onSubmit = async () => {
    setError(null);
    try {
      await submit.mutateAsync(
        lesson.quizzes.map((q) => ({ quizId: q._id, answer: answers[q._id] })),
      );
      setShowMarks(true);
    } catch (e) {
      setError(getErrorMessage(e, "Could not submit the quiz."));
    }
  };

  return (
    <section
      aria-label="Lesson quiz"
      className={cn(panel, "flex flex-col gap-4 p-4 sm:p-6")}
    >
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-[18px] font-semibold text-ink">Quiz</h2>
        {passed && <Pill tone="success">Passed</Pill>}
      </div>
      <p className="text-[14px] text-[#6a6a6a]">
        Score 80% or more to pass. You can retry as often as you need.
      </p>
      {lesson.quizzes.map((q, i) => {
        const mark = marks.get(q._id);
        return (
          <fieldset key={q._id} className="flex flex-col gap-2">
            <legend className="text-[16px] font-medium text-ink">
              {i + 1}. {q.question}
            </legend>
            {q.options.map((o) => (
              <label key={o} className="flex items-center gap-2 text-[15px]">
                <input
                  type="radio"
                  name={`quiz-${q._id}`}
                  checked={answers[q._id] === o}
                  onChange={() => {
                    setAnswers((a) => ({ ...a, [q._id]: o }));
                    setShowMarks(false);
                  }}
                />
                {o}
              </label>
            ))}
            {mark && (
              <p
                className={cn(
                  "text-[14px]",
                  mark.correct ? "text-green-700" : "text-red-600",
                )}
              >
                {mark.correct ? "Correct" : "Incorrect"}
                {!mark.correct && mark.correctAnswer
                  ? ` — the answer is “${mark.correctAnswer}”`
                  : ""}
              </p>
            )}
          </fieldset>
        );
      })}
      {error && (
        <p role="alert" className="text-[14px] text-red-600">
          {error}
        </p>
      )}
      {last && (
        <p role="status" className="text-[15px]">
          Last attempt: <strong>{last.score}%</strong> ({last.correctAnswers}/
          {last.totalQuestions}) —{" "}
          {last.passed ? "passed" : "not yet passed, try again"}
        </p>
      )}
      <Button
        variant="brand-outline"
        className="self-start"
        disabled={!complete || submit.isPending}
        onClick={() => void onSubmit()}
      >
        {submit.isPending
          ? "Checking…"
          : mine.length || submit.data
            ? "Retake quiz"
            : "Submit quiz"}
      </Button>
    </section>
  );
}

function Inner({ course, lessonId }: { course: MyCourse; lessonId: string }) {
  const complete = useCompleteLesson(course._id);
  const [error, setError] = useState<string | null>(null);
  const found = findLesson(course, lessonId);
  if (!found)
    return <p className="px-4 py-5 sm:px-6">This lesson doesn’t exist.</p>;
  const { lesson, module, moduleNumber } = found;
  const status = lessonStatus(course, lessonId);
  const pill = statusPill[status];
  const order = course.modules.flatMap((m) => m.lessons);
  const next = order[order.findIndex((l) => l._id === lessonId) + 1];
  const embedUrl = safeEmbedUrl(lesson.videoEmbedUrl);
  const links = [
    ...(lesson.resources ?? []).filter((r) => isHttps(r.url)),
    ...(isHttps(lesson.resource)
      ? [{ name: "Lesson attachment", url: lesson.resource as string }]
      : []),
  ];

  const onComplete = async () => {
    setError(null);
    try {
      await complete.mutateAsync(lessonId);
    } catch (e) {
      setError(getErrorMessage(e, "Could not mark this lesson complete."));
    }
  };

  return (
    <div className="flex flex-col gap-6 px-4 py-5 sm:gap-8 sm:px-6 sm:py-6">
      <section
        aria-label="Lesson video"
        className="flex min-h-[240px] flex-col items-center justify-center overflow-hidden rounded-[24px] bg-brand-900"
      >
        {lesson.video ? (
          <video
            key={lesson.video}
            controls
            preload="metadata"
            poster={lesson.thumbnail}
            src={lesson.video}
            className="max-h-[555px] w-full"
          />
        ) : embedUrl ? (
          <iframe
            key={embedUrl}
            src={embedUrl}
            title={`${lesson.name} video`}
            allow="fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            loading="lazy"
            className="aspect-video w-full border-0"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
            <h1 className="text-[20px] font-semibold text-mist-50 sm:text-[24px]">
              {lesson.name}
            </h1>
            <p className="text-[16px] font-light text-[#afb2b1]">
              No video for this lesson — read the notes below.
            </p>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_445px]">
        <div className="flex flex-col gap-6">
          <section className={cn(panel, "flex items-start gap-6 p-4 sm:p-6")}>
            <div className="flex min-w-0 flex-1 flex-col gap-2 leading-[1.2]">
              <p className="text-[14px] font-light text-[#4d5a6d] uppercase">
                {module.name}
              </p>
              <h2 className="text-[18px] font-semibold text-ink">
                {lesson.name}
              </h2>
              <p className="text-[14px] font-light text-[#4d5a6d]">
                {course.instructor ? `Instructor: ${course.instructor} · ` : ""}
                {lesson.durationMinutes} min
              </p>
              {lesson.description && (
                <p className="pt-2 text-[15px] leading-[1.5] whitespace-pre-line text-[#4d5a6d]">
                  {lesson.description}
                </p>
              )}
            </div>
            <Pill tone={pill.tone}>{pill.label}</Pill>
          </section>

          {lesson.body?.trim() && (
            <section
              aria-label="Lesson content"
              className={cn(panel, "p-4 sm:p-6")}
            >
              <Markdown
                source={lesson.body}
                className="prose max-w-none text-ink"
              />
            </section>
          )}

          {links.length > 0 && (
            <section
              aria-labelledby="lesson-resources"
              className={cn(panel, "flex flex-col gap-3 p-4 sm:p-6")}
            >
              <h2
                id="lesson-resources"
                className="text-[18px] font-semibold text-ink"
              >
                Lesson resources
              </h2>
              <ul className="flex flex-col gap-2">
                {links.map((r) => (
                  <li key={`${r.name}-${r.url}`}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[15px] font-medium text-brand-900 underline underline-offset-4"
                    >
                      {r.name}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {lesson.quizzes.length > 0 && (
            <Quiz course={course} lesson={lesson} />
          )}

          <div className="flex flex-wrap items-center gap-3">
            {status !== "done" && (
              <Button
                variant="brand"
                disabled={complete.isPending}
                onClick={() => void onComplete()}
              >
                {complete.isPending ? "Saving…" : "Mark lesson complete"}
              </Button>
            )}
            {status === "done" && next && (
              <Button asChild variant="brand">
                <Link href={lessonHref(course._id, next._id)}>Next lesson</Link>
              </Button>
            )}
            {status === "done" && !next && (
              <Button asChild variant="brand">
                <Link href={courseHref(course._id)}>Back to course</Link>
              </Button>
            )}
            {lesson.assignmentTitle && (
              <Button asChild variant="brand-outline">
                <Link href={assignmentHref(course._id, lessonId)}>
                  Go to assignment
                </Link>
              </Button>
            )}
          </div>
          {error && (
            <p role="alert" className="text-[14px] text-red-600">
              {error}
            </p>
          )}

          <Notes courseId={course._id} lessonId={lessonId} />
        </div>

        <nav
          aria-label={`${module.name} lessons`}
          className={cn(panel, "flex flex-col gap-[19px] p-4")}
        >
          <div className="flex flex-col gap-[6px] text-[14px] leading-[1.2]">
            <h2 className="font-medium text-ink">
              Module {moduleNumber}: {module.name}
            </h2>
            <p className="font-light text-[#6a6a6a]">
              {
                module.lessons.filter(
                  (l) => lessonStatus(course, l._id) === "done",
                ).length
              }{" "}
              of {module.lessons.length} lessons complete
            </p>
          </div>
          <ol className="flex flex-col py-2">
            {module.lessons.map((item, index) => {
              const active = item._id === lessonId;
              const s = lessonStatus(course, item._id);
              return (
                <li key={item._id}>
                  <Link
                    href={lessonHref(course._id, item._id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-start gap-2 rounded-[4px] py-3 outline-none hover:bg-mist focus-visible:ring-[3px] focus-visible:ring-brand-400/40",
                      index === 0 && "pt-0",
                      index < module.lessons.length - 1 &&
                        "border-b-[0.5px] border-[rgba(100,116,139,0.51)]",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-brand-900/9 text-[10px] font-bold text-[#0b7a55]"
                    >
                      {s === "done" ? "✓" : s === "current" ? "•" : ""}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-[9px] text-[14px] leading-[1.2]">
                      <span
                        className={cn(
                          "font-medium text-ink",
                          active && "underline underline-offset-4",
                        )}
                      >
                        {item.name}
                      </span>
                      <span className="font-light text-[#6a6a6a]">
                        {item.durationMinutes} min ·{" "}
                        {s === "done"
                          ? "Completed"
                          : s === "current"
                            ? "Current"
                            : "Not started"}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
}

export function LessonPlayer({
  courseId,
  lessonId,
}: {
  courseId: string;
  lessonId: string;
}) {
  return (
    <CourseGate courseId={courseId}>
      {(course) => <Inner course={course} lessonId={lessonId} />}
    </CourseGate>
  );
}
