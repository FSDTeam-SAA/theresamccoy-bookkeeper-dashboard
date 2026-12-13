import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as http from "@/lib/http";
import { ContractDetail } from "./components/contract-detail";
import { ContractRequests } from "./components/contract-requests";
import { InterviewRequests } from "./components/interview-requests";
import { MeetingLinks } from "./components/meeting-links";
import type { ApiEngagement } from "./types";

const push = jest.fn();
jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/dashboard/requests/contracts/e1",
}));
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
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

const page = (data: unknown[]) => ({
  data,
  meta: { page: 1, limit: 50, total: data.length },
});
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

const contract = (over: Partial<ApiEngagement> = {}): ApiEngagement => ({
  _id: "e1",
  status: "contacted",
  paymentStatus: "unpaid",
  projectTitle: "Cleanup",
  projectDetails: "Fix the books",
  contractText: "Terms here",
  projectValueCents: 240000,
  createdAt: "2026-12-01T00:00:00.000Z",
  businessId: { firstName: "Verde", lastName: "Co" },
  scopeSummary: [{ title: "Chart of accounts", status: "Pending" }],
  projectFiles: [],
  timeline: [],
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe("InterviewRequests", () => {
  const req = {
    _id: "r1",
    status: "pending",
    projectTitle: "E-commerce setup",
    projectValue: 2400,
    createdAt: "2026-12-01T00:00:00.000Z",
    businessId: { businessName: "Verde Hospitality" },
  };

  it("accepts a pending request through the API", async () => {
    getPage.mockResolvedValue(page([req]) as never);
    sendData.mockResolvedValue({});
    wrap(<InterviewRequests />);
    expect(await screen.findByText("Verde Hospitality")).toBeInTheDocument();
    expect(screen.getByText("$2,400")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept Interview" }));
    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith("patch", "/request/accept/r1"),
    );
  });

  it("shows the outcome of an answered request instead of buttons", async () => {
    getPage.mockResolvedValue(page([{ ...req, status: "accepted" }]) as never);
    wrap(<InterviewRequests />);
    expect(await screen.findByText("Interview accepted")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject" }),
    ).not.toBeInTheDocument();
  });
});

describe("ContractRequests", () => {
  it("offers Sign only for contracts awaiting my signature", async () => {
    getData.mockResolvedValue([
      contract(),
      contract({
        _id: "e2",
        status: "bookkeeper_signed",
        projectTitle: "Other",
      }),
    ] as never);
    wrap(<ContractRequests />);
    expect(
      await screen.findByRole("link", { name: "Sign contract: Cleanup" }),
    ).toHaveAttribute("href", "/dashboard/requests/contracts/e1#sign");
    expect(
      screen.queryByRole("link", { name: "Sign contract: Other" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Awaiting business signature")).toBeInTheDocument();
  });
});

describe("ContractDetail", () => {
  it("requires a name and agreement, then signs with the typed signature", async () => {
    getData.mockResolvedValue(contract() as never);
    sendData.mockResolvedValue({});
    wrap(<ContractDetail id="e1" />);
    const button = await screen.findByRole("button", {
      name: "Sign and accept",
    });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Type your full legal name/), {
      target: { value: "Ada Lovelace" },
    });
    fireEvent.click(screen.getByLabelText(/I have read and agree/));
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith("post", "/engagement/e1/sign", {
        signature: "Ada Lovelace",
        accepted: true,
      }),
    );
  });

  it("offers DocuSign instead of the typed name when the API says it is live", async () => {
    getData.mockImplementation((async (path: string) =>
      path === "/engagement/signing-mode"
        ? { method: "docusign" }
        : contract()) as never);
    wrap(<ContractDetail id="e1" />);

    expect(
      await screen.findByRole("button", {
        name: "Review and sign with DocuSign",
      }),
    ).toBeEnabled();
    expect(
      screen.queryByLabelText(/Type your full legal name/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign and accept" }),
    ).not.toBeInTheDocument();
    // Declining stays available.
    expect(screen.getByRole("button", { name: "Decline" })).toBeInTheDocument();
  });

  it("shows the server's message if signing is refused", async () => {
    getData.mockResolvedValue(contract() as never);
    sendData.mockRejectedValue(
      Object.assign(new Error("x"), {
        isAxiosError: true,
        response: {
          status: 409,
          data: { message: "Contract cannot be signed at this stage" },
        },
      }),
    );
    wrap(<ContractDetail id="e1" />);
    fireEvent.change(
      await screen.findByLabelText(/Type your full legal name/),
      { target: { value: "Ada L" } },
    );
    fireEvent.click(screen.getByLabelText(/I have read and agree/));
    fireEvent.click(screen.getByRole("button", { name: "Sign and accept" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /cannot be signed/,
    );
  });

  it("hides the signing form once signed", async () => {
    getData.mockResolvedValue(
      contract({
        status: "bookkeeper_signed",
        bookkeeperSignedAt: "2026-12-02T00:00:00.000Z",
      }) as never,
    );
    wrap(<ContractDetail id="e1" />);
    expect(
      (await screen.findAllByText("Awaiting business signature")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: "Sign and accept" }),
    ).not.toBeInTheDocument();
  });
});

describe("MeetingLinks", () => {
  const meeting = {
    _id: "m1",
    date: "2026-12-20",
    time: "10:00 AM",
    status: "scheduled",
    requestId: { projectTitle: "Interview A" },
    businessId: { businessName: "Verde" },
  };

  it("renders a join link only for http(s) URLs", async () => {
    getPage.mockResolvedValue(
      page([
        { ...meeting, meetingLink: "https://meet.example.com/x" },
        {
          ...meeting,
          _id: "m2",
          requestId: { projectTitle: "Bad" },
          meetingLink: "javascript:alert(1)",
        },
      ]) as never,
    );
    wrap(<MeetingLinks />);
    const links = await screen.findAllByRole("link", { name: "Join meeting" });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "https://meet.example.com/x");
  });

  it("marks a meeting done", async () => {
    getPage.mockResolvedValue(
      page([
        { ...meeting, meetingLink: "https://meet.example.com/x" },
      ]) as never,
    );
    sendData.mockResolvedValue({});
    wrap(<MeetingLinks />);
    fireEvent.click(await screen.findByRole("button", { name: "Mark done" }));
    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith(
        "patch",
        "/meeting-schedule/m1/status",
        { status: "completed" },
      ),
    );
  });
});
