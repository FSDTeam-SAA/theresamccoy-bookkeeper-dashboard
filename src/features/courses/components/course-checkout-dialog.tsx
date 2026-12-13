"use client";

import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { StripeElementsOptions } from "@stripe/stripe-js";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import { isEnrolled, useCourseCheckout, useRefreshCourses } from "../api";
import {
  ENROLL_POLL_INTERVAL_MS,
  ENROLL_POLL_TIMEOUT_MS,
  courseHref,
} from "../constants";
import type { CheckoutIntent, CourseSummary } from "../types";

const appearance: StripeElementsOptions["appearance"] = {
  theme: "stripe",
  variables: { colorPrimary: "#063231", borderRadius: "6px" },
};

type Phase = "summary" | "paying" | "confirming" | "enrolled" | "timeout";

/** Polls until the webhook has created the enrolment, then reports the outcome. */
function EnrolmentWatcher({
  courseId,
  onDone,
}: {
  courseId: string;
  onDone: (enrolled: boolean) => void;
}) {
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();
    const tick = async () => {
      let found = false;
      try {
        found = await isEnrolled(courseId);
      } catch {
        // Transient errors: keep polling until the timeout.
      }
      if (cancelled) return;
      if (found) return onDone(true);
      if (Date.now() - started >= ENROLL_POLL_TIMEOUT_MS) return onDone(false);
      timer = setTimeout(() => void tick(), ENROLL_POLL_INTERVAL_MS);
    };
    timer = setTimeout(() => void tick(), ENROLL_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);
  return null;
}

function PayForm({
  price,
  onPaid,
  onCancel,
}: {
  price: string;
  onPaid: () => void;
  onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setMessage(null);
    const result = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: {
        return_url: `${window.location.origin}/dashboard/courses`,
      },
    });
    setSubmitting(false);
    if (result.error) {
      setMessage(
        result.error.message ?? "Your payment could not be completed.",
      );
      return;
    }
    const status = result.paymentIntent?.status;
    if (status === "succeeded" || status === "processing") onPaid();
    else setMessage("The payment was not completed. Please try again.");
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4"
      aria-label="Pay for course"
    >
      <PaymentElement onReady={() => setReady(true)} />
      {message && (
        <p role="alert" className="text-[14px] text-red-600">
          {message}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="submit"
          variant="brand"
          disabled={!stripe || !elements || !ready || submitting}
          aria-busy={submitting}
        >
          {submitting ? "Processing…" : `Pay ${price}`}
        </Button>
        <Button
          type="button"
          variant="brand-outline"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Buy a paid course: create the intent, confirm the card, wait for the webhook enrolment. */
export function CourseCheckoutDialog({
  course,
  onClose,
}: {
  course: CourseSummary;
  onClose: () => void;
}) {
  const checkout = useCourseCheckout();
  const refresh = useRefreshCourses();
  const [phase, setPhase] = useState<Phase>("summary");
  const [intent, setIntent] = useState<CheckoutIntent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const configured = stripeConfigured();
  const price = formatCurrency(course.price);

  const start = async () => {
    setError(null);
    try {
      setIntent(await checkout.mutateAsync(course._id));
      setPhase("paying");
    } catch (e) {
      setError(getErrorMessage(e, "Could not start the payment."));
    }
  };

  const finish = (enrolled: boolean) => {
    setPhase(enrolled ? "enrolled" : "timeout");
    if (enrolled) void refresh();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && phase !== "confirming") {
          if (phase === "enrolled") void refresh();
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Buy {course.name}</DialogTitle>
          <DialogDescription>
            One-time payment of {price}. You are enrolled as soon as the payment
            is confirmed.
          </DialogDescription>
        </DialogHeader>

        {!configured ? (
          <p role="alert" className="text-[14px] text-red-600">
            Payments are not available right now.
          </p>
        ) : (
          <>
            {phase === "summary" && (
              <div className="flex flex-col gap-3">
                {error && (
                  <p role="alert" className="text-[14px] text-red-600">
                    {error}
                  </p>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="brand"
                    disabled={checkout.isPending}
                    onClick={() => void start()}
                  >
                    {checkout.isPending
                      ? "Preparing…"
                      : `Continue to payment · ${price}`}
                  </Button>
                  <Button variant="brand-outline" onClick={onClose}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {phase === "paying" && intent && (
              <Elements
                stripe={getStripe()}
                options={{ clientSecret: intent.clientSecret, appearance }}
              >
                <PayForm
                  price={formatCurrency(intent.amount || course.price)}
                  onPaid={() => setPhase("confirming")}
                  onCancel={onClose}
                />
              </Elements>
            )}
            {phase === "confirming" && (
              <>
                <p role="status">
                  Payment received. Confirming your enrolment…
                </p>
                <EnrolmentWatcher courseId={course._id} onDone={finish} />
              </>
            )}
            {phase === "enrolled" && (
              <div className="flex flex-col items-start gap-3">
                <p
                  role="status"
                  className="text-[16px] font-medium text-[#00832c]"
                >
                  You&apos;re enrolled
                </p>
                <Button asChild variant="brand">
                  <Link href={courseHref(course._id)}>Go to course</Link>
                </Button>
              </div>
            )}
            {phase === "timeout" && (
              <div className="flex flex-col items-start gap-3">
                <p role="status">
                  Your payment is being confirmed; this page will update shortly
                </p>
                <Button variant="brand-outline" onClick={onClose}>
                  Close
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
