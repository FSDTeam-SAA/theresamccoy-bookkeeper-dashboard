import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as http from "@/lib/http";
import { OverviewPage } from "./pages/overview-page";
import type { BookkeeperOverview } from "./types";

jest.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { name: "Sarah Chen" } },
    status: "authenticated",
  }),
}));
// The header's notification bell has its own tests; it needs a router and API.
jest.mock("@/features/notifications/components/notification-bell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/messages/api", () => ({
  useConversations: () => ({
    conversations: [
      {
        id: "support",
        kind: "support",
        name: "Platform Support",
        subtitle: "x",
        unread: 2,
        last: { text: "Welcome!", at: new Date().toISOString(), mine: false },
      },
    ],
  }),
}));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
}));
const getData = jest.mocked(http.getData);

const overview = (
  over: Partial<BookkeeperOverview> = {},
): BookkeeperOverview => ({
  bookkeeperId: "b1",
  marketplaceStatus: "approved",
  availability: "full-time",
  vettingStatus: "approved",
  assessmentScore: 82,
  profileCompletion: {
    percentage: 75,
    checklist: {
      workExperience: true,
      certifications: true,
      portfolioSamples: false,
      hourlyRateSet: true,
    },
  },
  trainingProgress: {
    enrolledCourses: 1,
    completedCourses: 0,
    totalLessons: 10,
    completedLessons: 4,
    remainingLessons: 6,
    percentage: 40,
  },
  assessments: [
    { formId: "f1", title: "Core Bookkeeping", status: "approved", score: 82 },
    { formId: "f2", title: "Xero Advanced", status: "draft", score: null },
  ],
  activeProjectsCount: 3,
  pendingRequestsCount: 1,
  ...over,
});

function renderOverview(
  data: BookkeeperOverview,
  profile: object = {
    _id: "b1",
    userId: "u1",
    status: "approved",
    applicationStatus: "submitted",
  },
) {
  getData.mockImplementation(
    async (url: string) =>
      (url === "/dashboard/bookkeeper" ? data : profile) as never,
  );
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <OverviewPage />
    </QueryClientProvider>,
  );
}

test("greets the bookkeeper and shows live stats", async () => {
  renderOverview(overview());
  expect(
    screen.getByRole("heading", { name: "Welcome back, Sarah" }),
  ).toBeInTheDocument();
  expect(await screen.findByText("Verified Bookkeeper")).toBeInTheDocument();
  expect(screen.getByText("Profile Approved")).toBeInTheDocument();
  expect(screen.getByText("82 / 100")).toBeInTheDocument();
  expect(screen.getByText("4 of 10 lessons")).toBeInTheDocument();
  expect(screen.getByText("2", { selector: "p" })).toBeInTheDocument(); // unread messages
  expect(
    screen.getByRole("img", { name: "Profile 75% complete" }),
  ).toBeInTheDocument();
});

test("shows each assessment's state and resumes the one in progress", async () => {
  renderOverview(overview());
  await screen.findByText("Core Bookkeeping");
  expect(screen.getByText("Approved")).toBeInTheDocument();
  expect(screen.getByText("In Progress")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Continue Assessment" }),
  ).toHaveAttribute("href", "/dashboard/application");
  expect(screen.getByRole("link", { name: /View Projects/ })).toHaveAttribute(
    "href",
    "/dashboard/engagement",
  );
  expect(screen.getByText("3 active · 1 pending request")).toBeInTheDocument();
});

test("handles a brand-new bookkeeper without data", async () => {
  renderOverview(
    overview({
      marketplaceStatus: "not_started",
      vettingStatus: "not_started",
      availability: null,
      assessmentScore: null,
      assessments: [],
      trainingProgress: {
        enrolledCourses: 0,
        completedCourses: 0,
        totalLessons: 0,
        completedLessons: 0,
        remainingLessons: 0,
        percentage: 0,
      },
    }),
  );
  expect(
    await screen.findByText("Application not started"),
  ).toBeInTheDocument();
  expect(screen.getByText("Not scored yet")).toBeInTheDocument();
  expect(
    screen.getByText("No assessments are available right now."),
  ).toBeInTheDocument();
});

test("prompts to finish the application until it is submitted", async () => {
  renderOverview(overview({ marketplaceStatus: "not_started" }), {
    _id: "b1",
    userId: "u1",
    status: "pending",
    applicationStatus: "draft",
  });
  expect(
    await screen.findByRole("link", { name: "Continue application" }),
  ).toHaveAttribute("href", "/apply");
});

test("invites a rejected applicant to update and re-apply", async () => {
  renderOverview(overview({ marketplaceStatus: "rejected" }), {
    _id: "b1",
    userId: "u1",
    status: "rejected",
    applicationStatus: "submitted",
  });
  expect(
    await screen.findByRole("link", { name: "Update application" }),
  ).toHaveAttribute("href", "/apply");
});

test("shows an error if the dashboard cannot load", async () => {
  getData.mockImplementation(async (url: string) => {
    if (url === "/dashboard/bookkeeper") throw new Error("down");
    return {
      _id: "b1",
      userId: "u1",
      status: "approved",
      applicationStatus: "submitted",
    } as never;
  });
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <OverviewPage />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});
