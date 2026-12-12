import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as http from "@/lib/http";
import { answersToDraft, draftToAnswers, qKey, sKey, tKey } from "./answers";
import { AssessmentPage } from "./components/assessment-page";
import { AssessmentsHub } from "./components/assessments-hub";
import type { AssessmentForm, FormSummary } from "./types";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: {} } }),
}));
jest.mock("@/features/account/api", () => ({
  useCurrentUser: () => ({ data: { firstName: "Ada", lastName: "L" } }),
}));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);
const sendData = jest.mocked(http.sendData);

const form: AssessmentForm = {
  _id: "f1",
  title: "Core Bookkeeping",
  description: "Basics",
  version: 1,
  durationMinutes: 45,
  sections: [
    {
      _id: "s1",
      sectionNumber: 1,
      title: "Section A",
      description: "",
      questions: [
        {
          _id: "q1",
          number: "1A",
          title: "Define accrual",
          description: "",
          type: "textarea",
          required: true,
          placeholder: "",
          options: [],
          subQuestions: [],
          columns: [],
          rows: [],
        },
        {
          _id: "q2",
          number: "1B",
          title: "Pick a method",
          description: "",
          type: "checkbox",
          required: false,
          placeholder: "",
          options: [
            { label: "Cash", value: "cash" },
            { label: "Accrual", value: "accrual" },
          ],
          subQuestions: [],
          columns: [],
          rows: [],
        },
        {
          _id: "q3",
          number: "2A",
          title: "Parts",
          description: "",
          type: "sub_question",
          required: false,
          placeholder: "",
          options: [],
          columns: [],
          rows: [],
          subQuestions: [
            {
              _id: "sub1",
              label: "a",
              question: "Debit total",
              type: "number",
              required: false,
              options: [],
            },
          ],
        },
        {
          _id: "q4",
          number: "3A",
          title: "Ledger",
          description: "",
          type: "table",
          required: false,
          placeholder: "",
          options: [],
          subQuestions: [],
          columns: [
            {
              key: "acct",
              label: "Account",
              inputType: "readonly",
              required: false,
              options: [],
            },
            {
              key: "amt",
              label: "Amount",
              inputType: "currency",
              required: false,
              options: [],
            },
          ],
          rows: [
            {
              _id: "r1",
              label: "Row 1",
              cells: [{ key: "acct", value: "Cash" }],
            },
          ],
        },
      ],
    },
  ],
};

describe("answer mapping", () => {
  const draft = {
    [qKey("q1")]: "Revenue when earned",
    [qKey("q2")]: ["cash"],
    [sKey("q3", "sub1")]: "120",
    [tKey("q4", "r1", "amt")]: "50.5",
  };

  it("builds the API payload for every question type", () => {
    expect(draftToAnswers(form, draft)).toEqual([
      { questionId: "q1", value: "Revenue when earned" },
      { questionId: "q2", value: ["cash"] },
      { questionId: "q3", subAnswers: [{ subQuestionId: "sub1", value: 120 }] },
      {
        questionId: "q4",
        tableAnswers: [
          { rowId: "r1", cells: [{ columnKey: "amt", value: 50.5 }] },
        ],
      },
    ]);
  });

  it("round-trips a saved submission back into the draft", () => {
    const back = answersToDraft(draftToAnswers(form, draft));
    expect(back).toEqual({
      ...draft,
      [sKey("q3", "sub1")]: "120",
      [tKey("q4", "r1", "amt")]: "50.5",
    });
  });

  it("omits blank answers", () => {
    expect(draftToAnswers(form, { [qKey("q1")]: "  " })).toEqual([]);
  });
});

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

beforeEach(() => jest.clearAllMocks());

describe("AssessmentsHub", () => {
  it("shows status, and explains a locked assessment", async () => {
    const forms: FormSummary[] = [
      {
        _id: "f1",
        title: "Core",
        description: "d",
        durationMinutes: 45,
        locked: false,
        assessmentStatus: "approved",
        submissionId: "s",
        score: 80,
      },
      {
        _id: "f2",
        title: "Advanced",
        description: "d",
        durationMinutes: 30,
        prerequisiteFormId: "f1",
        locked: true,
        assessmentStatus: "locked",
        submissionId: null,
        score: null,
      },
    ];
    getData.mockResolvedValue(forms);
    wrap(<AssessmentsHub />);
    expect(await screen.findByText("Approved")).toBeInTheDocument();
    expect(screen.getByText(/to unlock this one/)).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });
});

describe("AssessmentPage", () => {
  it("autosaves, then submits and shows the AI score", async () => {
    getData.mockImplementation(
      async (url: string) => (url.includes("/form/") ? form : null) as never,
    );
    sendData.mockImplementation(async (method: string, url: string) => {
      if (url === "/applications/save")
        return { _id: "sub1", status: "draft", answers: [] } as never;
      return {
        _id: "sub1",
        status: "submitted",
        score: 82,
        answers: [],
        calculationResult: {
          skills_assessment_highlights: ["Strong reconciliations"],
        },
      } as never;
    });
    wrap(<AssessmentPage formId="f1" />);
    const box = await screen.findByLabelText("Define accrual");
    fireEvent.change(box, { target: { value: "Recognised when earned" } });
    await waitFor(
      () =>
        expect(sendData).toHaveBeenCalledWith(
          "post",
          "/applications/save",
          expect.objectContaining({ formId: "f1", candidateName: "Ada L" }),
        ),
      { timeout: 4000 },
    );

    fireEvent.click(screen.getByRole("button", { name: /submit assessment/i }));
    fireEvent.click(
      await screen.findByRole("button", { name: /submit anyway/i }),
    );
    expect(await screen.findByText(/Your score/)).toHaveTextContent("82");
    expect(screen.getByText("Strong reconciliations")).toBeInTheDocument();
    expect(sendData).toHaveBeenCalledWith(
      "patch",
      "/applications/sub1/submit",
      undefined,
      expect.objectContaining({ timeout: 90000 }),
    );
  });

  it("keeps answers and explains when scoring is unavailable", async () => {
    getData.mockImplementation(
      async (url: string) => (url.includes("/form/") ? form : null) as never,
    );
    sendData.mockImplementation(async (_m: string, url: string) => {
      if (url === "/applications/save")
        return { _id: "sub1", status: "draft", answers: [] } as never;
      throw Object.assign(new Error("bad gateway"), {
        isAxiosError: true,
        response: { status: 502, data: {} },
      });
    });
    wrap(<AssessmentPage formId="f1" />);
    fireEvent.change(await screen.findByLabelText("Define accrual"), {
      target: { value: "x" },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit assessment/i }));
    fireEvent.click(
      await screen.findByRole("button", { name: /submit anyway/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /temporarily unavailable/,
    );
    expect(screen.getByLabelText("Define accrual")).toHaveValue("x");
  });

  it("shows a locked notice on 403", async () => {
    getData.mockImplementation(async (url: string) => {
      if (url.includes("/form/"))
        throw Object.assign(new Error("forbidden"), {
          isAxiosError: true,
          response: { status: 403, data: {} },
        });
      return null as never;
    });
    wrap(<AssessmentPage formId="f2" />);
    expect(
      await screen.findByText("This assessment is locked"),
    ).toBeInTheDocument();
  });
});
