"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useBookkeeperProfile } from "@/features/account/api";
import { getErrorMessage } from "@/lib/http";
import { useSaveWizardStep, useSubmitApplication } from "../api";
import { APPLY_STEPS, SUBMISSIONS_HREF } from "../constants";
import { firstIncompleteStep, profileToDraft } from "../mappers";
import { useOnboardingStore } from "../store";
import { ApplyStepper } from "./apply-stepper";
import { STEP_HEADING_ID } from "./fields";
import { PersonalStep } from "./personal-step";
import { ExperienceStep } from "./experience-step";
import { SkillsStep } from "./skills-step";
import { AssessmentStep } from "./assessment-step";
import { AvailabilityStep } from "./availability-step";

const placeholder = (
  <div
    aria-busy="true"
    className="min-h-[663px] w-full rounded-lg bg-white drop-shadow-[4px_4px_6px_rgba(0,0,0,0.12)]"
  />
);

/**
 * The 5-step application. Progress lives on the server: each Next saves that
 * step, and reopening the page resumes at the first step without data.
 */
export function ApplyWizard() {
  const router = useRouter();
  const profile = useBookkeeperProfile();
  const step = useOnboardingStore((s) => s.step);
  const hydrated = useOnboardingStore((s) => s.hydrated);
  const saving = useOnboardingStore((s) => s.saving);
  const goTo = useOnboardingStore((s) => s.goTo);
  const saveStep = useSaveWizardStep();
  const submitApplication = useSubmitApplication();
  const previousStep = useRef(step);
  const started = useRef(false);

  // Load saved progress once. A fresh visit starts with an empty draft.
  useEffect(() => {
    if (!profile.isSuccess || started.current) return;
    started.current = true;
    const saved = profile.data;
    // Already applied and not rejected: the status page is the right place.
    if (saved?.applicationStatus === "submitted" && saved.status !== "rejected") {
      router.replace(SUBMISSIONS_HREF);
      return;
    }
    useOnboardingStore.getState().hydrate({
      draft: profileToDraft(saved),
      profileId: saved?._id ?? null,
      step: firstIncompleteStep(saved),
    });
  }, [profile.isSuccess, profile.data, router]);

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.getElementById(STEP_HEADING_ID)?.focus({ preventScroll: true });
  }, [step]);

  /** Saves the current step; resolves false (after a toast) when it failed. */
  async function persistCurrentStep(): Promise<boolean> {
    const state = useOnboardingStore.getState();
    state.setSaving(true);
    try {
      const profileId = await saveStep.mutateAsync({
        key: APPLY_STEPS[state.step].key,
        draft: state.draft,
        profileId: state.profileId,
        resumeFile: state.resumeFile,
      });
      state.setProfileId(profileId);
      if (APPLY_STEPS[state.step].key === "assessment") state.setResumeFile(null);
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "We couldn’t save this step. Please try again."));
      return false;
    } finally {
      state.setSaving(false);
    }
  }

  const next = async () => {
    if (await persistCurrentStep()) goTo(useOnboardingStore.getState().step + 1);
  };
  const back = () => goTo(step - 1);

  const submit = async () => {
    if (!(await persistCurrentStep())) return;
    try {
      await submitApplication.mutateAsync();
    } catch (error) {
      // e.g. 400 "Complete required fields: uploadResume, …"
      toast.error(getErrorMessage(error, "We couldn’t submit your application."));
      return;
    }
    toast.success("Application submitted", {
      description: "We’ll review it and be in touch soon.",
    });
    useOnboardingStore.getState().reset();
    router.push(SUBMISSIONS_HREF);
  };

  if (profile.isError)
    return (
      <div role="alert" className="w-full rounded-lg bg-white p-8 text-center font-onest">
        <p>We couldn’t load your application.</p>
        <button type="button" className="mt-2 underline" onClick={() => void profile.refetch()}>
          Try again
        </button>
      </div>
    );
  if (!hydrated) return placeholder;

  const steps = [
    <PersonalStep key="personal" onNext={next} />,
    <ExperienceStep key="experience" onNext={next} onBack={back} />,
    <SkillsStep key="skills" onNext={next} onBack={back} />,
    <AssessmentStep key="assessment" onNext={next} onBack={back} />,
    <AvailabilityStep
      key="availability"
      onNext={submit}
      onBack={back}
      submitting={saving || submitApplication.isPending}
    />,
  ];

  return (
    <>
      <ApplyStepper current={step} onSelect={goTo} />
      <div
        aria-busy={saving}
        className="w-full rounded-lg bg-white p-4 drop-shadow-[4px_4px_6px_rgba(0,0,0,0.12)] sm:p-8"
      >
        {steps[step]}
      </div>
    </>
  );
}
