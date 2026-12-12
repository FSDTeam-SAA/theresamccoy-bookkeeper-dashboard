import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { toast } from "sonner";
import * as http from "@/lib/http";
import type { BookkeeperProfile } from "@/types/domain";
import { CvPanel } from "./cv-panel";
import { ProfileEdit } from "./profile-edit";
import { ProfileView } from "./profile-view";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: {} }, status: "authenticated" }),
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() },
}));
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
  role: "bookkeeper",
};
const profile: BookkeeperProfile = {
  _id: "b1",
  userId: "u1",
  status: "approved",
  firstName: "Sarah",
  lastName: "Chen",
  city: "Sydney",
  state: "NSW",
  phoneNumber: "+61 400 000 000",
  professionalBio: "Bio text",
  professionalTitle: "Senior Bookkeeper",
  skills: ["Xero", "Payroll"],
  languages: ["English"],
  hourlyRate: 85,
  projectsCompleted: 12,
  yearsOfExperience: 8,
  availability: "Available now",
  certifications: [
    {
      title: "Xero Advisor",
      issuer: "Xero",
      year: 2021,
      documentUrl: "https://cdn.example.com/c.pdf",
    },
  ],
  portfolio: [
    {
      title: "Case",
      description: "Desc",
      department: "Retail",
      fileUrl: "https://cdn.example.com/p.pdf",
    },
  ],
  uploadResume: "https://cdn.example.com/resume.pdf",
};

const apiError = (status: number, data: unknown = {}) =>
  new AxiosError("fail", "ERR", undefined, undefined, {
    status,
    statusText: "",
    data,
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

function serve(p: BookkeeperProfile | null) {
  getData.mockImplementation(async (url: string) => {
    if (url === "/user/profile") return user as never;
    if (url === "/bookkeeper/profile/me") {
      if (!p) throw apiError(404);
      return p as never;
    }
    throw new Error(`unexpected ${url}`);
  });
}
function renderIn(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  sendData.mockResolvedValue(profile as never);
  URL.createObjectURL = jest.fn(() => "blob:preview");
  URL.revokeObjectURL = jest.fn();
});

const lastFields = () => {
  const body = sendData.mock.calls.at(-1)![2] as FormData;
  return body;
};

describe("profile states", () => {
  it("invites someone without a profile to start the application", async () => {
    serve(null);
    renderIn(<ProfileView />);
    expect(
      await screen.findByRole("link", { name: "Start your application" }),
    ).toHaveAttribute("href", "/apply");
  });

  it("offers a retry when the profile can't be loaded", async () => {
    getData.mockRejectedValue(apiError(500));
    renderIn(<ProfileEdit />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "couldn’t load your profile",
    );
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("shows real data with working file links (and none for missing files)", async () => {
    serve({
      ...profile,
      portfolio: [
        ...profile.portfolio!,
        { title: "No file", description: "d", department: "x" },
      ],
    });
    renderIn(<ProfileView />);
    expect((await screen.findAllByText("Sarah Chen")).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("Senior Bookkeeper")).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "View File for Case".replace("View File for", "View file for"),
      }),
    ).toHaveAttribute("href", "https://cdn.example.com/p.pdf");
    expect(
      screen.getByRole("button", { name: "View file for No file" }),
    ).toBeDisabled();
    expect(screen.getByRole("link", { name: "View resume" })).toHaveAttribute(
      "href",
      "https://cdn.example.com/resume.pdf",
    );
    expect(screen.getByText("Available Now")).toBeInTheDocument();
  });
});

describe("saving sections", () => {
  it("saves personal details through the profile endpoint and never sends email", async () => {
    serve(profile);
    renderIn(<ProfileEdit />);
    expect(await screen.findByLabelText("Email")).toHaveAttribute("readonly");
    fireEvent.change(screen.getByLabelText("Location"), {
      target: { value: "Melbourne, VIC" },
    });
    const section = screen
      .getByRole("heading", { name: "Personal Information" })
      .closest("section")!;
    fireEvent.click(within(section).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Personal information saved"),
    );
    const [method, url] = sendData.mock.calls.at(-1)!;
    expect([method, url]).toEqual(["patch", "/bookkeeper/profile/me"]);
    const body = lastFields();
    expect(body.get("city")).toBe("Melbourne");
    expect(body.get("state")).toBe("VIC");
    expect(body.get("firstName")).toBe("Sarah");
    expect(body.has("email")).toBe(false);
  });

  it("adds a skill immediately and keeps the list if the save fails", async () => {
    serve(profile);
    renderIn(<ProfileEdit />);
    const input = await screen.findByLabelText("Add a Skill");
    fireEvent.change(input, { target: { value: "Month-end Close" } });
    fireEvent.click(screen.getByRole("button", { name: "Add skill" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Skill added", {
        description: "Month-end Close",
      }),
    );
    expect(JSON.parse(String(lastFields().get("skills")))).toEqual([
      "Xero",
      "Payroll",
      "Month-end Close",
    ]);

    sendData.mockRejectedValue(apiError(500, { message: "Boom" }));
    fireEvent.change(input, { target: { value: "Budgeting" } });
    fireEvent.click(screen.getByRole("button", { name: "Add skill" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Boom"));
    expect(input).toHaveValue("Budgeting"); // not lost
  });

  it("keeps a certificate's saved document when the section is saved", async () => {
    serve(profile);
    renderIn(<ProfileEdit />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add certification row" }),
    );
    fireEvent.change(screen.getByLabelText("Certification 2 title"), {
      target: { value: "Payroll Pro" },
    });
    fireEvent.change(screen.getByLabelText("Certification 2 year"), {
      target: { value: "2024" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add certifications" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Certifications saved"),
    );
    expect(JSON.parse(String(lastFields().get("certifications")))).toEqual([
      {
        title: "Xero Advisor",
        issuer: "Xero",
        year: 2021,
        documentUrl: "https://cdn.example.com/c.pdf",
      },
      { title: "Payroll Pro", year: 2024 },
    ]);
  });

  it("uploads only the newly chosen portfolio PDF, routed by uploadIndex", async () => {
    serve(profile);
    renderIn(<ProfileEdit />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add portfolio row" }),
    );
    const [title, sub, dept] = [
      "Title (portfolio item 2)",
      "Sub-title (portfolio item 2)",
      "Department (portfolio item 2)",
    ];
    fireEvent.change(screen.getByLabelText(title), {
      target: { value: "New case" },
    });
    fireEvent.change(screen.getByLabelText(sub), { target: { value: "Sub" } });
    fireEvent.change(screen.getByLabelText(dept), {
      target: { value: "SaaS" },
    });
    fireEvent.change(screen.getByLabelText("PDF file for portfolio item 2"), {
      target: {
        files: [new File(["%PDF"], "new.pdf", { type: "application/pdf" })],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add portfolio" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Portfolio saved"),
    );
    const body = lastFields();
    expect(JSON.parse(String(body.get("portfolio")))).toEqual([
      {
        title: "Case",
        description: "Desc",
        department: "Retail",
        fileUrl: "https://cdn.example.com/p.pdf",
      },
      {
        title: "New case",
        description: "Sub",
        department: "SaaS",
        uploadIndex: 0,
      },
    ]);
    expect(body.getAll("portfolioFiles")).toHaveLength(1);
  });

  it("saves other details with API names, languages as a list", async () => {
    serve(profile);
    renderIn(<ProfileEdit />);
    fireEvent.change(await screen.findByLabelText("Language Proficiency"), {
      target: { value: "English, Hindi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add other details" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Other details saved"),
    );
    const body = lastFields();
    expect(JSON.parse(String(body.get("languages")))).toEqual([
      "English",
      "Hindi",
    ]);
    expect(body.get("projectsCompleted")).toBe("12");
    expect(body.get("yearsOfExperience")).toBe("8");
    expect(body.get("hourlyRate")).toBe("85");
  });

  it("uploads a photo and a PDF resume, rejecting other resume types", async () => {
    serve(profile);
    renderIn(<ProfileEdit />);
    const photo = await screen.findByLabelText("Profile photo file");
    fireEvent.change(photo, {
      target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
    });
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Profile photo updated"),
    );
    expect((lastFields().get("profilePicture") as File).name).toBe("me.png");

    sendData.mockClear();
    fireEvent.change(screen.getByLabelText("Resume file"), {
      target: {
        files: [
          new File(["x"], "cv.docx", {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          }),
        ],
      },
    });
    expect(toast.error).toHaveBeenCalledWith("Resume must be a PDF file.");
    expect(sendData).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Resume file"), {
      target: {
        files: [new File(["%PDF"], "cv.pdf", { type: "application/pdf" })],
      },
    });
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Resume uploaded", {
        description: "cv.pdf",
      }),
    );
    expect((lastFields().get("uploadResume") as File).name).toBe("cv.pdf");
  });
});

describe("AI CV", () => {
  const cv = {
    headline: "Senior Bookkeeper",
    summary: "Ten years of clean books.",
    chips: ["Xero"],
    experience: [
      { heading: "Acme", period: "2020–2024", description: "Did things" },
      { heading: "Beta", period: "2018", description: "Other" },
    ],
  };
  const result = {
    bookkeeperId: "b1",
    cvGeneratedAt: "2026-12-10T00:00:00.000Z",
    generatedCv: cv,
  };

  it("generates a first CV with the long AI timeout", async () => {
    sendData.mockResolvedValue(result as never);
    renderIn(<CvPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Generate my CV" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("CV generated"),
    );
    expect(sendData).toHaveBeenCalledWith(
      "post",
      "/bookkeeper/profile/me/cv/generate",
      {},
      { timeout: 60_000 },
    );
  });

  it("shows a progress message while the AI works and blocks double clicks", async () => {
    let resolve!: (v: unknown) => void;
    sendData.mockReturnValue(new Promise((r) => (resolve = r)) as never);
    renderIn(<CvPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Generate my CV" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "up to a minute",
    );
    expect(screen.getByRole("button", { name: "Generating…" })).toBeDisabled();
    resolve(result);
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });

  it("explains an AI outage instead of a raw error", async () => {
    sendData.mockRejectedValue(
      apiError(502, { message: "External Service Error" }),
    );
    renderIn(<CvPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Generate my CV" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("AI service is unavailable"),
      ),
    );
  });

  it("passes on why the AI couldn't generate a CV from an incomplete profile", async () => {
    sendData.mockRejectedValue(
      apiError(502, {
        message: "External Service Error",
        errorSources: [
          {
            path: "/api/v1/cv/generate",
            message: "Missing required fields for CV generation",
          },
        ],
      }),
    );
    renderIn(<CvPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Generate my CV" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringMatching(
          /needs more information: Missing required fields.*Complete your profile/,
        ),
      ),
    );
  });

  it("refines a chosen section with an instruction", async () => {
    sendData.mockResolvedValue(result as never);
    renderIn(<CvPanel cv={cv} generatedAt={result.cvGeneratedAt} />);
    fireEvent.click(screen.getByRole("button", { name: "Refine with AI" }));
    fireEvent.change(await screen.findByLabelText("Section"), {
      target: { value: "experience" },
    });
    fireEvent.change(screen.getByLabelText("Which experience entry"), {
      target: { value: "1" },
    });
    const submit = screen.getByRole("button", { name: "Refine" });
    expect(submit).toBeDisabled(); // needs an instruction
    fireEvent.change(screen.getByLabelText("Instruction"), {
      target: { value: "  Make it shorter " },
    });
    fireEvent.click(submit);
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("CV updated"),
    );
    expect(sendData).toHaveBeenCalledWith(
      "post",
      "/bookkeeper/profile/me/cv/refine",
      { scope: "experience", instruction: "Make it shorter", index: 1 },
      { timeout: 60_000 },
    );
  });

  it("asks before regenerating, because that discards refinements", async () => {
    sendData.mockResolvedValue(result as never);
    renderIn(<CvPanel cv={cv} />);
    fireEvent.click(screen.getByRole("button", { name: "Regenerate CV" }));
    expect(await screen.findByText("Regenerate your CV?")).toBeInTheDocument();
    expect(sendData).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep current CV" }));
    expect(sendData).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Regenerate CV" }));
    fireEvent.click(await screen.findByRole("button", { name: "Regenerate" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("CV regenerated"),
    );
  });
});
