import type { ApiLesson, ApiModule, LessonStatus, MyCourse } from "./types";

export const completedIds = (course: MyCourse) =>
  new Set((course.progress?.completedLessonIds ?? []).map(String));

export function lessonStatus(course: MyCourse, lessonId: string): LessonStatus {
  if (completedIds(course).has(lessonId)) return "done";
  return course.nextLessonId === lessonId ? "current" : "upcoming";
}

export function moduleProgress(course: MyCourse, module: ApiModule) {
  const done = completedIds(course);
  const lessonsDone = module.lessons.filter((l) => done.has(l._id)).length;
  const total = module.lessons.length;
  return {
    lessonsDone,
    total,
    status:
      total > 0 && lessonsDone === total
        ? ("completed" as const)
        : lessonsDone > 0 ||
            module.lessons.some((l) => l._id === course.nextLessonId)
          ? ("in-progress" as const)
          : ("not-started" as const),
  };
}

export function findLesson(course: MyCourse, lessonId: string) {
  for (const [index, module] of course.modules.entries()) {
    const lesson = module.lessons.find((l) => l._id === lessonId);
    if (lesson) return { module, lesson, moduleNumber: index + 1 };
  }
  return undefined;
}

export const allLessons = (course: MyCourse): ApiLesson[] =>
  course.modules.flatMap((m) => m.lessons);

export const formatMinutes = (minutes: number) =>
  minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${minutes % 60 ? `${minutes % 60}m` : ""}`.trim()
    : `${minutes} min`;

export const capitalize = (text: string) =>
  text ? text[0].toUpperCase() + text.slice(1) : text;
