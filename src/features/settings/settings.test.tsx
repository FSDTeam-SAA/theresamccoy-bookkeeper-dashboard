import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { signOut } from "next-auth/react";
import * as http from "@/lib/http";
import { PasswordForm } from "./components/password-form";
import { PersonalInfoForm } from "./components/personal-info-form";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: {} }, status: "authenticated" }),
  signOut: jest.fn(),
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  sendData: jest.fn(),
}));

const getData = jest.mocked(http.getData);
const sendData = jest.mocked(http.sendData);

const user = {
  _id: "u1",
  firstName: "Sarah",
  lastName: "Chen",
  email: "sarah@example.com",
  phoneNumber: "+1 222 155 0470",
  role: "bookkeeper",
};
const profile = { _id: "b1", userId: "u1", status: "approved", firstName: "Sarah", lastName: "Chen", phoneNumber: "+1 222 155 0470" };

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function mockApi(withProfile: boolean) {
  getData.mockImplementation(async (url: string) => {
    if (url === "/user/profile") return user;
    if (url === "/bookkeeper/profile/me") {
      if (withProfile) return profile;
      throw new AxiosError("nf", "ERR", undefined, undefined, {
        status: 404, statusText: "", data: {}, headers: {}, config: { headers: new AxiosHeaders() },
      });
    }
    throw new Error(`unexpected ${url}`);
  });
  sendData.mockResolvedValue({});
}

const apiError = (status: number, data: unknown) =>
  new AxiosError("fail", "ERR", undefined, undefined, {
    status, statusText: "", data, headers: {}, config: { headers: new AxiosHeaders() },
  });

beforeEach(() => jest.clearAllMocks());

describe("personal information", () => {
  it("loads the account into the form and keeps email read-only", async () => {
    mockApi(true);
    renderWithClient(<PersonalInfoForm />);
    expect(await screen.findByLabelText("First Name")).toHaveValue("Sarah");
    expect(screen.getByLabelText("Email Address")).toHaveValue("sarah@example.com");
    expect(screen.getByLabelText("Email Address")).toHaveAttribute("readonly");
    // Nothing to save until something changes.
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  });

  it("saves through the bookkeeper profile so the marketplace stays in sync", async () => {
    mockApi(true);
    renderWithClient(<PersonalInfoForm />);
    fireEvent.change(await screen.findByLabelText("Last Name"), { target: { value: "Chen-Lee" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(sendData).toHaveBeenCalled());
    const [method, url, body] = sendData.mock.calls[0] as [string, string, FormData];
    expect([method, url]).toEqual(["patch", "/bookkeeper/profile/me"]);
    expect(body.get("lastName")).toBe("Chen-Lee");
    expect(body.get("firstName")).toBe("Sarah");
  });

  it("falls back to the account endpoint before a profile exists", async () => {
    mockApi(false);
    renderWithClient(<PersonalInfoForm />);
    fireEvent.change(await screen.findByLabelText("First Name"), { target: { value: "Sara" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(sendData).toHaveBeenCalled());
    expect(sendData.mock.calls[0].slice(0, 2)).toEqual(["put", "/user/profile"]);
  });

  it("shows server validation errors on the field", async () => {
    mockApi(true);
    sendData.mockRejectedValue(
      apiError(400, { message: "Validation Error", errorSources: [{ path: "phoneNumber", message: "phoneNumber must be a valid phone number" }] }),
    );
    renderWithClient(<PersonalInfoForm />);
    fireEvent.change(await screen.findByLabelText("Phone Number"), { target: { value: "+1 555 000 1111" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(await screen.findByText("phoneNumber must be a valid phone number")).toBeInTheDocument();
  });

  it("offers a retry when the details can't be loaded", async () => {
    getData.mockRejectedValue(apiError(500, {}));
    renderWithClient(<PersonalInfoForm />);
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t load your details");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("password", () => {
  const fill = (current: string, next: string) => {
    fireEvent.change(screen.getByLabelText("Current Password"), { target: { value: current } });
    fireEvent.change(screen.getByLabelText("New Password"), { target: { value: next } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: next } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  };

  it("changes the password with the API's field names and signs out", async () => {
    sendData.mockResolvedValue({});
    renderWithClient(<PasswordForm />);
    fill("OldPassw0rd", "NewPassw0rd");
    await waitFor(() => expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/login" }));
    expect(sendData).toHaveBeenCalledWith("post", "/auth/change-password", {
      oldPassword: "OldPassw0rd",
      newPassword: "NewPassw0rd",
    });
  });

  it("reports a wrong current password on its field and stays signed in", async () => {
    sendData.mockRejectedValue(apiError(400, { message: "Invalid old password", errorSources: [{ path: "", message: "Invalid old password" }] }));
    renderWithClient(<PasswordForm />);
    fill("WrongPassw0rd", "NewPassw0rd");
    expect(await screen.findByText("Your current password is incorrect.")).toBeInTheDocument();
    expect(signOut).not.toHaveBeenCalled();
  });
});
