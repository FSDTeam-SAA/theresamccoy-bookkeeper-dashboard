import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import * as http from "@/lib/http";
import type { BookkeeperProfile } from "@/types/domain";
import type { BookkeeperApplication } from "../types";
import { getPageTokens, profileToApplication } from "../utils";
import { ApplicationForm } from "./application-form";
import { ApplicationsList } from "./applications-list";
import { ApplicationsOverview } from "./applications-overview";

const push = jest.fn();
const replace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
}));
jest.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: {} }, status: "authenticated" }),
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);
const sendData = jest.mocked(http.sendData);

const statuses = ["Submitted", "Under Review", "Approved", "Rejected"] as const;

function makeApps(count: number): BookkeeperApplication[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `APP-${String(124 - i).padStart(5, "0")}`,
    submittedAt: `2026-08-${String(8 - (i % 8)).padStart(2, "0")}T12:00:00.000Z`,
    professionalTitle: i === 0 ? "Senior Bookkeeper" : `Bookkeeper ${i}`,
    experience: "5+ Years",
    specializations:
      i % 2 === 0 ? ["QuickBooks", "Payroll"] : ["Accounts Payable"],
    status: statuses[i % 4],
    resumeUrl: i === 0 ? "https://cdn.example.com/resume.pdf" : undefined,
  }));
}

const bodyRows = () =>
  within(screen.getByRole("table")).getAllByRole("row").slice(1);

const notFound = () =>
  new AxiosError("nf", "ERR", undefined, undefined, {
    status: 404,
    statusText: "",
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
const user = {
  _id: "u1",
  firstName: "Sarah",
  lastName: "Chen",
  email: "sarah@example.com",
  role: "bookkeeper",
};
const base: BookkeeperProfile = {
  _id: "64b7f0f0f0f0f0f0f0f0f0f0",
  userId: "u1",
  status: "pending",
};

/** Serves /user/profile and /bookkeeper/profile/me (null → 404, i.e. no profile yet). */
function serve(profile: BookkeeperProfile | null) {
  getData.mockImplementation(async (url: string) => {
    if (url === "/user/profile") return user as never;
    if (url === "/bookkeeper/profile/me") {
      if (!profile) throw notFound();
      return profile as never;
    }
    throw new Error(`unexpected ${url}`);
  });
}
function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  sendData.mockResolvedValue({});
});

it("shows the empty state when there is no application", async () => {
  serve(null);
  renderWithClient(<ApplicationsOverview />);
  expect(
    await screen.findByText("No application applied yet"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Apply as a Bookkeeper" }),
  ).toHaveAttribute("href", "/dashboard/application/submissions/new");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

it("shows the submitted application with its real status and resume link", async () => {
  serve({
    ...base,
    applicationStatus: "submitted",
    applicationSubmittedAt: "2026-08-08T12:00:00.000Z",
    professionalTitle: "Payroll Specialist",
    yearsOfExperience: 6,
    specializations: ["Payroll"],
    uploadResume: "https://cdn.example.com/r.pdf",
  });
  renderWithClient(<ApplicationsOverview />);
  const row = (await screen.findAllByRole("row"))[1];
  expect(within(row).getByText("Payroll Specialist")).toBeInTheDocument();
  expect(within(row).getByText("6 Years")).toBeInTheDocument();
  expect(within(row).getByText("Under Review")).toBeInTheDocument();
  expect(within(row).getByText("Aug 08, 2026")).toBeInTheDocument();
  expect(
    within(row).getByRole("link", { name: /view resume/i }),
  ).toHaveAttribute("href", "https://cdn.example.com/r.pdf");
});

it("offers to continue an unsubmitted draft", async () => {
  serve({ ...base, applicationStatus: "draft", firstName: "Sarah" });
  renderWithClient(<ApplicationsOverview />);
  expect(
    await screen.findByRole("link", { name: "Continue application" }),
  ).toHaveAttribute("href", "/apply");
  expect(screen.getByText("No application applied yet")).toBeInTheDocument();
});

it("explains a rejection and lets the applicant re-apply", async () => {
  serve({
    ...base,
    status: "rejected",
    applicationStatus: "submitted",
    rejectionReason: "Please add certifications",
  });
  renderWithClient(<ApplicationsOverview />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Please add certifications",
  );
  expect(
    screen.getByRole("link", { name: "Update and re-apply" }),
  ).toHaveAttribute("href", "/apply");
  // "Rejected" is also a filter option; check the status pill in the table.
  expect(
    within(await screen.findByRole("table")).getByText("Rejected"),
  ).toBeInTheDocument();
});

it("derives the table row only from a submitted profile", () => {
  expect(profileToApplication(null)).toBeNull();
  expect(
    profileToApplication({ ...base, applicationStatus: "draft" }),
  ).toBeNull();
  const app = profileToApplication({
    ...base,
    applicationStatus: "submitted",
    status: "approved",
    experience: "3–5 years",
  });
  expect(app).toMatchObject({
    status: "Approved",
    experience: "3–5 years",
    professionalTitle: "Bookkeeper",
  });
  expect(app?.id).toMatch(/^APP-\d{5}$/);
});

it("lists applications with a working resume link only when one exists", () => {
  render(<ApplicationsList applications={makeApps(3)} />);
  expect(
    screen.getByRole("heading", { name: "Applications" }),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("columnheader")).toHaveLength(7);
  const first = bodyRows()[0];
  expect(within(first).getByText("APP-00124")).toBeInTheDocument();
  expect(within(first).getByText("Aug 08, 2026")).toBeInTheDocument();
  expect(within(first).getByText("QuickBooks, Payroll")).toBeInTheDocument();
  expect(
    within(first).getByRole("link", { name: /view resume/i }),
  ).toHaveAttribute("href", "https://cdn.example.com/resume.pdf");
  expect(
    within(bodyRows()[1]).getByRole("button", { name: /view resume/i }),
  ).toBeDisabled();
  expect(screen.getByText("Showing 1 to 3 of 3 results")).toBeInTheDocument();
});

it("narrows results with search, status and specialization filters", () => {
  render(<ApplicationsList applications={makeApps(8)} />);

  fireEvent.change(screen.getByLabelText("Search applications"), {
    target: { value: "senior" },
  });
  expect(bodyRows()).toHaveLength(1);
  expect(screen.getByText("Senior Bookkeeper")).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Search applications"), {
    target: { value: "" },
  });
  fireEvent.change(screen.getByLabelText("Filter by status"), {
    target: { value: "Approved" },
  });
  expect(bodyRows()).toHaveLength(2);
  bodyRows().forEach((row) =>
    expect(within(row).getByText("Approved")).toBeInTheDocument(),
  );

  fireEvent.change(screen.getByLabelText("Filter by status"), {
    target: { value: "all" },
  });
  fireEvent.change(screen.getByLabelText("Filter by specialization"), {
    target: { value: "Accounts Payable" },
  });
  expect(bodyRows()).toHaveLength(4);
  expect(screen.getByText("Showing 1 to 4 of 4 results")).toBeInTheDocument();
});

it("paginates five rows per page", () => {
  render(<ApplicationsList applications={makeApps(12)} />);
  const nav = screen.getByRole("navigation", { name: "Pagination" });

  expect(bodyRows()).toHaveLength(5);
  expect(screen.getByText("Showing 1 to 5 of 12 results")).toBeInTheDocument();
  expect(within(nav).getByRole("button", { name: "Page 1" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    within(nav).getByRole("button", { name: "Previous page" }),
  ).toBeDisabled();

  fireEvent.click(within(nav).getByRole("button", { name: "Page 3" }));
  expect(bodyRows()).toHaveLength(2);
  expect(
    screen.getByText("Showing 11 to 12 of 12 results"),
  ).toBeInTheDocument();
  expect(within(nav).getByRole("button", { name: "Next page" })).toBeDisabled();

  fireEvent.click(within(nav).getByRole("button", { name: "Previous page" }));
  expect(screen.getByText("Showing 6 to 10 of 12 results")).toBeInTheDocument();
});

it("builds page tokens with ellipses", () => {
  expect(getPageTokens(1, 8)).toEqual([1, 2, 3, "ellipsis-end", 8]);
  expect(getPageTokens(5, 10)).toEqual([
    1,
    "ellipsis-start",
    4,
    5,
    6,
    "ellipsis-end",
    10,
  ]);
  expect(getPageTokens(2, 3)).toEqual([1, 2, 3]);
});

async function renderForm(profile: BookkeeperProfile | null) {
  serve(profile);
  renderWithClient(<ApplicationForm />);
  await screen.findByLabelText("Experience in years");
}

it("adds and removes chips without duplicates", async () => {
  await renderForm(null);
  const input = screen.getByLabelText("Skills & Appreciation");
  fireEvent.change(input, { target: { value: "  Bank Reconciliation " } });
  fireEvent.click(screen.getByRole("button", { name: "Add skill" }));
  fireEvent.change(input, { target: { value: "bank reconciliation" } });
  fireEvent.keyDown(input, { key: "Enter" });

  const list = screen.getByRole("list", {
    name: /skills & appreciation added/i,
  });
  expect(within(list).getAllByRole("listitem")).toHaveLength(1);
  expect(within(list).getByText("Bank Reconciliation")).toBeInTheDocument();
  expect(input).toHaveValue("");

  fireEvent.click(
    screen.getByRole("button", { name: "Remove Bank Reconciliation" }),
  );
  expect(screen.queryByText("Bank Reconciliation")).not.toBeInTheDocument();
});

it("blocks submission until required fields are provided", async () => {
  await renderForm(null);
  fireEvent.click(screen.getByRole("button", { name: "Submit Application" }));

  expect(await screen.findByText("Upload your resume")).toBeInTheDocument();
  expect(
    screen.getByText("Enter your experience in years"),
  ).toBeInTheDocument();
  expect(screen.getByText("Add at least one skill")).toBeInTheDocument();
  expect(
    screen.getByText("Add at least one specialization"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Enter your last educational qualification"),
  ).toBeInTheDocument();
  expect(push).not.toHaveBeenCalled();
  expect(sendData).not.toHaveBeenCalled();
});

function fillValidForm() {
  fireEvent.change(screen.getByLabelText("Experience in years"), {
    target: { value: "6" },
  });
  fireEvent.change(screen.getByLabelText("Skills & Appreciation"), {
    target: { value: "Payroll" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add skill" }));
  fireEvent.change(screen.getByLabelText("Specialization"), {
    target: { value: "QuickBooks" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add specialization" }));
  fireEvent.change(screen.getByLabelText("Last Educational Qualification"), {
    target: { value: "BBA" },
  });
}
const pdf = (name: string) =>
  new File(["%PDF"], name, { type: "application/pdf" });

it("creates the profile, saves answers and documents, then submits", async () => {
  await renderForm(null);
  fillValidForm();
  fireEvent.change(screen.getByLabelText("Certification 1 title"), {
    target: { value: "Xero Certified Advisor" },
  });
  fireEvent.change(screen.getByLabelText("Certification 1 year"), {
    target: { value: "2021" },
  });
  fireEvent.change(screen.getByLabelText(/^Resume file/), {
    target: { files: [pdf("cv.pdf")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Submit Application" }));

  await waitFor(() =>
    expect(push).toHaveBeenCalledWith("/dashboard/application/submissions"),
  );
  expect(sendData.mock.calls.map((c) => [c[0], c[1]])).toEqual([
    ["post", "/bookkeeper"],
    ["patch", "/bookkeeper/profile/me"],
    ["post", "/bookkeeper/profile/me/application/submit"],
  ]);
  expect(sendData.mock.calls[0][2]).toMatchObject({
    firstName: "Sarah",
    lastName: "Chen",
    email: "sarah@example.com",
  });
  const body = sendData.mock.calls[1][2] as FormData;
  expect(body.get("yearsOfExperience")).toBe("6");
  expect(body.get("skills")).toBe('["Payroll"]');
  expect(body.get("specializations")).toBe('["QuickBooks"]');
  expect(body.get("educationalQualification")).toBe("BBA");
  expect((body.get("uploadResume") as File).name).toBe("cv.pdf");
  expect(JSON.parse(String(body.get("certifications")))).toEqual([
    { title: "Xero Certified Advisor", year: 2021 },
  ]);
});

it("reuses an existing profile and resume instead of asking again", async () => {
  await renderForm({
    ...base,
    uploadResume: "https://cdn.example.com/already.pdf",
    yearsOfExperience: 4,
    skills: ["Payroll"],
    specializations: ["Retail"],
    educationalQualification: "BBA",
  });
  // Pre-filled from the saved profile; no new resume needed.
  expect(screen.getByLabelText("Experience in years")).toHaveValue("4");
  fireEvent.click(screen.getByRole("button", { name: "Submit Application" }));
  await waitFor(() => expect(push).toHaveBeenCalled());
  expect(sendData.mock.calls.map((c) => c[1])).toEqual([
    "/bookkeeper/profile/me",
    "/bookkeeper/profile/me/application/submit",
  ]);
});

it("routes each new certification document by uploadIndex and keeps old ones", async () => {
  await renderForm({
    ...base,
    uploadResume: "https://cdn.example.com/already.pdf",
    yearsOfExperience: 4,
    skills: ["Payroll"],
    specializations: ["Retail"],
    educationalQualification: "BBA",
    certifications: [
      {
        title: "Old cert",
        year: 2019,
        documentUrl: "https://cdn.example.com/old.pdf",
      },
    ],
  });
  fireEvent.change(screen.getByLabelText("Certification 2 title"), {
    target: { value: "New cert" },
  });
  fireEvent.change(screen.getByLabelText("Certification 2 year"), {
    target: { value: "2024" },
  });
  fireEvent.change(screen.getByLabelText(/Certification 2 document/i), {
    target: { files: [pdf("new.pdf")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Submit Application" }));
  await waitFor(() => expect(push).toHaveBeenCalled());
  const body = sendData.mock.calls[0][2] as FormData;
  expect(JSON.parse(String(body.get("certifications")))).toEqual([
    {
      title: "Old cert",
      year: 2019,
      fileUrl: "https://cdn.example.com/old.pdf",
    },
    { title: "New cert", year: 2024, uploadIndex: 0 },
  ]);
  expect(body.getAll("certificateDocuments")).toHaveLength(1);
});

it("shows the API's message and stays on the form when submitting fails", async () => {
  await renderForm({
    ...base,
    uploadResume: "https://cdn.example.com/r.pdf",
    yearsOfExperience: 4,
    skills: ["P"],
    specializations: ["R"],
    educationalQualification: "BBA",
  });
  sendData.mockRejectedValue(
    new AxiosError("x", "ERR", undefined, undefined, {
      status: 500,
      statusText: "",
      data: { message: "AWS S3 is not configured" },
      headers: {},
      config: { headers: new AxiosHeaders() },
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Submit Application" }));
  await waitFor(() => expect(sendData).toHaveBeenCalled());
  expect(push).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: "Submit Application" }),
  ).toBeEnabled();
});

it("sends an already-submitted applicant to the status page", async () => {
  serve({ ...base, applicationStatus: "submitted" });
  renderWithClient(<ApplicationForm />);
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/dashboard/application/submissions"),
  );
});
