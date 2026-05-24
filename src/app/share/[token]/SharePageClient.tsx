"use client";

import { useEffect, useState } from "react";
import type { ExerciseProgram, ProgramExerciseItem } from "@/types/program";
import { DEFAULT_DISCLAIMER } from "@/types/user";
import { ExpandableExerciseImage } from "@/components/ExpandableExerciseImage";

type ShareData = {
  program: Pick<ExerciseProgram, "id" | "title" | "patientLabel" | "items">;
  clinicName?: string;
  clinicianName?: string;
  logoUrl?: string;
  disclaimer?: string;
};

type Props = { token: string };

export function SharePageClient({ token }: Props) {
  const [data, setData] = useState<ShareData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/share/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const json = (await res.json()) as ShareData & { error?: string };
        if (!res.ok) {
          setError(json.error ?? "Could not load program.");
          return;
        }
        setData(json);
      })
      .catch(() => setError("Could not load program."))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <p className="text-sm text-ink-muted">Loading…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper px-4">
        <div className="text-center max-w-sm">
          <p className="font-serif text-xl font-semibold text-ink">Link unavailable</p>
          <p className="mt-2 text-sm text-ink-muted">{error}</p>
        </div>
      </div>
    );
  }

  const { program, clinicName, clinicianName, logoUrl, disclaimer } = data;
  const sortedItems = [...program.items].sort((a, b) => a.order - b.order);
  const effectiveDisclaimer = disclaimer || DEFAULT_DISCLAIMER;

  return (
    <div className="min-h-screen bg-paper">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-6 sm:py-8">
        {/* Clinic header */}
        <div className="mb-8">
          {logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="Clinic logo" className="h-12 w-auto mb-3 object-contain" />
          )}
          {clinicName && (
            <p className="font-semibold text-ink">{clinicName}</p>
          )}
          {clinicianName && (
            <p className="text-sm text-ink-muted">{clinicianName}</p>
          )}
          <div className="mt-4 border-b border-border" />
        </div>

        {/* Program title */}
        <div className="mb-6">
          <h1 className="font-serif text-2xl font-semibold leading-snug text-ink">{program.title}</h1>
          {program.patientLabel && (
            <p className="mt-1 text-sm text-ink-muted">{program.patientLabel}</p>
          )}
          <p className="mt-1 text-xs text-ink-muted">
            {sortedItems.length} exercise{sortedItems.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Disclaimer */}
        <p className="mb-8 rounded-md border border-accent/20 bg-accent/5 px-3 py-2 text-xs italic text-ink-muted">
          {effectiveDisclaimer}
        </p>

        {/* Exercise list */}
        <div className="space-y-10">
          {sortedItems.map((item, idx) => (
            <ExerciseBlock key={item.id} item={item} index={idx} />
          ))}
        </div>

        {/* Footer */}
        <div className="mt-12 border-t border-border pt-6">
          <p className="text-xs italic text-ink-muted">{effectiveDisclaimer}</p>
          <p className="mt-3 text-xs text-ink-muted">
            Powered by{" "}
            <span className="font-medium">Move Sketch</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function ExerciseBlock({
  item,
  index,
}: {
  item: ProgramExerciseItem;
  index: number;
}) {
  const approvedAttachments = (item.attachments ?? []).filter(
    (a) => a.clinicianApproved,
  );

  return (
    <div className="paper-card rounded-xl overflow-hidden">
      {/* Image */}
      {item.imageUrl && (
        <div className="border-b border-border bg-[#fffdf7] p-4 flex justify-center">
          <ExpandableExerciseImage
            src={item.imageUrl}
            alt={`${item.name} exercise illustration`}
            title={item.name}
          />
        </div>
      )}

      <div className="p-5 space-y-4">
        {/* Title */}
        <div>
          <p className="text-xs font-mono text-ink-muted">Exercise {index + 1}</p>
          <h2 className="font-serif text-xl font-semibold text-ink">{item.name}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {item.bodyArea}
            {item.equipment !== "None" && ` · ${item.equipment}`}
          </p>
        </div>

        {/* Prescription */}
        {(item.sets || item.reps || item.frequency) && (
          <dl className="flex flex-wrap gap-4 text-sm">
            {item.sets && (
              <div>
                <dt className="font-medium text-ink">Sets</dt>
                <dd className="text-ink-muted">{item.sets}</dd>
              </div>
            )}
            {item.reps && (
              <div>
                <dt className="font-medium text-ink">Reps</dt>
                <dd className="text-ink-muted">{item.reps}</dd>
              </div>
            )}
            {item.frequency && (
              <div>
                <dt className="font-medium text-ink">Frequency</dt>
                <dd className="text-ink-muted">{item.frequency}</dd>
              </div>
            )}
          </dl>
        )}

        {/* Instructions */}
        {item.instructions.length > 0 && (
          <div>
            <p className="text-sm font-medium text-ink">Instructions</p>
            <ol className="mt-1.5 space-y-1 text-sm text-ink-muted list-decimal list-inside">
              {item.instructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Notes */}
        {item.notes && (
          <div>
            <p className="text-sm font-medium text-ink">Notes</p>
            <p className="mt-1 text-sm text-ink-muted">{item.notes}</p>
          </div>
        )}

        {/* Approved attachments */}
        {approvedAttachments.length > 0 && (
          <div>
            <p className="text-sm font-medium text-ink mb-2">Links</p>
            <p className="text-xs italic text-ink-muted mb-2">
              External links are provided at the clinician&apos;s discretion.
            </p>
            <ul className="space-y-1">
              {approvedAttachments.map((att) => (
                <li key={att.id}>
                  <a
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-accent hover:underline break-all"
                  >
                    {att.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
