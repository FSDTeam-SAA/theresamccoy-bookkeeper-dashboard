import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { api } from "@/lib/api";
import * as http from "@/lib/http";
import { ReviewsList } from "./components/reviews-list";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
jest.mock("@/lib/api", () => ({ api: { get: jest.fn() } }));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);
const sendData = jest.mocked(http.sendData);

const review = {
  _id: "r1",
  rating: 5,
  comment: "Excellent work",
  cycle: "final",
  createdAt: "2026-11-01T00:00:00.000Z",
  reviewerId: { firstName: "Verde", lastName: "Co" },
  engagementId: { projectTitle: "Cleanup" },
};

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

const mockMine = (reviews: unknown[], summary: unknown) =>
  jest
    .mocked(api.get)
    .mockResolvedValue({ data: { data: reviews, meta: summary } });

beforeEach(() => {
  jest.clearAllMocks();
  getData.mockResolvedValue([] as never);
});

it("shows received reviews with the rating breakdown", async () => {
  mockMine([review], {
    averageRating: 4.5,
    totalReviews: 2,
    dimensions: {
      communication: 5,
      accuracy: 4,
      timeliness: null,
      expertise: 4.5,
    },
  });
  wrap(<ReviewsList />);
  expect(await screen.findByText("“Excellent work”")).toBeInTheDocument();
  expect(screen.getByText("Final review")).toBeInTheDocument();
  expect(screen.getByText("2 reviews")).toBeInTheDocument();
  expect(screen.getByText("Timeliness").nextSibling).toHaveTextContent("—");
});

it("explains the empty state", async () => {
  mockMine([], { averageRating: 0, totalReviews: 0, dimensions: {} });
  wrap(<ReviewsList />);
  expect(
    await screen.findByText(/don’t have any reviews yet/),
  ).toBeInTheDocument();
});

it("submits a due 30-day check-in with overall and dimension ratings", async () => {
  mockMine([], { averageRating: 0, totalReviews: 0, dimensions: {} });
  getData.mockResolvedValue([
    { engagementId: "e1", projectTitle: "Cleanup", cycle: "30_day" },
  ] as never);
  sendData.mockResolvedValue({});
  wrap(<ReviewsList />);
  expect(await screen.findByText("30-day check-in")).toBeInTheDocument();
  const submit = screen.getByRole("button", { name: "Submit review" });
  expect(submit).toBeDisabled();
  fireEvent.click(within4("Overall rating for 30-day check-in", 4));
  fireEvent.click(within4("Communication rating", 5));
  fireEvent.change(screen.getByLabelText("Comments"), {
    target: { value: "Great communicator" },
  });
  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  await waitFor(() =>
    expect(sendData).toHaveBeenCalledWith("post", "/reviews", {
      engagementId: "e1",
      cycle: "30_day",
      rating: 4,
      comment: "Great communicator",
      ratings: { communication: 5 },
    }),
  );
});

function within4(group: string, stars: number) {
  const radios = screen
    .getByRole("radiogroup", { name: group })
    .querySelectorAll("button");
  return radios[stars - 1] as HTMLElement;
}

it("shows the server's message if a review is refused", async () => {
  mockMine([], { averageRating: 0, totalReviews: 0, dimensions: {} });
  getData.mockResolvedValue([{ engagementId: "e1", cycle: "final" }] as never);
  sendData.mockRejectedValue(
    Object.assign(new Error("x"), {
      isAxiosError: true,
      response: {
        status: 409,
        data: {
          message: "You already submitted the final review for this engagement",
        },
      },
    }),
  );
  wrap(<ReviewsList />);
  await screen.findByText("Final review");
  fireEvent.click(within4("Overall rating for Final review", 5));
  fireEvent.change(screen.getByLabelText("Comments"), {
    target: { value: "Thanks" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /already submitted/,
  );
});
