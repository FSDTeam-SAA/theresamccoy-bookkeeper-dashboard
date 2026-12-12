import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as http from "@/lib/http";
import { OverviewPage } from "./pages/overview-page";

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

jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
}));
const getData = jest.mocked(http.getData);

function renderOverview(profile: unknown) {
  getData.mockResolvedValue(profile as never);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <OverviewPage />
    </QueryClientProvider>,
  );
}

test("greets the bookkeeper and links each call to action to its flow", () => {
  renderOverview({
    _id: "b1",
    userId: "u1",
    status: "pending",
    applicationStatus: "submitted",
  });

  expect(
    screen.getByRole("heading", { name: "Welcome back, Sarah" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Complete Profile" }),
  ).toHaveAttribute("href", "/dashboard/profile/edit");
  expect(
    screen.getByRole("link", { name: "Continue Assessment" }),
  ).toHaveAttribute(
    "href",
    "/dashboard/application/assessments/core-bookkeeping-fundamentals",
  );
  expect(
    screen.getByRole("link", { name: /View Public Profile/ }),
  ).toHaveAttribute("href", "/dashboard/profile");
  expect(
    screen.getByRole("img", { name: "Profile 82% complete" }),
  ).toBeInTheDocument();
});

test("prompts to finish the application until it is submitted", async () => {
  renderOverview({
    _id: "b1",
    userId: "u1",
    status: "pending",
    applicationStatus: "draft",
  });
  expect(
    await screen.findByRole("link", { name: "Continue application" }),
  ).toHaveAttribute("href", "/apply");
});

test("hides the prompt once the application is under review", async () => {
  renderOverview({
    _id: "b1",
    userId: "u1",
    status: "pending",
    applicationStatus: "submitted",
  });
  await screen.findByRole("heading", { name: "Welcome back, Sarah" });
  await new Promise((r) => setTimeout(r, 20));
  expect(
    screen.queryByRole("link", { name: "Continue application" }),
  ).not.toBeInTheDocument();
});

test("invites a rejected applicant to update and re-apply", async () => {
  renderOverview({
    _id: "b1",
    userId: "u1",
    status: "rejected",
    applicationStatus: "submitted",
  });
  expect(
    await screen.findByRole("link", { name: "Update application" }),
  ).toHaveAttribute("href", "/apply");
});
