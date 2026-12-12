import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as http from "@/lib/http";
import { EngagementTable } from "./components/engagement-table";
import { ProjectDetail } from "./components/project-detail";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
jest.mock("@/lib/api", () => ({ api: { get: jest.fn(), delete: jest.fn() } }));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  getPage: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);
const getPage = jest.mocked(http.getPage);
const sendData = jest.mocked(http.sendData);

const base = {
  _id: "64b000000000000000000001",
  status: "active",
  paymentStatus: "paid",
  projectTitle: "Cleanup",
  projectDetails: "Fix the books",
  projectValueCents: 240000,
  createdAt: "2026-12-01T00:00:00.000Z",
  businessId: { firstName: "Verde", lastName: "Co" },
  scopeSummary: [],
  projectFiles: [],
  timeline: [],
  milestones: [
    {
      _id: "m1",
      title: "Import data",
      status: "pending",
      dueDate: "2026-12-20T00:00:00.000Z",
    },
    {
      _id: "m2",
      title: "Reconcile",
      status: "done",
      completedAt: "2026-12-10T00:00:00.000Z",
    },
  ],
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
  getPage.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 50, total: 0 },
  });
});

describe("EngagementTable", () => {
  it("lists engagements; contracts awaiting me link to signing", async () => {
    getData.mockResolvedValue([
      base,
      {
        ...base,
        _id: "64b000000000000000000002",
        status: "contacted",
        projectTitle: "Payroll",
      },
    ] as never);
    wrap(<EngagementTable />);
    expect(await screen.findByText("Cleanup")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign" })).toHaveAttribute(
      "href",
      "/dashboard/requests/contracts/64b000000000000000000002#sign",
    );
    expect(screen.getByRole("link", { name: "Active" })).toBeInTheDocument();
  });

  it("explains the empty state", async () => {
    getData.mockResolvedValue([] as never);
    wrap(<EngagementTable />);
    expect(await screen.findByText(/No engagements yet/)).toBeInTheDocument();
  });
});

describe("ProjectDetail", () => {
  it("shows milestones and lets the bookkeeper change status", async () => {
    getData.mockResolvedValue(base as never);
    sendData.mockResolvedValue({});
    wrap(<ProjectDetail id={base._id} />);
    expect(await screen.findByText("1 of 2 done")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Status of Import data"), {
      target: { value: "in_progress" },
    });
    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith(
        "patch",
        `/engagement/${base._id}/milestones/m1`,
        { status: "in_progress" },
      ),
    );
  });

  it("is read-only once the project is completed", async () => {
    getData.mockResolvedValue({ ...base, status: "completed" } as never);
    wrap(<ProjectDetail id={base._id} />);
    await screen.findByText("1 of 2 done");
    expect(
      screen.queryByLabelText("Status of Import data"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Upload deliverable" }),
    ).not.toBeInTheDocument();
  });

  it("hides project tools until the contract is paid and active", async () => {
    getData.mockResolvedValue({
      ...base,
      status: "awaiting_payment",
      paymentStatus: "unpaid",
    } as never);
    wrap(<ProjectDetail id={base._id} />);
    expect(
      await screen.findByText(/Waiting for the business owner to pay/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Milestones")).not.toBeInTheDocument();
  });
});
