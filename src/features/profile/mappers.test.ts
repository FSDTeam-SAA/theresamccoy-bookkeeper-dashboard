import type { BookkeeperProfile } from "@/types/domain";
import {
  apiToProfile,
  certificatesToFields,
  isAvailableNow,
  otherToFields,
  personalToFields,
  portfolioToFields,
  splitLocation,
  splitName,
} from "./mappers";

describe("name and location", () => {
  it("splits a full name into first and last", () => {
    expect(splitName("Sarah Mei Chen")).toEqual({
      firstName: "Sarah",
      lastName: "Mei Chen",
    });
    expect(splitName("  Cher ")).toEqual({ firstName: "Cher", lastName: "" });
  });
  it("splits a location at the last comma", () => {
    expect(splitLocation("Sydney, Australia")).toEqual({
      city: "Sydney",
      state: "Australia",
    });
    expect(splitLocation("Portland, OR, USA")).toEqual({
      city: "Portland, OR",
      state: "USA",
    });
    expect(splitLocation("Austin")).toEqual({
      city: "Austin",
      state: undefined,
    });
  });
});

describe("availability", () => {
  it.each([
    ["Available now", true],
    ["Full-time", true],
    ["Currently unavailable", false],
    ["Not available until May", false],
    ["", false],
    [undefined, false],
  ])("isAvailableNow(%j) = %s", (value, expected) => {
    expect(isAvailableNow(value as string | undefined)).toBe(expected);
  });
});

describe("API → screen shape", () => {
  const api: BookkeeperProfile = {
    _id: "b1",
    userId: "u1",
    status: "approved",
    firstName: "Sarah",
    lastName: "Chen",
    city: "Sydney",
    state: "NSW",
    phoneNumber: "+61 400",
    professionalBio: "Bio",
    professionalTitle: "Senior Bookkeeper",
    languages: ["English", "Mandarin"],
    skills: ["Xero"],
    hourlyRate: 85,
    projectsCompleted: 12,
    yearsOfExperience: 8,
    availability: "Available now",
    uploadResume: "https://cdn.example.com/files/My%20CV.pdf",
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
        description: "d",
        department: "Retail",
        fileUrl: "https://cdn.example.com/p.pdf",
      },
    ],
    generatedCv: { headline: "H" },
  };
  it("maps every section", () => {
    const p = apiToProfile(api, {
      _id: "u1",
      role: "bookkeeper",
      email: "s@example.com",
    });
    expect(p.personal).toEqual({
      fullName: "Sarah Chen",
      email: "s@example.com",
      location: "Sydney, NSW",
      phone: "+61 400",
      bio: "Bio",
    });
    expect(p.headline).toBe("Senior Bookkeeper");
    expect(p.availableNow).toBe(true);
    expect(p.other).toEqual({
      hourlyRate: 85,
      projectsDone: 12,
      experienceYears: 8,
      languages: "English, Mandarin",
      availability: "Available now",
    });
    expect(p.certificates[0]).toMatchObject({
      title: "Xero Advisor",
      year: "2021",
      documentUrl: "https://cdn.example.com/c.pdf",
    });
    expect(p.portfolio[0]).toMatchObject({
      fileUrl: "https://cdn.example.com/p.pdf",
      fileName: "p.pdf",
    });
    expect(p.resumeUrl).toBe("https://cdn.example.com/files/My%20CV.pdf");
    expect(p.cv).toEqual({ headline: "H" });
    expect(p.photoUrl).toBe("");
  });
  it("tolerates a bare profile", () => {
    const p = apiToProfile({ _id: "b", userId: "u", status: "pending" });
    expect(p.skills).toEqual([]);
    expect(p.other.languages).toBe("");
    expect(p.availableNow).toBe(false);
  });
});

describe("screen shape → API fields", () => {
  it("never sends the sign-in email", () => {
    const fields = personalToFields({
      fullName: "Sarah Chen",
      location: "Sydney, NSW",
      phone: " +61 400 ",
      bio: " Bio ",
    });
    expect(fields).toEqual({
      firstName: "Sarah",
      lastName: "Chen",
      city: "Sydney",
      state: "NSW",
      phoneNumber: "+61 400",
      professionalBio: "Bio",
    });
    expect(fields).not.toHaveProperty("email");
  });

  it("keeps saved certificate documents and drops blank rows", () => {
    expect(
      certificatesToFields([
        {
          id: "1",
          title: "A",
          year: "2020",
          issuer: "X",
          documentUrl: "https://c/a.pdf",
        },
        { id: "2", title: "  ", year: "" },
        { id: "3", title: "B", year: "2022" },
      ]),
    ).toEqual({
      certifications: [
        { title: "A", issuer: "X", year: 2020, documentUrl: "https://c/a.pdf" },
        { title: "B", year: 2022 },
      ],
    });
  });

  it("routes only newly chosen portfolio PDFs by uploadIndex and keeps saved URLs", () => {
    const file1 = new File(["a"], "a.pdf", { type: "application/pdf" });
    const file2 = new File(["b"], "b.pdf", { type: "application/pdf" });
    const { fields, files } = portfolioToFields([
      {
        id: "1",
        title: "Saved",
        description: "d",
        department: "x",
        fileUrl: "https://c/s.pdf",
      },
      {
        id: "2",
        title: "New 1",
        description: "d",
        department: "x",
        file: file1,
      },
      { id: "3", title: "No file", description: "d", department: "x" },
      {
        id: "4",
        title: "New 2",
        description: "d",
        department: "x",
        file: file2,
      },
    ]);
    expect(files).toEqual([file1, file2]);
    expect(fields.portfolio).toEqual([
      {
        title: "Saved",
        description: "d",
        department: "x",
        fileUrl: "https://c/s.pdf",
      },
      { title: "New 1", description: "d", department: "x", uploadIndex: 0 },
      { title: "No file", description: "d", department: "x" },
      { title: "New 2", description: "d", department: "x", uploadIndex: 1 },
    ]);
  });

  it("turns the languages text into a list and renames numeric fields", () => {
    expect(
      otherToFields({
        hourlyRate: 90,
        projectsDone: 3,
        experienceYears: 5,
        languages: "English,  Hindi , ",
        availability: " Full-time ",
      }),
    ).toEqual({
      hourlyRate: 90,
      projectsCompleted: 3,
      yearsOfExperience: 5,
      languages: ["English", "Hindi"],
      availability: "Full-time",
    });
  });
});
