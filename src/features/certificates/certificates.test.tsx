import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as http from "@/lib/http";
import { api } from "@/lib/api";
import { CertificateDetail } from "./components/certificate-detail";
import { CertificatesList } from "./components/certificates-list";
import type { Certificate } from "./types";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("sonner", () => ({ toast: { error: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { get: jest.fn() } }));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  getPage: jest.fn(),
  sendData: jest.fn(),
}));
const sendData = jest.mocked(http.sendData);
const getData = jest.mocked(http.getData);
const getPage = jest.mocked(http.getPage);

const cert: Certificate = {
  _id: "k1",
  title: "Payroll — Certificate of Completion",
  certificateID: "TBM-2026-AB12CD34",
  issueDate: "2026-12-01T00:00:00.000Z",
  bookkeeperId: { firstName: "Ada", lastName: "Lovelace" },
  courseId: { name: "Payroll Fundamentals", instructor: "Sam" },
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
  URL.createObjectURL = jest.fn(() => "blob:x");
  URL.revokeObjectURL = jest.fn();
});

describe("CertificatesList", () => {
  it("lists earned certificates and badges", async () => {
    getPage.mockResolvedValue({
      data: [cert],
      meta: { page: 1, limit: 50, total: 1 },
    });
    getData.mockResolvedValue([
      {
        key: "k",
        name: "First Certificate",
        kind: "milestone",
        earnedAt: "2026-12-01",
      },
    ] as never);
    wrap(<CertificatesList />);
    expect(await screen.findByText("Payroll Fundamentals")).toBeInTheDocument();
    expect(screen.getByText("TBM-2026-AB12CD34")).toBeInTheDocument();
    expect(await screen.findByText("First Certificate")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /View certificate for Payroll/ }),
    ).toHaveAttribute("href", "/dashboard/certificates/k1");
  });

  it("explains how to earn the first certificate", async () => {
    getPage.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 50, total: 0 },
    });
    getData.mockResolvedValue([] as never);
    wrap(<CertificatesList />);
    expect(
      await screen.findByText(/appears here automatically/),
    ).toBeInTheDocument();
  });

  it("downloads the PDF through the authenticated API", async () => {
    getPage.mockResolvedValue({
      data: [cert],
      meta: { page: 1, limit: 50, total: 1 },
    });
    getData.mockResolvedValue([] as never);
    jest.mocked(api.get).mockResolvedValue({ data: new Blob(["pdf"]) });
    wrap(<CertificatesList />);
    fireEvent.click(
      await screen.findByRole("button", { name: /Download PDF certificate/ }),
    );
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/certificate/k1/pdf",
        expect.objectContaining({ responseType: "blob" }),
      ),
    );
  });
});

describe("CertificateDetail", () => {
  it("shows the holder and ID, and a friendly error when missing", async () => {
    getData.mockResolvedValueOnce(cert as never);
    const { unmount } = wrap(<CertificateDetail id="k1" />);
    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText(/ID: TBM-2026-AB12CD34/)).toBeInTheDocument();
    unmount();
    getData.mockRejectedValueOnce(new Error("nope"));
    wrap(<CertificateDetail id="zzz" />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});

const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();
const listOf = (...certs: Certificate[]) =>
  getPage.mockResolvedValue({
    data: certs,
    meta: { page: 1, limit: 50, total: certs.length },
  });
const renewButton = /^Renew certificate/;
const confirmButton = /Restart course and renew/;

describe("certificate status and renewal", () => {
  beforeEach(() => getData.mockResolvedValue([] as never));

  it("shows Never expires, Valid until, Expiring and Expired badges", async () => {
    listOf(
      { ...cert, _id: "a", courseId: { name: "A" } },
      { ...cert, _id: "b", courseId: { name: "B" }, expiresAt: inDays(200) },
      { ...cert, _id: "c", courseId: { name: "C" }, expiresAt: inDays(30) },
      { ...cert, _id: "d", courseId: { name: "D" }, expiresAt: inDays(-3) },
    );
    wrap(<CertificatesList />);
    expect(await screen.findByText("Never expires")).toBeInTheDocument();
    expect(screen.getByText(/^Valid until /)).toBeInTheDocument();
    expect(screen.getByText(/^Expiring /)).toBeInTheDocument();
    expect(screen.getByText(/^Expired /)).toBeInTheDocument();
    // Renew only when expiring or expired.
    expect(screen.getAllByRole("button", { name: renewButton })).toHaveLength(
      2,
    );
  });

  it("confirms, renews and routes to the course", async () => {
    listOf({ ...cert, expiresAt: inDays(10) });
    sendData.mockResolvedValue({ courseId: "c9" } as never);
    wrap(<CertificatesList />);
    fireEvent.click(await screen.findByRole("button", { name: renewButton }));
    expect(
      await screen.findByText(/restarts your progress/),
    ).toBeInTheDocument();
    expect(sendData).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: confirmButton }));
    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith("post", "/certificate/k1/renew"),
    );
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/dashboard/courses/c9"),
    );
  });

  it("shows the server's 409 when renewal is not open yet", async () => {
    listOf({ ...cert, expiresAt: inDays(10) });
    sendData.mockRejectedValue(
      Object.assign(new Error("x"), {
        isAxiosError: true,
        response: {
          status: 409,
          data: {
            message: "Renewal opens 60 days before the certificate expires",
          },
        },
      }),
    );
    wrap(<CertificatesList />);
    fireEvent.click(await screen.findByRole("button", { name: renewButton }));
    fireEvent.click(screen.getByRole("button", { name: confirmButton }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Renewal opens 60 days/,
    );
    expect(push).not.toHaveBeenCalled();
  });
});
