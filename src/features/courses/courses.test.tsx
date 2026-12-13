import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as http from "@/lib/http";
import { AssignmentSubmit } from "./components/assignment-submit";
import { CoursesOverview } from "./components/courses-overview";
import { LessonPlayer } from "./components/lesson-player";
import type { MyCourse } from "./types";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn() } }));
jest.mock("@/lib/api", () => ({
  api: { put: jest.fn().mockResolvedValue({ data: {} }) },
}));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  getPage: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);
const getPage = jest.mocked(http.getPage);
const sendData = jest.mocked(http.sendData);

const course: MyCourse = {
  _id: "c1",
  name: "QuickBooks Fundamentals",
  price: 0,
  level: "beginner",
  instructor: "Sam",
  modules: [
    {
      _id: "m1",
      name: "Basics",
      lessons: [
        {
          _id: "l1",
          name: "Intro",
          durationMinutes: 10,
          resources: [],
          quizzes: [
            { _id: "z1", question: "Debits go…", options: ["Left", "Right"] },
          ],
          assignmentTitle: "Reconcile",
          assignmentInstructions: "Do it",
        },
        {
          _id: "l2",
          name: "Next",
          durationMinutes: 5,
          resources: [],
          quizzes: [],
        },
      ],
    },
  ],
  progress: { completedLessonIds: [] },
  totalLessons: 2,
  completedLessons: 0,
  progressPercentage: 0,
  nextLessonId: "l1",
  currentModule: { id: "m1", name: "Basics", number: 1 },
  remainingMinutes: 15,
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {ui}
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  getData.mockImplementation(async (url: string) => {
    if (url === "/course/my/all") return [course] as never;
    if (url === "/course/my/overview")
      return {
        completedCourses: 0,
        remainingLessons: 2,
        currentCourse: { courseId: "c1" },
      } as never;
    if (url.endsWith("/note"))
      return { lessonId: "l1", note: "", updatedAt: null } as never;
    return [] as never;
  });
  getPage.mockResolvedValue({
    data: [
      { _id: "c2", name: "Payroll Basics", price: 25, level: "advanced" },
      { _id: "c3", name: "Intro to Tax", price: 0, level: "beginner" },
    ],
    meta: { page: 1, limit: 50, total: 2 },
  });
});

describe("CoursesOverview", () => {
  it("shows progress, the continue link and enrolls in a free course; paid courses show Buy", async () => {
    sendData.mockResolvedValue({});
    wrap(<CoursesOverview />);
    expect(
      await screen.findAllByText("QuickBooks Fundamentals"),
    ).not.toHaveLength(0);
    expect(
      screen.getByRole("link", { name: /Continue Learning — QuickBooks/ }),
    ).toHaveAttribute("href", "/dashboard/courses/c1/lessons/l1");
    expect(
      await screen.findByRole("button", {
        name: /Buy Payroll Basics for \$25/,
      }),
    ).toHaveTextContent("Buy · $25");
    expect(screen.queryByRole("button", { name: /Enroll · / })).toBeNull();
    fireEvent.click(
      await screen.findByRole("button", { name: /Enroll for free/ }),
    );
    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith("post", "/course/c3/enroll"),
    );
  });

  it("surfaces the server's message when enrolling fails", async () => {
    sendData.mockRejectedValue(
      Object.assign(new Error("x"), {
        isAxiosError: true,
        response: {
          status: 409,
          data: {
            message:
              "Paid course enrollment requires a verified course payment",
          },
        },
      }),
    );
    wrap(<CoursesOverview />);
    fireEvent.click(await screen.findByRole("button", { name: /Enroll/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Paid course/);
  });
});

describe("LessonPlayer", () => {
  it("submits the quiz with every answer and reports the result", async () => {
    sendData.mockResolvedValue({
      _id: "a",
      lessonId: "l1",
      score: 100,
      passed: true,
      correctAnswers: 1,
      totalQuestions: 1,
    });
    wrap(<LessonPlayer courseId="c1" lessonId="l1" />);
    fireEvent.click(await screen.findByLabelText("Left"));
    fireEvent.click(screen.getByRole("button", { name: /submit quiz/i }));
    expect(await screen.findByRole("status")).toHaveTextContent("100%");
    expect(sendData).toHaveBeenCalledWith(
      "post",
      "/course/c1/lesson/l1/quiz/submit",
      { answers: [{ quizId: "z1", answer: "Left" }] },
    );
  });

  it("marks each answer right or wrong after submitting", async () => {
    sendData.mockResolvedValue({
      _id: "a",
      lessonId: "l1",
      score: 0,
      passed: false,
      correctAnswers: 0,
      totalQuestions: 1,
      results: [{ quizId: "z1", correct: false }],
    });
    wrap(<LessonPlayer courseId="c1" lessonId="l1" />);
    fireEvent.click(await screen.findByLabelText("Right"));
    fireEvent.click(screen.getByRole("button", { name: /submit quiz/i }));
    expect(await screen.findByText("Incorrect")).toBeInTheDocument();
    // Changing the answer hides the stale mark.
    fireEvent.click(screen.getByLabelText("Left"));
    expect(screen.queryByText("Incorrect")).not.toBeInTheDocument();
  });

  it("marks the lesson complete and shows the server's rule when it refuses", async () => {
    sendData.mockRejectedValue(
      Object.assign(new Error("x"), {
        isAxiosError: true,
        response: {
          status: 400,
          data: {
            message: "Pass the lesson quiz before completing this lesson",
          },
        },
      }),
    );
    wrap(<LessonPlayer courseId="c1" lessonId="l1" />);
    fireEvent.click(
      await screen.findByRole("button", { name: /mark lesson complete/i }),
    );
    expect(await screen.findByText(/Pass the lesson quiz/)).toBeInTheDocument();
    expect(sendData).toHaveBeenCalledWith(
      "post",
      "/course/c1/lesson/l1/complete",
    );
  });
});

describe("AssignmentSubmit", () => {
  it("uploads the chosen Word file as multipart and rejects unsupported types", async () => {
    sendData.mockResolvedValue({});
    wrap(<AssignmentSubmit courseId="c1" assignmentId="l1" />);
    const input = await screen.findByLabelText("Upload Your Work");
    fireEvent.change(input, {
      target: { files: [new File(["x"], "evil.exe")] },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(/Upload a PDF/);
    fireEvent.change(input, {
      target: { files: [new File(["x"], "work.docx")] },
    });
    fireEvent.click(screen.getByRole("button", { name: /^upload$/i }));
    await waitFor(() => expect(sendData).toHaveBeenCalled());
    const [method, url, body] = sendData.mock.calls[0];
    expect([method, url]).toEqual(["post", "/course/c1/lesson/l1/assignment"]);
    expect((body as FormData).get("file")).toBeInstanceOf(File);
  });
});
