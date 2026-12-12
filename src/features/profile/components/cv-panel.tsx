"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";
import { getErrorDetail, getErrorMessage, getErrorStatus } from "@/lib/http";
import { useGenerateCv, useRefineCv } from "../api";
import {
  CV_SCOPES,
  MAX_REFINE_INSTRUCTION,
  type CvScope,
  type GeneratedCv,
} from "../cv-types";
import {
  SectionCard,
  chipClass,
  fieldClass,
  fieldLabelClass,
} from "./profile-ui";

/**
 * 502/503 mean the AI service (not the user's request) failed. When it explains
 * why (e.g. "Missing required fields for CV generation"), show that reason.
 */
function aiError(error: unknown, fallback: string) {
  const status = getErrorStatus(error);
  if (status === 502 || status === 503) {
    const detail = getErrorDetail(error);
    if (status === 502 && detail && !/external service error/i.test(detail))
      return /missing|required|incomplete/i.test(detail)
        ? `The AI needs more information: ${detail}. Complete your profile (work history, skills and assessment) and try again.`
        : `The AI couldn’t finish this: ${detail}`;
    return "The AI service is unavailable right now. Please try again in a minute.";
  }
  return getErrorMessage(error, fallback);
}

function CvBody({ cv }: { cv: GeneratedCv }) {
  const list = (items?: string[]) =>
    items?.length ? (
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item} className={chipClass}>
            {item}
          </li>
        ))}
      </ul>
    ) : null;
  const heading = "font-onest text-[16px] font-medium text-ink";
  const body = "font-onest text-[16px] leading-[1.5] font-light text-ink-400";
  return (
    <div className="flex flex-col gap-5">
      {cv.headline ? (
        <p className="font-onest text-[20px] leading-[1.3] font-medium text-ink">
          {cv.headline}
        </p>
      ) : null}
      {list(cv.chips)}
      {cv.summary ? <p className={body}>{cv.summary}</p> : null}
      {cv.coreCompetencies?.length ? (
        <div className="flex flex-col gap-2">
          <h3 className={heading}>Core competencies</h3>
          {list(cv.coreCompetencies)}
        </div>
      ) : null}
      {cv.assessment?.highlights?.length || cv.assessment?.note ? (
        <div className="flex flex-col gap-2">
          <h3 className={heading}>Skills assessment</h3>
          {cv.assessment.highlights?.length ? (
            <ul className="list-disc pl-5">
              {cv.assessment.highlights.map((h) => (
                <li key={h} className={body}>
                  {h}
                </li>
              ))}
            </ul>
          ) : null}
          {cv.assessment.note ? (
            <p className={body}>{cv.assessment.note}</p>
          ) : null}
        </div>
      ) : null}
      {cv.industriesServed?.length ? (
        <div className="flex flex-col gap-2">
          <h3 className={heading}>Industries served</h3>
          {list(cv.industriesServed)}
        </div>
      ) : null}
      {cv.experience?.length ? (
        <div className="flex flex-col gap-3">
          <h3 className={heading}>Experience</h3>
          {cv.experience.map((item, i) => (
            <div key={`${item.heading}-${i}`} className="flex flex-col gap-0.5">
              <p className="font-onest text-[16px] font-medium text-ink">
                {item.heading}
                {item.period ? (
                  <span className="font-light text-[#6a6a6a]">
                    {" "}
                    · {item.period}
                  </span>
                ) : null}
              </p>
              <p className={body}>{item.description}</p>
            </div>
          ))}
        </div>
      ) : null}
      {cv.ownWords?.quote ? (
        <blockquote className="border-l-2 border-brand-200 pl-4">
          <p className={body}>“{cv.ownWords.quote}”</p>
          {cv.ownWords.context ? (
            <footer className="font-onest text-[14px] text-[#6a6a6a]">
              {cv.ownWords.context}
            </footer>
          ) : null}
        </blockquote>
      ) : null}
      {cv.education ? (
        <div className="flex flex-col gap-1">
          <h3 className={heading}>Education</h3>
          <p className={body}>{cv.education}</p>
        </div>
      ) : null}
    </div>
  );
}

function RefineDialog({
  open,
  onOpenChange,
  experienceCount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  experienceCount: number;
}) {
  const refine = useRefineCv();
  const [scope, setScope] = useState<CvScope>("summary");
  const [index, setIndex] = useState(0);
  const [instruction, setInstruction] = useState("");
  const trimmed = instruction.trim();
  const needsIndex = scope === "experience" && experienceCount > 1;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!trimmed || refine.isPending) return;
    try {
      await refine.mutateAsync({
        scope,
        instruction: trimmed,
        ...(scope === "experience" ? { index } : {}),
      });
      toast.success("CV updated");
      setInstruction("");
      onOpenChange(false);
    } catch (error) {
      toast.error(aiError(error, "We couldn’t refine your CV."));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !refine.isPending && onOpenChange(next)}
    >
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Refine your CV with AI</DialogTitle>
            <DialogDescription>
              Choose a section and describe what to change. This can take up to
              a minute.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <label htmlFor="cv-scope" className={fieldLabelClass}>
              Section
            </label>
            <select
              id="cv-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as CvScope)}
              className={fieldClass}
              disabled={refine.isPending}
            >
              {CV_SCOPES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          {needsIndex ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="cv-index" className={fieldLabelClass}>
                Which experience entry
              </label>
              <select
                id="cv-index"
                value={index}
                onChange={(e) => setIndex(Number(e.target.value))}
                className={fieldClass}
                disabled={refine.isPending}
              >
                {Array.from({ length: experienceCount }, (_, i) => (
                  <option key={i} value={i}>
                    Entry {i + 1}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <label htmlFor="cv-instruction" className={fieldLabelClass}>
              Instruction
            </label>
            <Textarea
              id="cv-instruction"
              value={instruction}
              maxLength={MAX_REFINE_INSTRUCTION}
              rows={4}
              placeholder="e.g. Make the summary more concise and emphasize Xero reconciliation."
              onChange={(e) => setInstruction(e.target.value)}
              disabled={refine.isPending}
              className={fieldClass}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={refine.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={!trimmed || refine.isPending}
            >
              {refine.isPending ? "Refining…" : "Refine"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** AI CV: generate it from the profile and assessment, then refine by section. */
export function CvPanel({
  cv,
  generatedAt,
}: {
  cv?: GeneratedCv;
  generatedAt?: string;
}) {
  const generate = useGenerateCv();
  const [refining, setRefining] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const hasCv = Boolean(cv?.headline || cv?.summary);

  async function run() {
    setConfirmRegenerate(false);
    try {
      await generate.mutateAsync();
      toast.success(hasCv ? "CV regenerated" : "CV generated");
    } catch (error) {
      toast.error(aiError(error, "We couldn’t generate your CV."));
    }
  }

  return (
    <SectionCard title="AI-generated CV" titleId="profile-cv">
      <div className="flex flex-col gap-4" aria-busy={generate.isPending}>
        {hasCv && cv ? (
          <>
            {generatedAt ? (
              <p className="font-onest text-[14px] text-[#6a6a6a]">
                Generated {formatDate(generatedAt)}
              </p>
            ) : null}
            <CvBody cv={cv} />
          </>
        ) : (
          <p className="font-onest text-[16px] font-light text-ink-400">
            Generate a polished CV from your profile and skills assessment. You
            can then refine any section with AI before sharing it with
            businesses.
          </p>
        )}
        {generate.isPending ? (
          <p role="status" className="font-onest text-[14px] text-brand-900">
            Generating your CV… this can take up to a minute. Please keep this
            page open.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="brand"
            disabled={generate.isPending}
            onClick={() => (hasCv ? setConfirmRegenerate(true) : void run())}
          >
            {generate.isPending
              ? "Generating…"
              : hasCv
                ? "Regenerate CV"
                : "Generate my CV"}
          </Button>
          {hasCv ? (
            <Button
              type="button"
              variant="brand-outline"
              disabled={generate.isPending}
              onClick={() => setRefining(true)}
            >
              Refine with AI
            </Button>
          ) : null}
        </div>
      </div>
      <RefineDialog
        open={refining}
        onOpenChange={setRefining}
        experienceCount={cv?.experience?.length ?? 0}
      />
      <Dialog open={confirmRegenerate} onOpenChange={setConfirmRegenerate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Regenerate your CV?</DialogTitle>
            <DialogDescription>
              This replaces your current CV, including any changes you made with
              “Refine with AI”.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmRegenerate(false)}
            >
              Keep current CV
            </Button>
            <Button type="button" variant="brand" onClick={() => void run()}>
              Regenerate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
