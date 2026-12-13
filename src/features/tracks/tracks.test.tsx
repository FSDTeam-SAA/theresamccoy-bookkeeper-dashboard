import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import * as http from "@/lib/http";
import { TrackDetailView } from "./components/track-detail";
import { TracksList } from "./components/tracks-list";
import type { Track, TrackDetail } from "./types";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
jest.mock("@/lib/stripe", () => ({
  getStripe: () => null,
  stripeConfigured: () => false,
}));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  getPage: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);

const progress = {
  completedCourses: 1,
  totalCourses: 3,
  capstonePending: false,
  percentage: 33,
  complete: false,
};
const track: Track = {
  _id: "t1",
  name: "Payroll Specialist",
  description: "Master payroll",
  progress,
  completed: false,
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

const step = (id: string, name: string, extra: object = {}) => ({
  courseId: id,
  certificate: null,
  done: false,
  course: { name, level: "beginner", price: 0 },
  ...extra,
});

describe("TracksList", () => {
  it("lists tracks with progress and a credential for completed ones", async () => {
    getData.mockResolvedValue([
      track,
      {
        ...track,
        _id: "t2",
        name: "Tax Specialist",
        completed: true,
        certificateID: "TBM-TRK-2026-ABCD1234",
        progress: { ...progress, percentage: 100, complete: true },
      },
    ] as never);
    wrap(<TracksList />);
    expect(await screen.findByText("Payroll Specialist")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", { name: "Payroll Specialist progress" }),
    ).toHaveAttribute("aria-valuenow", "33");
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("TBM-TRK-2026-ABCD1234")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View track Payroll Specialist" }),
    ).toHaveAttribute("href", "/dashboard/training/tracks/t1");
  });

  it("shows an error", async () => {
    getData.mockRejectedValue(new Error("x"));
    wrap(<TracksList />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});

describe("TrackDetailView", () => {
  const detail: TrackDetail = {
    ...track,
    progress: { ...progress, capstonePending: true },
    courses: [
      step("c1", "Basics", { done: true, certificate: "valid" }),
      step("c2", "Advanced", { certificate: "expiring" }),
      step("c3", "Old Course", {
        certificate: "expired",
        course: { name: "Old Course", level: "advanced", price: 40 },
      }),
    ] as TrackDetail["courses"],
  };

  beforeEach(() => {
    getData.mockImplementation(async (url: string) => {
      if (url === "/track/me/t1") return detail as never;
      if (url === "/course/my/all")
        return [{ _id: "c1" }, { _id: "c2" }] as never;
      return [] as never;
    });
  });

  it("shows ordered steps with certificate states, actions and the capstone notice", async () => {
    wrap(<TrackDetailView id="t1" />);
    const list = await screen.findByRole("list", { name: "Track courses" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Certificate valid");
    expect(items[1]).toHaveTextContent("Certificate expiring");
    expect(items[2]).toHaveTextContent("Certificate expired");
    expect(
      await screen.findByRole("link", { name: "Open course Basics" }),
    ).toHaveAttribute("href", "/dashboard/courses/c1");
    // Not enrolled and paid: Buy.
    expect(
      await screen.findByRole("button", { name: /Buy Old Course for \$40/ }),
    ).toBeInTheDocument();
    expect(
      within(items[2]).getByRole("link", { name: /Renew in Certificates/ }),
    ).toHaveAttribute("href", "/dashboard/certificates");
    expect(screen.getByText(/Capstone assessment pending/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Go to assessments" }),
    ).toHaveAttribute("href", "/dashboard/application");
  });

  it("shows the credential once the track is complete", async () => {
    getData.mockImplementation(async (url: string) =>
      url === "/track/me/t1"
        ? ({
            ...detail,
            completed: true,
            certificateID: "TBM-TRK-2026-ZZZZ9999",
            completedAt: "2026-12-01T00:00:00.000Z",
            progress: {
              ...progress,
              percentage: 100,
              complete: true,
              capstonePending: false,
            },
          } as never)
        : ([] as never),
    );
    wrap(<TrackDetailView id="t1" />);
    expect(
      await screen.findByText("TBM-TRK-2026-ZZZZ9999"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Capstone assessment pending/)).toBeNull();
  });
});
