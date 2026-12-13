"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useConversations } from "@/features/messages/api";
import { conversationHref } from "@/features/messages/constants";
import { timeAgo } from "@/lib/format";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useBookkeeperOverview } from "../api";
import { CompletionRing } from "../components/completion-ring";
import { OnboardingPrompt } from "../components/onboarding-prompt";
import { WelcomeHeader } from "../components/welcome-header";
import {
  ASSESSMENTS_HREF,
  type QuickAction,
  type StatCard,
} from "../constants";
import {
  CHECKLIST_LABELS,
  MARKETPLACE_BANNER,
  VETTING_LABEL,
  assessmentView,
  nextAssessment,
} from "../lib";
import type { BookkeeperOverview } from "../types";

const card =
  "rounded-[8px] bg-mist-50 drop-shadow-[0px_4px_3px_rgba(0,0,0,0.1)]";
const panel =
  "flex flex-col gap-6 rounded-[8px] bg-white p-4 drop-shadow-[4px_4px_5px_rgba(0,0,0,0.12)] lg:min-h-[322px]";
const panelButton = "h-12 w-full rounded-[4px] px-4 text-[16px] font-medium";

const statusColor = {
  "In Progress": "text-[#0060a4]",
  "Not Started": "text-[#94a3b8]",
  Submitted: "text-[#0060a4]",
  Approved: "text-[#059669]",
} as const;

function PanelHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col gap-2 leading-[1.2]">
      <h2 className="text-[18px] font-semibold text-ink">{title}</h2>
      <p className="text-[14px] font-light text-grey-200">{description}</p>
    </div>
  );
}

function Dashboard({ data }: { data: BookkeeperOverview }) {
  const { conversations } = useConversations();
  const banner = MARKETPLACE_BANNER[data.marketplaceStatus];
  const vetting = VETTING_LABEL[data.vettingStatus];
  const unread = conversations.reduce((sum, c) => sum + c.unread, 0);
  const training = data.trainingProgress;
  const next = nextAssessment(data.assessments);
  const threads = conversations.filter((c) => c.last).slice(0, 2);

  const stats: StatCard[] = [
    { label: "Vetting Status", value: vetting.text, dot: vetting.dot },
    {
      label: "Assessment Score",
      value:
        data.assessmentScore !== null
          ? `${Math.round(data.assessmentScore)} / 100`
          : "Not scored yet",
      dot: "#f59e0b",
    },
    { label: "Unread Messages", value: String(unread), dot: "#10b981" },
    {
      label: "Training Progress",
      value: training.totalLessons
        ? `${training.completedLessons} of ${training.totalLessons} lessons`
        : "Not started",
      dot: "#3b82f6",
    },
  ];

  const quickActions: QuickAction[] = [
    {
      title: "Complete Profile",
      description: "Add missing sections",
      icon: "/images/dashboard/overview/person.svg",
      href: "/dashboard/profile/edit",
    },
    {
      title: next?.status === "draft" ? "Continue Assessment" : "Assessments",
      description: next ? next.title : "View your assessments",
      icon: "/images/dashboard/overview/paper.svg",
      href: ASSESSMENTS_HREF,
    },
    {
      title: "View Projects",
      description: `${data.activeProjectsCount} active · ${data.pendingRequestsCount} pending request${data.pendingRequestsCount === 1 ? "" : "s"}`,
      icon: "/images/dashboard/overview/message-text.svg",
      href: "/dashboard/engagement",
    },
  ];

  return (
    <>
      <section
        aria-label="Marketplace status"
        className="flex min-h-[130px] flex-col justify-center gap-4 rounded-[12px] bg-[linear-gradient(94.38deg,#063231_0%,#0b4a47_101.62%)] p-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-col gap-[10px]">
          <p className="font-instrument text-[12px] leading-[1.2] font-semibold tracking-[0.96px] text-brand-200 uppercase">
            Marketplace Status
          </p>
          <p className="text-[24px] leading-[1.2] font-semibold text-white">
            {banner.title}
          </p>
          <p className="text-[13px] text-brand-200">{banner.hint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.availability && (
            <span className="flex h-12 items-center justify-center gap-[6px] rounded-[8px] bg-[rgba(76,175,130,0.15)] px-4 text-[12px] leading-[1.2] font-medium text-[#94b8a2] capitalize">
              <span
                aria-hidden="true"
                className="size-[6px] rounded-[3px] bg-[#94b8a2]"
              />
              {data.availability}
            </span>
          )}
          <Link
            href="/dashboard/profile"
            className="flex h-12 items-center justify-center gap-2 rounded-[8px] border border-[rgba(247,250,249,0.15)] bg-[rgba(247,250,249,0.1)] p-4 text-[12px] leading-[1.5] font-medium text-mist transition-colors hover:bg-[rgba(247,250,249,0.18)]"
          >
            View Public Profile
            <Image
              src="/images/dashboard/overview/arrow-up.svg"
              alt=""
              width={16}
              height={16}
              className="rotate-90"
            />
          </Link>
        </div>
      </section>

      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <li
            key={stat.label}
            className={cn(
              card,
              "flex min-h-[139px] flex-col justify-center gap-4 p-4",
            )}
          >
            <p className="font-wix text-[14px] leading-[1.2] text-grey-300">
              {stat.label}
            </p>
            <p className="flex items-center gap-3 text-[24px] leading-[1.2] font-semibold text-brand-900">
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: stat.dot }}
              />
              {stat.value}
            </p>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className={cn(panel, "justify-center")}>
          <PanelHeading
            title="Profile Completion"
            description="Complete your profile to attract more clients."
          />
          <div className="flex flex-1 items-center gap-4">
            <CompletionRing percent={data.profileCompletion.percentage} />
            <ul className="flex flex-col gap-[6px]">
              {CHECKLIST_LABELS.map(([key, label]) => {
                const done = data.profileCompletion.checklist[key];
                return (
                  <li key={key} className="flex items-center gap-2">
                    {done ? (
                      <span className="flex size-4 items-center justify-center rounded-[8px] bg-brand-900">
                        <Image
                          src="/images/dashboard/overview/check.svg"
                          alt=""
                          width={9}
                          height={9}
                        />
                      </span>
                    ) : (
                      <span className="size-4 rounded-[8px] border-2 border-brand-100" />
                    )}
                    <span
                      className={cn(
                        "text-[14px] leading-[1.2] font-light",
                        done ? "text-[#102a2b]" : "text-muted-text",
                      )}
                    >
                      {label}
                      <span className="sr-only">
                        {done ? " (complete)" : " (incomplete)"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <Button asChild variant="brand" className={panelButton}>
            <Link href="/dashboard/profile/edit">Complete Profile</Link>
          </Button>
        </section>

        <section className={cn(panel, "justify-center gap-[34px]")}>
          <PanelHeading
            title="Assessments"
            description="Complete assessments to verify your skills."
          />
          {data.assessments.length === 0 ? (
            <p className="text-[14px] text-grey-200">
              No assessments are available right now.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {data.assessments.map((a) => {
                const view = assessmentView(a);
                return (
                  <li key={a.formId} className="flex flex-col gap-[2px]">
                    <div className="flex items-center justify-between text-[14px] leading-[1.2] font-light">
                      <span className="text-ink">{a.title}</span>
                      <span className={statusColor[view.label]}>
                        {view.label}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`${a.title} progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={view.progress}
                      className="mt-[5px] h-[5px] w-full overflow-hidden rounded-[3px] bg-[#e8f0ee]"
                    >
                      <div
                        className={cn(
                          "h-full rounded-[3px]",
                          view.progress === 100
                            ? "bg-[#059669]"
                            : "bg-[#1a5a7a]",
                        )}
                        style={{ width: `${view.progress}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Button asChild variant="brand-outline" className={panelButton}>
            <Link href={ASSESSMENTS_HREF}>
              {next?.status === "draft"
                ? "Continue Assessment"
                : "View Assessments"}
            </Link>
          </Button>
        </section>

        <section className={cn(panel, "justify-center")}>
          <PanelHeading
            title="Recent Messages"
            description="Your latest conversations."
          />
          {threads.length === 0 ? (
            <p className="text-[14px] text-grey-200">No messages yet.</p>
          ) : (
            <ul className="flex flex-col px-4 py-2">
              {threads.map((t, index) => (
                <li
                  key={t.id}
                  className={cn(
                    "flex items-center gap-2",
                    index === 0 && threads.length > 1
                      ? "border-b-[0.5px] border-[rgba(100,116,139,0.51)] pb-3"
                      : "py-3",
                  )}
                >
                  <Link
                    href={conversationHref(t.id)}
                    className="flex min-w-0 flex-1 items-start gap-2"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-[9px] text-[14px] leading-[1.2]">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "truncate font-medium",
                            t.unread ? "text-ink" : "text-ink-400",
                          )}
                        >
                          {t.name}
                        </span>
                        <span className="shrink-0 font-light text-grey-200">
                          {t.last ? timeAgo(t.last.at) : ""}
                        </span>
                      </div>
                      <p className="truncate font-light text-grey-200">
                        {t.last?.mine ? "You: " : ""}
                        {t.last?.text}
                      </p>
                    </div>
                    {t.unread > 0 && (
                      <span
                        aria-label="Unread"
                        className="mt-1 size-[7px] shrink-0 rounded-full bg-brand-900"
                      />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Button asChild variant="brand-outline" className={panelButton}>
            <Link href="/dashboard/messages">View All Messages</Link>
          </Button>
        </section>
      </div>

      <ul className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {quickActions.map((action) => (
          <li key={action.title}>
            <Link
              href={action.href}
              className={cn(
                card,
                "flex h-full min-h-[139px] flex-col justify-between gap-4 p-4 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-400",
              )}
            >
              <Image src={action.icon} alt="" width={24} height={24} />
              <span className="flex flex-col gap-1">
                <span className="text-[20px] leading-[1.2] font-semibold text-brand-900">
                  {action.title}
                </span>
                <span className="font-wix text-[14px] leading-[1.2] text-grey-300">
                  {action.description}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function OverviewPage() {
  const overview = useBookkeeperOverview();
  return (
    <>
      <WelcomeHeader />
      <main className="flex flex-col gap-6 p-4 font-onest sm:p-6">
        <OnboardingPrompt />
        {overview.isLoading ? (
          <p>Loading your dashboard…</p>
        ) : overview.isError || !overview.data ? (
          <p role="alert" className="text-red-600">
            {getErrorMessage(
              overview.error,
              "We couldn't load your dashboard.",
            )}
          </p>
        ) : (
          <Dashboard data={overview.data} />
        )}
      </main>
    </>
  );
}
