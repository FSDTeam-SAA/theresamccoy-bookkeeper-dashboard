import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as http from "@/lib/http";
import { MentoringPage } from "./components/mentoring-page";
import type { MentoringSession } from "./types";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);
const sendData = jest.mocked(http.sendData);

const future = (h: number) =>
  new Date(Date.now() + h * 3_600_000).toISOString();
const slot: MentoringSession = {
  _id: "s1",
  mentorName: "Maya Mentor",
  startsAt: future(48),
  durationMinutes: 45,
  topic: "Month-end close",
  status: "open",
};
const booked: MentoringSession = {
  ...slot,
  _id: "b1",
  mentorName: "Ben Booked",
  status: "booked",
  meetingLink: "https://meet.example.com/abc",
};
const done: MentoringSession = {
  ...slot,
  _id: "d1",
  mentorName: "Dana Done",
  startsAt: future(-72),
  status: "completed",
};
const unsafe: MentoringSession = {
  ...booked,
  _id: "x1",
  mentorName: "Eve Evil",
  meetingLink: "javascript:alert(1)",
};

const conflict = (message: string) =>
  Object.assign(new Error("x"), {
    isAxiosError: true,
    response: { status: 409, data: { message } },
  });

const wrap = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MentoringPage />
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  getData.mockImplementation(
    async (url: string) =>
      (url === "/mentoring/slots" ? [slot] : [booked, done, unsafe]) as never,
  );
});

describe("MentoringPage", () => {
  it("lists available and my sessions with timezone, https links only", async () => {
    wrap();
    expect(
      await screen.findByText(/Mentor: Maya Mentor · 45 min/),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Topic: Month-end close").length,
    ).toBeGreaterThan(0);
    const link = await screen.findByRole("link", { name: /Join meeting/ });
    expect(link).toHaveAttribute("href", "https://meet.example.com/abc");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getAllByRole("link", { name: /Join meeting/ })).toHaveLength(
      1,
    );
    expect(screen.getByText(/Dana Done/)).toBeInTheDocument();
    // The time text carries a timezone name or offset.
    expect(document.querySelector("time")!.textContent).toMatch(
      /[A-Z]{2,5}|GMT[+-]?\d*|UTC/,
    );
  });

  it("books a slot", async () => {
    sendData.mockResolvedValue({} as never);
    wrap();
    fireEvent.click(
      await screen.findByRole("button", { name: /Book session with Maya/ }),
    );
    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith("post", "/mentoring/slots/s1/book"),
    );
    expect(
      await screen.findByText(/Booked with Maya Mentor/),
    ).toBeInTheDocument();
  });

  it.each([
    "This slot is no longer available",
    "This slot was just taken",
    "You can hold at most 2 upcoming mentoring sessions",
    "This overlaps another session you have booked",
  ])("shows the 409 message: %s", async (message) => {
    sendData.mockRejectedValue(conflict(message));
    wrap();
    fireEvent.click(
      await screen.findByRole("button", { name: /Book session with Maya/ }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("confirms before cancelling and calls the API", async () => {
    sendData.mockResolvedValue({} as never);
    wrap();
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Cancel session with Ben Booked/,
      }),
    );
    expect(sendData).not.toHaveBeenCalled();
    fireEvent.click(
      await screen.findByRole("button", { name: "Cancel session" }),
    );
    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith("post", "/mentoring/b1/cancel"),
    );
  });

  it("shows the too-late cancellation message", async () => {
    sendData.mockRejectedValue(
      conflict("Sessions can be cancelled up to 24 hours before they start"),
    );
    wrap();
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Cancel session with Ben Booked/,
      }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Cancel session" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /cancelled up to 24 hours/,
    );
  });
});
