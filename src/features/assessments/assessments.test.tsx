import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import * as http from "@/lib/http";
import { answersToDraft, draftToAnswers, qKey, sKey, tKey } from "./answers";
import { AssessmentPage } from "./components/assessment-page";
import { AssessmentsHub } from "./components/assessments-hub";
import { QuestionBlock } from "./components/question-fields";
import { ResultsCard } from "./components/results-card";
import type {
  AssessmentForm,
  FormSummary,
  Question,
  Submission,
} from "./types";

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

const httpError = (status: number, message = "") =>
  Object.assign(new Error(message || String(status)), {
    isAxiosError: true,
    response: { status, data: { message } },
  });

const draftAttempt = (extra: Partial<Submission> = {}) =>
  ({
    _id: "sub1",
    formId: "f1",
    status: "draft",
    answers: [],
    attempt: 1,
    serverNow: new Date().toISOString(),
    ...extra,
  }) as never;

/** `/my` is null until submit, then returns the candidate view. */
function mockApi({
  mine = null,
  submitted,
  theForm = form,
}: {
  mine?: Partial<Submission> | null;
  submitted?: Partial<Submission>;
  theForm?: AssessmentForm;
} = {}) {
  let latest: Partial<Submission> | null = mine;
  getData.mockImplementation(async (url: string) => {
    if (url.includes("/form/")) return theForm as never;
    if (url.includes("/my/")) return latest as never;
    if (url === "/applications/forms")
      return [{ _id: "f1", maxAttempts: 3, attemptsUsed: 0 }] as never;
    return null as never;
  });
  sendData.mockImplementation(async (_m: string, url: string) => {
    if (url === "/applications/start" || url === "/applications/save")
      return draftAttempt();
    if (url.endsWith("/submit")) {
      latest = { ...submitted, status: "submitted" } as Submission;
      return latest as never;
    }
    return { recorded: 0, flagged: false } as never;
  });
  return {
    setMine: (next: Partial<Submission> | null) => {
      latest = next;
    },
  };
}

const startAttempt = async () =>
  fireEvent.click(
    await screen.findByRole("button", { name: /start assessment/i }),
  );

describe("AssessmentPage", () => {
  it("starts an attempt, autosaves, then submits and shows the result", async () => {
    mockApi({
      submitted: {
        _id: "sub1",
        score: 82,
        answers: [],
        calculationResult: { core_competencies: ["Strong reconciliations"] },
        policy: {
          attemptsUsed: 1,
          maxAttempts: 3,
          attemptsLeft: 2,
          passed: false,
          retakeAvailableAt: "2030-01-15T12:00:00.000Z",
        },
      },
    });
    wrap(<AssessmentPage formId="f1" />);
    expect(await screen.findByText("Attempt 1 of 3")).toBeInTheDocument();
    expect(
      screen.getByText(/records when you leave the page/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Suggested time: 45 min/)).toBeInTheDocument();
    await startAttempt();
    expect(sendData).toHaveBeenCalledWith("post", "/applications/start", {
      formId: "f1",
    });

    const box = await screen.findByLabelText("Define accrual");
    expect(screen.getByText(/Attempt 1 of 3/)).toBeInTheDocument();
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
    expect(
      await screen.findByText("Strong reconciliations"),
    ).toBeInTheDocument();
    expect(sendData).toHaveBeenCalledWith(
      "patch",
      "/applications/sub1/submit",
      undefined,
      expect.objectContaining({ timeout: 90000 }),
    );
    expect(
      await screen.findByText(/Retake available on Jan 15, 2030/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /start/i }),
    ).not.toBeInTheDocument();
  });

  it("resumes a draft straight away", async () => {
    mockApi({ mine: { _id: "sub1", status: "draft", answers: [] } });
    wrap(<AssessmentPage formId="f1" />);
    expect(await screen.findByLabelText("Define accrual")).toBeEnabled();
    expect(sendData).toHaveBeenCalledWith("post", "/applications/start", {
      formId: "f1",
    });
  });

  it("explains a refused start with a readable date", async () => {
    mockApi();
    sendData.mockRejectedValue(
      httpError(
        409,
        "You can retake this assessment from 2030-01-15T12:00:00.000Z",
      ),
    );
    wrap(<AssessmentPage formId="f1" />);
    await startAttempt();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      /You can retake this assessment from Jan 15, 2030 at/,
    );
    expect(alert).not.toHaveTextContent("2030-01-15T");
  });

  it("shows the countdown for a timed form", async () => {
    mockApi({ theForm: { ...form, timed: true } });
    sendData.mockImplementation(async () =>
      draftAttempt({
        deadlineAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      }),
    );
    wrap(<AssessmentPage formId="f1" />);
    expect(await screen.findByText(/Time limit: 45 min/)).toBeInTheDocument();
    await startAttempt();
    expect(await screen.findByRole("timer")).toHaveTextContent(
      /^(10:00|9:59)$/,
    );
    expect(screen.queryByText(/Suggested time/)).not.toBeInTheDocument();
  });

  it("saves once, then submits when the timer runs out", async () => {
    const api = mockApi({ theForm: { ...form, timed: true } });
    sendData.mockImplementation(async (_m: string, url: string) => {
      if (url === "/applications/start")
        return draftAttempt({
          deadlineAt: new Date(Date.now() - 1000).toISOString(),
          answers: [{ questionId: "q1", value: "kept" }],
        });
      if (url === "/applications/save") throw httpError(409, "Time is up");
      if (url.endsWith("/submit")) {
        const done = { _id: "sub1", status: "submitted", score: 40 } as const;
        api.setMine(done);
        return done as never;
      }
      return {} as never;
    });
    wrap(<AssessmentPage formId="f1" />);
    await startAttempt();
    expect(await screen.findByText(/Your score/)).toHaveTextContent("40");
    const saves = sendData.mock.calls.filter(
      ([, url]) => url === "/applications/save",
    );
    expect(saves).toHaveLength(1);
    expect(saves[0][2]).toEqual(
      expect.objectContaining({
        answers: [{ questionId: "q1", value: "kept" }],
      }),
    );
    expect(sendData).toHaveBeenCalledWith(
      "patch",
      "/applications/sub1/submit",
      undefined,
      expect.anything(),
    );
  });

  it("locks the form and submits when a save is refused because time is up", async () => {
    mockApi();
    sendData.mockImplementation(async (_m: string, url: string) => {
      if (url === "/applications/start") return draftAttempt();
      if (url === "/applications/save")
        throw httpError(409, "Time is up for this assessment");
      if (url.endsWith("/submit")) throw httpError(400, "Required answer");
      return {} as never;
    });
    wrap(<AssessmentPage formId="f1" />);
    await startAttempt();
    fireEvent.change(await screen.findByLabelText("Define accrual"), {
      target: { value: "late" },
    });
    const notice = await screen.findByText(
      "Time is up — your saved answers will be submitted automatically.",
      undefined,
      { timeout: 4000 },
    );
    expect(notice).toHaveFocus();
    expect(screen.getByLabelText("Define accrual")).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /submit assessment/i }),
    ).not.toBeInTheDocument();
    expect(sendData).toHaveBeenCalledWith(
      "patch",
      "/applications/sub1/submit",
      undefined,
      expect.anything(),
    );
  });

  it("keeps answers and explains when scoring is unavailable", async () => {
    mockApi();
    sendData.mockImplementation(async (_m: string, url: string) => {
      if (url === "/applications/start" || url === "/applications/save")
        return draftAttempt();
      throw httpError(502, "bad gateway");
    });
    wrap(<AssessmentPage formId="f1" />);
    await startAttempt();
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

const caseStudy: Question = {
  _id: "cs1",
  number: "4A",
  title: "Month-end close",
  description: "A client's bank feed is two weeks behind.\nWhat do you do?",
  type: "case_study",
  required: true,
  placeholder: "",
  options: [],
  subQuestions: [],
  columns: [],
  rows: [],
  rubric: [
    { criterion: "Identifies the reconciliation gap", maxPoints: 4 },
    { criterion: "Communicates with the client", maxPoints: 6 },
  ],
};

describe("case-study questions", () => {
  it("shows the scenario, rubric and a counted answer box", () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <QuestionBlock
        question={caseStudy}
        draft={{}}
        readOnly={false}
        onChange={onChange}
      />,
    );
    expect(screen.getByText("Scenario")).toBeInTheDocument();
    expect(screen.getByText(/two weeks behind/)).toHaveClass(
      "whitespace-pre-line",
    );
    expect(screen.getByText(/How this is marked \(10 points\)/)).toBeVisible();
    expect(screen.getByText(/Communicates with the client/)).toHaveTextContent(
      "6 pts",
    );

    const box = screen.getByLabelText("Your answer: Month-end close");
    expect(box).toHaveAttribute("maxLength", "20000");
    expect(screen.getByText("0 / 20,000 characters")).toBeInTheDocument();
    fireEvent.change(box, { target: { value: "Reconcile first" } });
    expect(onChange).toHaveBeenCalledWith(qKey("cs1"), "Reconcile first");

    rerender(
      <QuestionBlock
        question={caseStudy}
        draft={{ [qKey("cs1")]: "x".repeat(1234) }}
        readOnly={false}
        onChange={onChange}
      />,
    );
    expect(screen.getByText("1,234 / 20,000 characters")).toBeInTheDocument();
  });

  it("saves the written answer as a plain string", () => {
    const withCase: AssessmentForm = {
      ...form,
      sections: [{ ...form.sections[0], questions: [caseStudy] }],
    };
    expect(draftToAnswers(withCase, { [qKey("cs1")]: "My plan" })).toEqual([
      { questionId: "cs1", value: "My plan" },
    ]);
  });
});

describe("ResultsCard", () => {
  const base: Submission = {
    _id: "sub1",
    formId: "f1",
    formVersion: 1,
    status: "submitted",
    score: 64,
    answers: [],
  };
  const withCase: AssessmentForm = {
    ...form,
    sections: [{ ...form.sections[0], questions: [caseStudy] }],
  };

  it("flags pending marking and an automatic submission", () => {
    render(
      <ResultsCard
        form={withCase}
        submission={{ ...base, scoringStatus: "pending", autoSubmitted: true }}
      />,
    );
    expect(screen.getByText(/Your score/)).toHaveTextContent("64");
    expect(
      screen.getByText("Your answers are being marked; your score may change."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Submitted automatically when time ran out."),
    ).toBeInTheDocument();
  });

  it("hides the percentile with fewer than 5 peers", () => {
    render(
      <ResultsCard
        form={withCase}
        submission={{
          ...base,
          benchmark: {
            percentile: 90,
            peers: 4,
            benchmarkScore: 70,
            meetsBenchmark: false,
          },
        }}
      />,
    );
    expect(screen.queryByText(/scored higher than/)).not.toBeInTheDocument();
    expect(screen.getByText(/Industry standard: 70%/)).toHaveTextContent(
      "not met yet",
    );
    expect(screen.queryByText(/being marked/)).not.toBeInTheDocument();
  });

  it("shows the percentile, chips and rubric feedback", () => {
    render(
      <ResultsCard
        form={withCase}
        submission={{
          ...base,
          score: 85,
          benchmark: {
            percentile: 73,
            peers: 12,
            benchmarkScore: 70,
            meetsBenchmark: true,
          },
          calculationResult: {
            skill_gaps: ["Payroll"],
            core_competencies: ["Reconciliations"],
            rubric_results: [
              {
                question_id: "cs1",
                criteria: [
                  {
                    criterion: "Communicates with the client",
                    awarded: 5,
                    max_points: 6,
                    rationale: "Clear next steps",
                  },
                ],
                total_awarded: 8,
                total_max: 10,
                feedback: "Good structure.",
              },
            ],
          },
        }}
      />,
    );
    expect(
      screen.getByText("You scored higher than 73% of candidates."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Industry standard: 70%/)).toHaveTextContent(
      "you meet it",
    );
    expect(
      within(screen.getByRole("list", { name: "Areas to improve" })).getByText(
        "Payroll",
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Strengths" })).getByText(
        "Reconciliations",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Month-end close/)).toHaveTextContent(
      "8 / 10 points",
    );
    expect(
      screen.getByText(/Communicates with the client/).closest("li"),
    ).toHaveTextContent("5 / 6 — Clear next steps");
    expect(screen.getByText(/Good structure\./)).toBeInTheDocument();
  });
});
