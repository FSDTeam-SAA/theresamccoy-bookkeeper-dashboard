import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import * as http from "@/lib/http";
import { LessonPlayer } from "./components/lesson-player";
import type { MyCourse } from "./types";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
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

const makeCourse = (lesson: Record<string, unknown>): MyCourse =>
  ({
    _id: "c1",
    name: "Course",
    price: 0,
    level: "beginner",
    modules: [
      {
        _id: "m1",
        name: "Basics",
        lessons: [
          {
            _id: "l1",
            name: "Intro",
            durationMinutes: 5,
            resources: [],
            quizzes: [],
            ...lesson,
          },
        ],
      },
    ],
    progress: { completedLessonIds: [] },
    totalLessons: 1,
    completedLessons: 0,
    progressPercentage: 0,
    nextLessonId: "l1",
    currentModule: null,
    remainingMinutes: 5,
  }) as MyCourse;

function show(lesson: Record<string, unknown>) {
  getData.mockImplementation(async (url: string) =>
    url === "/course/my/all"
      ? ([makeCourse(lesson)] as never)
      : ({ lessonId: "l1", note: "", updatedAt: null } as never),
  );
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <LessonPlayer courseId="c1" lessonId="l1" />
    </QueryClientProvider>,
  );
}

describe("lesson body, video and resources", () => {
  it("renders Markdown safely: no raw HTML, only https links", async () => {
    const { container } = show({
      body: "## Heading\n\n<script>alert(1)</script> <img src=x onerror=alert(1)>\n\n[ok](https://example.com) and [bad](javascript:alert(1))",
    });
    expect(
      await screen.findByRole("heading", { name: "Heading" }),
    ).toBeInTheDocument();
    const region = container.querySelector('[aria-label="Lesson content"]')!;
    expect(region.querySelector("script")).toBeNull();
    expect(region.querySelector("img")).toBeNull();
    expect(region).toHaveTextContent("<script>alert(1)</script>");
    expect(screen.getByRole("link", { name: "ok" })).toHaveAttribute(
      "href",
      "https://example.com",
    );
    expect(screen.queryByRole("link", { name: "bad" })).toBeNull();
    expect(region.querySelector('a[href^="javascript"]')).toBeNull();
  });

  it("iframes only the allowed embed URL", async () => {
    const { container } = show({
      videoUrl: "https://youtu.be/abc",
      videoEmbedUrl: "https://www.youtube-nocookie.com/embed/abc",
    });
    const frame = await screen.findByTitle("Intro video");
    expect(frame).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/abc",
    );
    expect(frame).toHaveAttribute("allow", "fullscreen");
    expect(frame).toHaveAttribute("loading", "lazy");
    expect(frame).toHaveAttribute("referrerpolicy");
    expect(container.querySelectorAll("iframe")).toHaveLength(1);
  });

  it("never iframes the raw videoUrl or an off-list embed host", async () => {
    const { container } = show({
      videoUrl: "https://youtu.be/abc",
      videoEmbedUrl: "https://evil.example.com/embed/abc",
    });
    expect(await screen.findByText(/No video for this lesson/)).toBeVisible();
    expect(container.querySelector("iframe")).toBeNull();
  });

  it("prefers the uploaded video file over the embed", async () => {
    const { container } = show({
      video: "https://cdn.example.com/v.mp4",
      videoEmbedUrl: "https://player.vimeo.com/video/1",
    });
    await screen.findByText("Intro", { selector: "h2" });
    expect(container.querySelector("video")).not.toBeNull();
    expect(container.querySelector("iframe")).toBeNull();
  });

  it("lists https resources as links that open in a new tab", async () => {
    show({
      resources: [
        { name: "Template", url: "https://example.com/t.xlsx" },
        { name: "Unsafe", url: "javascript:alert(1)" },
      ],
    });
    const link = await screen.findByRole("link", { name: /Template/ });
    expect(link).toHaveAttribute("href", "https://example.com/t.xlsx");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.queryByRole("link", { name: /Unsafe/ })).toBeNull();
  });
});
