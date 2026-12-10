import * as http from "@/lib/http";
import { saveWizardStep, submitApplication } from "./api";
import { EMPTY_DRAFT, type ApplyDraft } from "./schema";

jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  sendData: jest.fn(),
}));
const sendData = jest.mocked(http.sendData);

const draft = (): ApplyDraft => {
  const d: ApplyDraft = JSON.parse(JSON.stringify(EMPTY_DRAFT));
  d.personal = { ...d.personal, firstName: "A", lastName: "B", city: "C", state: "S", zip: "123" };
  d.experience = { ...d.experience, yearsExperience: "5+ years", education: "Other", industries: ["Retail & e-commerce"] };
  d.skills = { software: { Xero: "Advanced" }, coreSkills: ["Job costing"], tracks: [] };
  d.availability = { ...d.availability, workArrangement: "Remote", engagementType: "Hourly", hourlyRate: "$40–$60" };
  return d;
};
const base = { draft: draft(), profileId: "b1", resumeFile: null };

beforeEach(() => {
  jest.clearAllMocks();
  sendData.mockResolvedValue({ _id: "new-id" });
});

describe("saveWizardStep", () => {
  it("creates the profile on first save and returns its id", async () => {
    const id = await saveWizardStep({ ...base, key: "personal", profileId: null });
    expect(id).toBe("new-id");
    expect(sendData).toHaveBeenCalledWith("post", "/bookkeeper", expect.objectContaining({ firstName: "A", zipCode: "123" }));
  });

  it("updates by id afterwards (POST would 409; profile/me drops zipCode)", async () => {
    expect(await saveWizardStep({ ...base, key: "personal" })).toBe("b1");
    expect(sendData.mock.calls[0].slice(0, 2)).toEqual(["patch", "/bookkeeper/b1"]);
  });

  it("saves experience plus the fields the submit rule needs", async () => {
    await saveWizardStep({ ...base, key: "experience" });
    expect(sendData.mock.calls.map((c) => c[1])).toEqual(["/bookkeeper/b1/experience", "/bookkeeper/profile/me"]);
    const extras = sendData.mock.calls[1][2] as FormData;
    expect(extras.get("yearsOfExperience")).toBe("5");
    expect(extras.get("educationalQualification")).toBe("Other");
  });

  it("saves skills and sets `skills` from the core skills", async () => {
    await saveWizardStep({ ...base, key: "skills" });
    expect(sendData.mock.calls[0][2]).toMatchObject({ xero: "Advanced", bookkeepingselect: ["Job costing"] });
    expect((sendData.mock.calls[1][2] as FormData).get("skills")).toBe('["Job costing"]');
  });

  it("uploads the resume only when a new file was chosen", async () => {
    await saveWizardStep({ ...base, key: "assessment" });
    expect(sendData).not.toHaveBeenCalled();
    const file = new File(["%PDF"], "cv.pdf", { type: "application/pdf" });
    await saveWizardStep({ ...base, key: "assessment", resumeFile: file });
    const body = sendData.mock.calls[0][2] as FormData;
    expect(sendData.mock.calls[0][1]).toBe("/bookkeeper/b1/assessment");
    expect((body.get("uploadResume") as File).name).toBe("cv.pdf");
    expect(sendData.mock.calls[0][3]).toMatchObject({ timeout: 60_000 });
  });

  it("saves availability with the API's field names", async () => {
    await saveWizardStep({ ...base, key: "availability" });
    expect(sendData.mock.calls[0][1]).toBe("/bookkeeper/b1/availability");
    expect(sendData.mock.calls[0][2]).toMatchObject({ engagmentType: "Hourly", hourRateRange: "$40–$60" });
  });

  it("refuses to save later steps before a profile exists", async () => {
    await expect(saveWizardStep({ ...base, key: "skills", profileId: null })).rejects.toThrow("personal information");
    expect(sendData).not.toHaveBeenCalled();
  });
});

it("submits the application through the reCAPTCHA-protected endpoint", async () => {
  await submitApplication();
  expect(sendData).toHaveBeenCalledWith("post", "/bookkeeper/profile/me/application/submit", undefined, { headers: {} });
});
