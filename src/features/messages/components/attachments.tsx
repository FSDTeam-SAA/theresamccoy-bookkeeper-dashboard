"use client";

import { useState } from "react";
import { FileText, Loader2, Paperclip, RotateCw, X } from "lucide-react";
import { downloadDocument } from "@/features/documents/api";
import { formatFileSize } from "@/features/documents/types";
import { getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { ApiAttachment } from "../types";

const chip =
  "inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] outline-none focus-visible:ring-[3px] focus-visible:ring-brand-400/40";

/** A shared file; the download goes through the API, which re-checks access. */
export function AttachmentChip({
  attachment,
  mine,
}: {
  attachment: ApiAttachment;
  mine: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = attachment.originalName ?? attachment.title;

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      await downloadDocument({
        _id: attachment._id,
        title: attachment.title,
        latest: { originalName: name },
      });
    } catch (e) {
      setError(getErrorMessage(e, "The file couldn't be downloaded."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="flex max-w-full flex-col gap-1">
      <button
        type="button"
        onClick={() => void download()}
        disabled={busy}
        aria-label={`Download ${name}${attachment.size ? `, ${formatFileSize(attachment.size)}` : ""}`}
        className={cn(
          chip,
          "cursor-pointer disabled:cursor-wait disabled:opacity-70",
          mine
            ? "border-white/30 bg-white/10 text-mist hover:bg-white/20"
            : "border-[#d5e4e3] bg-brand-50 text-[#102a2b] hover:bg-brand-100",
        )}
      >
        {busy ? (
          <Loader2 aria-hidden className="size-4 shrink-0 animate-spin" />
        ) : (
          <FileText aria-hidden className="size-4 shrink-0" />
        )}
        <span className="truncate">{name}</span>
        {attachment.size ? (
          <span className="shrink-0 opacity-70">
            {formatFileSize(attachment.size)}
          </span>
        ) : null}
      </button>
      {error ? (
        <span role="alert" className="text-[12px] text-red-600">
          {error}
        </span>
      ) : null}
    </span>
  );
}

export type StagedFile = {
  key: string;
  file: File;
  status: "ready" | "uploading" | "uploaded" | "error";
  progress: number;
  documentId?: string;
  error?: string;
};

/** A file chosen in the composer, with upload progress and remove/retry. */
export function StagedChip({
  item,
  disabled,
  onRemove,
  onRetry,
}: {
  item: StagedFile;
  disabled: boolean;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const failed = item.status === "error";
  return (
    <li className="flex max-w-full flex-col gap-1">
      <span
        className={cn(
          chip,
          failed
            ? "border-red-300 bg-red-50 text-red-700"
            : "border-[#d5e4e3] bg-brand-50 text-[#102a2b]",
        )}
      >
        {item.status === "uploading" ? (
          <Loader2 aria-hidden className="size-4 shrink-0 animate-spin" />
        ) : (
          <Paperclip aria-hidden className="size-4 shrink-0" />
        )}
        <span className="truncate">{item.file.name}</span>
        <span className="shrink-0 opacity-70">
          {item.status === "uploading"
            ? `${item.progress}%`
            : item.status === "uploaded"
              ? "Uploaded"
              : formatFileSize(item.file.size)}
        </span>
        {failed ? (
          <button
            type="button"
            onClick={onRetry}
            disabled={disabled}
            aria-label={`Retry upload of ${item.file.name}`}
            className="cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            <RotateCw aria-hidden className="size-4" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Remove ${item.file.name}`}
          className="cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed"
        >
          <X aria-hidden className="size-4" />
        </button>
      </span>
      {failed && item.error ? (
        <span role="alert" className="text-[12px] text-red-600">
          {item.error}
        </span>
      ) : null}
    </li>
  );
}
