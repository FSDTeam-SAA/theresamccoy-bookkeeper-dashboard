import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as http from "@/lib/http";
import { DocumentsVault } from "./components/documents-vault";
import type { VaultDocument } from "./types";

jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getPage: jest.fn(),
  sendData: jest.fn(),
}));
const getPage = jest.mocked(http.getPage);
const sendData = jest.mocked(http.sendData);

const doc: VaultDocument = {
  _id: "d1",
  title: "My resume",
  category: "resume",
  engagementId: null,
  ownerId: "u1",
  versionCount: 2,
  latest: {
    originalName: "cv.pdf",
    mime: "application/pdf",
    size: 2048,
    uploadedAt: "2026-12-01T00:00:00.000Z",
  },
};

const renderVault = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <DocumentsVault />
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  getPage.mockResolvedValue({
    data: [doc],
    meta: { page: 1, limit: 50, total: 1 },
  });
});

it("lists documents with category, size and version", async () => {
  renderVault();
  expect(await screen.findByText("My resume")).toBeInTheDocument();
  expect(screen.getByText(/Resume · 2 KB/)).toBeInTheDocument();
  expect(screen.getByText(/v2/)).toBeInTheDocument();
});

it("shows an empty state", async () => {
  getPage.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 50, total: 0 },
  });
  renderVault();
  expect(await screen.findByText(/No documents yet/)).toBeInTheDocument();
});

it("uploads a file as multipart with the chosen category", async () => {
  sendData.mockResolvedValue(doc);
  renderVault();
  await screen.findByText("My resume");
  fireEvent.change(screen.getByLabelText("Category for new upload"), {
    target: { value: "contract" },
  });
  const file = new File(["x"], "c.pdf", { type: "application/pdf" });
  fireEvent.change(screen.getByLabelText("Upload document"), {
    target: { files: [file] },
  });
  await waitFor(() => expect(sendData).toHaveBeenCalled());
  const [method, url, body] = sendData.mock.calls[0];
  expect([method, url]).toEqual(["post", "/documents"]);
  expect((body as FormData).get("category")).toBe("contract");
  expect((body as FormData).get("file")).toBeInstanceOf(File);
});

it("shows the server's message when an upload fails", async () => {
  sendData.mockRejectedValue(new Error("boom"));
  renderVault();
  await screen.findByText("My resume");
  fireEvent.change(screen.getByLabelText("Upload document"), {
    target: { files: [new File(["x"], "c.pdf", { type: "application/pdf" })] },
  });
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});
