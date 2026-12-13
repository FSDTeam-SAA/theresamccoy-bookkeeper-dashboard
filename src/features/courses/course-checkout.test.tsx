import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import * as http from "@/lib/http";
import { CourseCheckoutDialog } from "./components/course-checkout-dialog";

const confirmPayment = jest.fn();
jest.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: ({ onReady }: { onReady?: () => void }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useEffect } = require("react");
    useEffect(() => onReady?.(), [onReady]);
    return <div data-testid="payment-element" />;
  },
  useStripe: () => ({ confirmPayment }),
  useElements: () => ({}),
}));
jest.mock("@/lib/stripe", () => ({
  getStripe: () => Promise.resolve({}),
  stripeConfigured: jest.fn(() => true),
}));
jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  getPage: jest.fn(),
  sendData: jest.fn(),
}));
import { stripeConfigured } from "@/lib/stripe";
const getData = jest.mocked(http.getData);
const sendData = jest.mocked(http.sendData);

const course = {
  _id: "c2",
  name: "Payroll Basics",
  price: 25,
  level: "advanced",
};
const wrap = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <CourseCheckoutDialog course={course} onClose={jest.fn()} />
    </QueryClientProvider>,
  );

const flush = async (ms: number) => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
};

async function payUntilConfirming() {
  sendData.mockResolvedValue({
    clientSecret: "cs",
    paymentIntentId: "pi",
    amount: 25,
  } as never);
  confirmPayment.mockResolvedValue({ paymentIntent: { status: "succeeded" } });
  wrap();
  fireEvent.click(screen.getByRole("button", { name: /Continue to payment/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Pay $25" }));
  await screen.findByText(/Confirming your enrolment/);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(stripeConfigured).mockReturnValue(true);
});
afterEach(() => jest.useRealTimers());

describe("CourseCheckoutDialog", () => {
  it("creates the intent, confirms the card, polls and shows success", async () => {
    jest.useFakeTimers();
    getData
      .mockResolvedValueOnce([] as never)
      .mockResolvedValue([{ _id: "e", courseId: { _id: "c2" } }] as never);
    await payUntilConfirming();
    expect(sendData).toHaveBeenCalledWith("post", "/course/c2/checkout");
    expect(confirmPayment).toHaveBeenCalledWith(
      expect.objectContaining({ redirect: "if_required" }),
    );
    await flush(2000);
    expect(getData).toHaveBeenCalledWith("/course/enrollments/me");
    await flush(2000);
    expect(await screen.findByText("You're enrolled")).toBeInTheDocument();
  });

  it("shows the pending message after ~30 s without an enrolment", async () => {
    jest.useFakeTimers();
    getData.mockResolvedValue([] as never);
    await payUntilConfirming();
    await flush(32_000);
    expect(
      screen.getByText(
        /Your payment is being confirmed; this page will update shortly/,
      ),
    ).toBeInTheDocument();
  });

  it("surfaces the server's 409 message when the checkout is refused", async () => {
    sendData.mockRejectedValue(
      Object.assign(new Error("x"), {
        isAxiosError: true,
        response: {
          status: 409,
          data: { message: "You are already enrolled" },
        },
      }),
    );
    wrap();
    fireEvent.click(
      screen.getByRole("button", { name: /Continue to payment/ }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You are already enrolled",
    );
  });

  it("does not crash without a Stripe key", () => {
    jest.mocked(stripeConfigured).mockReturnValue(false);
    wrap();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Payments are not available right now",
    );
    expect(sendData).not.toHaveBeenCalled();
  });
});
