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
jest.mock("sonner", () => ({ toast: { error: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { get: jest.fn() } }));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  getPage: jest.fn(),
}));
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
