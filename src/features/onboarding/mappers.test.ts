import type { BookkeeperProfile } from "@/types/domain";
import {
  availabilityToDto,
  completedSteps,
  experienceToDto,
  experienceToProfileExtras,
  firstIncompleteStep,
  personalToDto,
  profileToDraft,
  skillsToDto,
  skillsToProfileExtras,
} from "./mappers";
import { EMPTY_DRAFT, type ApplyDraft } from "./schema";

const draft = (): ApplyDraft => JSON.parse(JSON.stringify(EMPTY_DRAFT));

describe("draft → API", () => {
  it("uses the API's field names for personal info and drops blanks", () => {
    const d = draft();
    Object.assign(d.personal, {
      firstName: "Savannah",
      lastName: "Nguyen",
      phone: "(406) 555-0120",
      city: "Austin",
      state: "TX",
      zip: "78701",
      linkedin: "",
    });
    expect(personalToDto(d.personal)).toEqual({
      firstName: "Savannah",
      lastName: "Nguyen",
      email: undefined,
      phoneNumber: "(406) 555-0120",
      city: "Austin",
      state: "TX",
      zipCode: "78701",
      linkedInProfile: undefined,
    });
  });

  it("maps experience, including the misspelled employer field and industry list", () => {
    const d = draft();
    Object.assign(d.experience, {
      yearsExperience: "3–5 years",
      credential: "CPA",
      education: "Bachelor's degree",
      employer: "Self-employed",
      industries: ["Retail & e-commerce", "Technology & SaaS"],
      summary: "Ten years of clean books.",
    });
    expect(experienceToDto(d.experience)).toEqual({
      experience: "3–5 years",
      highestBookkeeperCredential: "CPA",
      resentEmployer: "Self-employed",
      industryExperience: "Retail & e-commerce, Technology & SaaS",
      bookkeeperBackground: "Ten years of clean books.",
    });
    // The submit rule needs a number and the education level.
    expect(experienceToProfileExtras(d.experience)).toEqual({
      yearsOfExperience: 3,
      educationalQualification: "Bachelor's degree",
    });
    expect(experienceToProfileExtras({ ...d.experience, yearsExperience: "5+ years" }).yearsOfExperience).toBe(5);
    expect(experienceToProfileExtras({ ...d.experience, yearsExperience: "" }).yearsOfExperience).toBeUndefined();
  });

  it("maps software rows to separate fields and sends 'Not used' as 'None'", () => {
    const d = draft();
    d.skills = {
      software: {
        "QuickBooks Online": "Expert",
        Xero: "Not used",
        "Bill.com / Melio (A/P automation)": "Advanced",
      },
      coreSkills: ["Payroll processing", "Job costing"],
      tracks: ["AI tools", "A/R specialist track: Advanced collections & aging"],
    };
    expect(skillsToDto(d.skills)).toEqual({
      bookkeepingselect: ["Payroll processing", "Job costing"],
      specialyTrackInterest: "AI tools; A/R specialist track: Advanced collections & aging",
      quiceBooksOnline: "Expert",
      xero: "None",
      billMemo: "Advanced",
    });
    expect(skillsToProfileExtras(d.skills)).toEqual({ skills: ["Payroll processing", "Job costing"] });
  });

  it("maps availability with the API's misspellings", () => {
    const d = draft();
    Object.assign(d.availability, {
      workArrangement: "Remote",
      engagementType: "Part-time",
      days: ["Monday", "Flexible"],
      hourlyRate: "$60–$80",
      retainerInterest: "Yes",
      referralSource: "Referral",
      referralName: "Jo",
      notes: "Start now",
    });
    expect(availabilityToDto(d.availability)).toEqual({
      workArrangement: "Remote",
      engagmentType: "Part-time",
      availabilityDays: ["Monday", "Flexible"],
      hourRateRange: "$60–$80",
      mountlyInterest: "Yes",
      referralSourse: "Referral",
      referralName: "Jo",
      additionalNote: "Start now",
    });
  });
});

describe("API → draft (resume)", () => {
  const profile: BookkeeperProfile = {
    _id: "b1",
    userId: "u1",
    status: "pending",
    firstName: "Savannah",
    lastName: "Nguyen",
    city: "Austin",
    state: "TX",
    zipCode: "78701",
    experience: "3–5 years",
    educationalQualification: "Bachelor's degree",
    industryExperience: "Retail & e-commerce, Technology & SaaS",
    xero: "None",
    quiceBooksOnline: "Expert",
    bookkeepingselect: ["Job costing"],
    specialyTrackInterest: "AI tools; All tracks (max badges): Complete full certification path",
    uploadResume: "https://cdn.example.com/uploads/My%20Resume.pdf",
    availabilityDays: ["Monday"],
  };

  it("rebuilds every step and never pre-checks the legal confirmations", () => {
    const d = profileToDraft(profile);
    expect(d.personal).toMatchObject({ firstName: "Savannah", zip: "78701" });
    expect(d.experience.industries).toEqual(["Retail & e-commerce", "Technology & SaaS"]);
    expect(d.experience.education).toBe("Bachelor's degree");
    expect(d.skills.software).toEqual({ "QuickBooks Online": "Expert", Xero: "Not used" });
    expect(d.skills.tracks).toEqual(["AI tools", "All tracks (max badges): Complete full certification path"]);
    expect(d.assessment.resumeFileName).toBe("My Resume.pdf");
    expect(d.availability.confirmAccuracy).toBe(false);
    expect(d.availability.confirmContact).toBe(false);
    expect(d.availability.confirmTerms).toBe(false);
  });

  it("returns an empty draft for a new applicant without sharing state", () => {
    const a = profileToDraft(null);
    a.personal.firstName = "changed";
    expect(profileToDraft(null).personal.firstName).toBe("");
  });

  it("round-trips: draft → API shape → draft", () => {
    const d = draft();
    Object.assign(d.experience, { industries: ["Nonprofit organizations"], yearsExperience: "5+ years", education: "Master's degree" });
    d.skills = { software: { Xero: "Advanced" }, coreSkills: ["Bank reconciliation"], tracks: ["AI tools"] };
    const api = {
      ...skillsToDto(d.skills),
      ...experienceToDto(d.experience),
      educationalQualification: d.experience.education,
    } as unknown as BookkeeperProfile;
    const back = profileToDraft({ ...profile, ...api, firstName: "x" });
    expect(back.experience.industries).toEqual(d.experience.industries);
    expect(back.skills.software.Xero).toBe("Advanced");
    expect(back.skills.coreSkills).toEqual(["Bank reconciliation"]);
  });
});

describe("resuming", () => {
  it("starts at the first step without saved data", () => {
    expect(firstIncompleteStep(null)).toBe(0);
    expect(firstIncompleteStep({ _id: "b", userId: "u", status: "pending", firstName: "A", city: "C", state: "S" })).toBe(1);
    expect(
      firstIncompleteStep({
        _id: "b", userId: "u", status: "pending", firstName: "A", city: "C", state: "S",
        industryExperience: "Retail",
      }),
    ).toBe(2);
  });

  it("opens the last step when everything is already saved", () => {
    const full: BookkeeperProfile = {
      _id: "b", userId: "u", status: "pending", firstName: "A", city: "C", state: "S",
      industryExperience: "Retail", bookkeepingselect: ["x"], uploadResume: "https://x/y.pdf", workArrangement: "Remote",
    };
    expect(completedSteps(full)).toEqual({
      personal: true, experience: true, skills: true, assessment: true, availability: true,
    });
    expect(firstIncompleteStep(full)).toBe(4);
  });
});
