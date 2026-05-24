"use client";

import type { ExerciseProgram, PdfStyle } from "@/types/program";
import type { ClinicSettings } from "@/types/user";
import { PdfStyleSelector } from "./PdfStyleSelector";
import { ProgramPdfExportButton } from "@/components/ProgramPdfExportButton";
import {
  formatShareExpiry,
  isShareExpired,
  daysUntilShareExpiry,
} from "@/lib/share-expiry";

type Props = {
  program: ExerciseProgram;
  clinicSettings: ClinicSettings;
  userId?: string;
  shareLoading: boolean;
  shareError: string;
  onEnableShare: () => Promise<void>;
  onDisableShare: () => Promise<void>;
  onExtendShare?: () => Promise<void>;
  onCopyLink: () => void;
  onStyleChange: (style: PdfStyle) => Promise<void>;
  onPreview: () => void;
  onBeforeExport?: () => Promise<boolean>;
  onBeforeShare?: () => Promise<boolean>;
};

export function ExportSharingPanel({
  program,
  clinicSettings,
  userId,
  shareLoading,
  shareError,
  onEnableShare,
  onDisableShare,
  onExtendShare,
  onCopyLink,
  onStyleChange,
  onPreview,
  onBeforeExport,
  onBeforeShare,
}: Props) {
  const shareUrl =
    program.shareToken && typeof window !== "undefined"
      ? `${window.location.origin}/share/${program.shareToken}`
      : program.shareToken
        ? `/share/${program.shareToken}`
        : null;

  const expired =
    program.shareEnabled && isShareExpired(program.shareExpiresAt);
  const expiryLabel = formatShareExpiry(program.shareExpiresAt);
  const daysLeft = daysUntilShareExpiry(program.shareExpiresAt);

  async function handleEnableShare() {
    if (onBeforeShare && !(await onBeforeShare())) return;
    await onEnableShare();
  }

  return (
    <div className="rounded-xl border border-border bg-paper-elevated p-5 shadow-sm space-y-5">
      <h2 className="text-sm font-semibold text-ink">Export &amp; sharing</h2>

      <div className="space-y-2">
        <p className="text-xs font-medium text-ink">PDF style</p>
        <PdfStyleSelector
          selected={program.pdfStyle ?? clinicSettings.defaultPdfStyle ?? "sketch_notebook"}
          onChange={(style) => void onStyleChange(style)}
        />
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={onPreview}
          className="w-full rounded-md border border-border bg-paper px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper-elevated transition min-h-[44px]"
        >
          Preview handout
        </button>

        <ProgramPdfExportButton
          program={program}
          clinicSettings={clinicSettings}
          userId={userId}
          pdfStyle={program.pdfStyle ?? clinicSettings.defaultPdfStyle ?? "sketch_notebook"}
          className="w-full"
          onBeforeExport={onBeforeExport}
        />
      </div>

      <div className="space-y-2 pt-1 border-t border-border">
        <p className="text-xs font-medium text-ink">Share link</p>

        {!program.shareEnabled ? (
          <button
            type="button"
            disabled={shareLoading || program.items.length === 0}
            onClick={() => void handleEnableShare()}
            className="w-full rounded-md border border-border bg-paper px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper-elevated disabled:opacity-50 transition min-h-[44px]"
          >
            {shareLoading ? "Creating link…" : "Create share link"}
          </button>
        ) : (
          <>
            <p
              className={`text-xs italic rounded border px-2.5 py-2 leading-relaxed ${
                expired
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-blue-200 bg-blue-50 text-ink-muted"
              }`}
            >
              {expired
                ? "This link has expired. Revoke and create a new link to share again."
                : `Anyone with this link can view the program. ${expiryLabel}${
                    daysLeft !== null && daysLeft >= 0 && daysLeft <= 14
                      ? ` (${daysLeft}d left)`
                      : ""
                  }`}
            </p>
            {shareUrl && !expired && (
              <div className="flex gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  className="flex-1 min-w-0 rounded border border-border bg-white px-3 py-1.5 text-xs text-ink-muted outline-none select-all"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <button
                  type="button"
                  onClick={onCopyLink}
                  className="rounded border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper-elevated transition shrink-0"
                >
                  Copy
                </button>
              </div>
            )}
            <div className="flex flex-col gap-2">
              {onExtendShare && program.shareToken && !expired && (
                <button
                  type="button"
                  disabled={shareLoading}
                  onClick={() => void onExtendShare()}
                  className="w-full rounded-md border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
                >
                  Extend 30 days
                </button>
              )}
              <button
                type="button"
                disabled={shareLoading}
                onClick={() => void onDisableShare()}
                className="w-full rounded-md border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 transition"
              >
                {shareLoading ? "Revoking…" : "Revoke link"}
              </button>
            </div>
          </>
        )}

        {shareError && (
          <p className="text-xs text-red-600 font-medium">{shareError}</p>
        )}
      </div>
    </div>
  );
}
