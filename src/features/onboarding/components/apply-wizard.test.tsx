import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { toast } from "sonner";
import * as http from "@/lib/http";
import type { BookkeeperProfile } from "@/types/domain";
import { ApplyWizard } from "./apply-wizard";
import { useOnboardingStore } from "../store";

const push = jest.fn();
const replace = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
jest.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: {} }, status: "authenticated" }),
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);
const sendData = jest.mocked(http.sendData);

const notFound = () =>
  new AxiosError("nf", "ERR", undefined, undefined, {
    status: 404, statusText: "", data: {}, headers: {}, config: { headers: new AxiosHeaders() },
  });
const serverError = (message: string) =>
  new AxiosError("fail", "ERR", undefined, undefined, {
    status: 400, statusText: "", data: { message }, headers: {}, config: { headers: new AxiosHeaders() },
  });

function renderWizard(profile: BookkeeperProfile | null) {
  getData.mockImplementation(async () => {
    if (!profile) throw notFound();
    return profile;
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ApplyWizard />
    </QueryClientProvider>,
  );
}

const base: BookkeeperProfile = { _id: "b1", userId: "u1", status: "pending" };

function fillRequiredPersonal() {
  const values: Record<string, string> = {
    "First Name *": "Savannah",
    "Last Name *": "Nguyen",
    "City *": "Austin",
    "State *": "Texas",
  };
  for (const [label, value] of Object.entries(values))
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  jest.clearAllMocks();
  useOnboardingStore.getState().reset();
  window.scrollTo = jest.fn();
  sendData.mockResolvedValue({ _id: "b1" });
});

it("starts a new applicant on step 1 and blocks Next until required fields are valid", async () => {
  renderWizard(null);
  expect(await screen.findByRole("heading", { name: "Personal information" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() =>
    expect(screen.getByLabelText("First Name *")).toHaveAttribute("aria-invalid", "true"),
  );
  expect(sendData).not.toHaveBeenCalled();
});

it("saves step 1 to the API, then moves to Experience", async () => {
  renderWizard(null);
  await screen.findByRole("heading", { name: "Personal information" });
  fillRequiredPersonal();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByRole("heading", { name: "Professional experience" })).toBeInTheDocument();
  expect(sendData).toHaveBeenCalledWith(
    "post",
    "/bookkeeper",
    expect.objectContaining({ firstName: "Savannah", city: "Austin", state: "Texas" }),
  );
  expect(useOnboardingStore.getState().profileId).toBe("b1");
});

it("stays on the step and reports the error when saving fails", async () => {
  renderWizard(null);
  await screen.findByRole("heading", { name: "Personal information" });
  sendData.mockRejectedValue(serverError("Bookkeeper profile already exists"));
  fillRequiredPersonal();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Bookkeeper profile already exists"));
  expect(screen.getByRole("heading", { name: "Personal information" })).toBeInTheDocument();
  // The button is usable again for a retry.
  expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
});

it("resumes at the first step without saved data and pre-fills earlier steps", async () => {
  renderWizard({
    ...base,
    firstName: "Savannah", lastName: "Nguyen", city: "Austin", state: "TX",
    industryExperience: "Technology & SaaS", educationalQualification: "Other",
  });
  expect(await screen.findByRole("heading", { name: "Skills & software proficiency" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  await screen.findByRole("heading", { name: "Professional experience" });
  expect(screen.getByLabelText("Technology & SaaS")).toBeChecked();
  expect(useOnboardingStore.getState().profileId).toBe("b1");
});

it("sends an already-submitted applicant to the status page", async () => {
  renderWizard({ ...base, applicationStatus: "submitted", status: "pending" });
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard/application/submissions"));
  expect(screen.queryByRole("heading", { name: "Personal information" })).not.toBeInTheDocument();
});

it("lets a rejected applicant start over", async () => {
  renderWizard({ ...base, applicationStatus: "submitted", status: "rejected", firstName: "A", city: "C", state: "S" });
  expect(await screen.findByRole("heading", { name: "Professional experience" })).toBeInTheDocument();
  expect(replace).not.toHaveBeenCalled();
});

it("shows an error state with retry when the application can't be loaded", async () => {
  getData.mockRejectedValue(new Error("boom"));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><ApplyWizard /></QueryClientProvider>);
  expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t load your application");
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
});
