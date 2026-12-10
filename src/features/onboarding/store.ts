import { create } from "zustand";
import { APPLY_STEPS } from "./constants";
import { EMPTY_DRAFT, type ApplyDraft } from "./schema";

/**
 * In-session state of the /apply wizard. Deliberately NOT persisted: the
 * server (`GET /bookkeeper/profile/me`) is the source of truth, and each step
 * is saved when the user presses Next. This only keeps unsaved edits while
 * moving Back/Next, plus the chosen resume `File` (which cannot be stored).
 */
type OnboardingState = {
  step: number;
  draft: ApplyDraft;
  /** Bookkeeper profile `_id` once step 1 has been saved. */
  profileId: string | null;
  /** A newly chosen resume, uploaded on the Assessment step. */
  resumeFile: File | null;
  saving: boolean;
  /** True once server data has been loaded into the draft. */
  hydrated: boolean;
  saveStep: <K extends keyof ApplyDraft>(key: K, values: ApplyDraft[K]) => void;
  setResumeFile: (file: File | null) => void;
  setProfileId: (id: string) => void;
  setSaving: (saving: boolean) => void;
  goTo: (step: number) => void;
  /** Loads server data (and where to resume). Replaces any local edits. */
  hydrate: (input: { draft: ApplyDraft; profileId: string | null; step: number }) => void;
  reset: () => void;
};

const clampStep = (step: number) =>
  Math.min(Math.max(0, Math.trunc(step) || 0), APPLY_STEPS.length - 1);

export const useOnboardingStore = create<OnboardingState>()((set) => ({
  step: 0,
  draft: EMPTY_DRAFT,
  profileId: null,
  resumeFile: null,
  saving: false,
  hydrated: false,
  saveStep: (key, values) =>
    set((state) => ({ draft: { ...state.draft, [key]: values } })),
  setResumeFile: (resumeFile) => set({ resumeFile }),
  setProfileId: (profileId) => set({ profileId }),
  setSaving: (saving) => set({ saving }),
  goTo: (step) => set({ step: clampStep(step) }),
  hydrate: ({ draft, profileId, step }) =>
    set({ draft, profileId, step: clampStep(step), resumeFile: null, hydrated: true }),
  reset: () =>
    set({
      step: 0,
      draft: EMPTY_DRAFT,
      profileId: null,
      resumeFile: null,
      saving: false,
      hydrated: false,
    }),
}));
