"use client";

import { useRef, useState } from "react";
import JSZip from "jszip";
import type { ParsedCsv } from "@/lib/import/types";

const SUPPORTED_IMAGE_EXTS = [".png", ".jpg", ".jpeg", ".webp"];

type Props = {
  parsedCsv: ParsedCsv | null;
  imageFileMap: Map<string, File>;
  onCsvParsed: (text: string, filename: string) => void;
  onImagesLoaded: (map: Map<string, File>) => void;
};

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
      {children}
    </p>
  );
}

const inputClass =
  "w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring bg-white";

export function ExerciseImportUploader({
  parsedCsv,
  imageFileMap,
  onCsvParsed,
  onImagesLoaded,
}: Props) {
  const csvInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const [csvFilename, setCsvFilename] = useState<string | null>(null);
  const [imageLoadError, setImageLoadError] = useState<string | null>(null);
  const [loadingZip, setLoadingZip] = useState(false);

  function handleCsvFile(file: File) {
    setCsvFilename(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      onCsvParsed(text, file.name);
    };
    reader.readAsText(file);
  }

  function handleImageFiles(files: FileList) {
    setImageLoadError(null);
    const newMap = new Map(imageFileMap);
    let rejected = 0;
    for (const file of Array.from(files)) {
      const ext = "." + (file.name.split(".").pop() ?? "").toLowerCase();
      if (!SUPPORTED_IMAGE_EXTS.includes(ext)) {
        rejected++;
        continue;
      }
      newMap.set(file.name.toLowerCase(), file);
    }
    if (rejected > 0) {
      setImageLoadError(`${rejected} file(s) skipped — unsupported format.`);
    }
    onImagesLoaded(newMap);
  }

  async function handleZipFile(file: File) {
    setLoadingZip(true);
    setImageLoadError(null);
    try {
      const zip = await JSZip.loadAsync(file);
      const newMap = new Map(imageFileMap);
      let rejected = 0;

      for (const [relativePath, zipEntry] of Object.entries(zip.files)) {
        if (zipEntry.dir) continue;
        const name = relativePath.split("/").pop() ?? relativePath;
        const ext = "." + (name.split(".").pop() ?? "").toLowerCase();
        if (!SUPPORTED_IMAGE_EXTS.includes(ext)) {
          rejected++;
          continue;
        }
        const blob = await zipEntry.async("blob");
        const mimeType = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : `image/${ext.slice(1)}`;
        const imageFile = new File([blob], name, { type: mimeType });
        newMap.set(name.toLowerCase(), imageFile);
      }

      if (rejected > 0) {
        setImageLoadError(`${rejected} file(s) in zip skipped — unsupported format.`);
      }
      onImagesLoaded(newMap);
    } catch {
      setImageLoadError("Failed to read zip file. Is it a valid .zip?");
    } finally {
      setLoadingZip(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* CSV upload */}
      <div>
        <SectionLabel>Upload CSV</SectionLabel>
        <div
          className="rounded-xl border-2 border-dashed border-border p-6 text-center cursor-pointer hover:bg-paper transition-colors"
          onClick={() => csvInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files[0];
            if (file?.name.endsWith(".csv")) handleCsvFile(file);
          }}
        >
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleCsvFile(file);
              e.target.value = "";
            }}
          />
          {csvFilename ? (
            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">{csvFilename}</p>
              {parsedCsv && (
                <p className="text-xs text-ink-muted">
                  {parsedCsv.rows.length} row{parsedCsv.rows.length !== 1 ? "s" : ""} detected
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm text-ink-muted">Drop a CSV here or click to browse</p>
              <p className="text-xs text-ink-muted">Accepts .csv</p>
            </div>
          )}
        </div>

        {parsedCsv && (
          <div className="mt-3 space-y-2">
            {parsedCsv.detectedHeaders.length > 0 && (
              <p className="text-xs text-ink-muted">
                <span className="font-medium text-ink">Columns:</span>{" "}
                {parsedCsv.detectedHeaders.join(", ")}
              </p>
            )}
            {parsedCsv.missingRequired.length > 0 && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2">
                <p className="text-xs font-medium text-red-700">
                  Missing required columns: {parsedCsv.missingRequired.join(", ")}
                </p>
              </div>
            )}
            {parsedCsv.parseErrors.length > 0 && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 space-y-1">
                {parsedCsv.parseErrors.map((e, i) => (
                  <p key={i} className="text-xs text-amber-700">{e}</p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image upload */}
      <div>
        <SectionLabel>Upload images</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Multi-file */}
          <div
            className="rounded-xl border-2 border-dashed border-border p-5 text-center cursor-pointer hover:bg-paper transition-colors"
            onClick={() => imgInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files.length > 0) handleImageFiles(e.dataTransfer.files);
            }}
          >
            <input
              ref={imgInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              multiple
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) handleImageFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <p className="text-sm text-ink-muted">Multiple images</p>
            <p className="text-xs text-ink-muted mt-0.5">.png .jpg .jpeg .webp</p>
          </div>

          {/* Zip file */}
          <div
            className="rounded-xl border-2 border-dashed border-border p-5 text-center cursor-pointer hover:bg-paper transition-colors"
            onClick={() => zipInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file?.name.endsWith(".zip")) void handleZipFile(file);
            }}
          >
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleZipFile(file);
                e.target.value = "";
              }}
            />
            {loadingZip ? (
              <p className="text-sm text-ink-muted">Extracting zip…</p>
            ) : (
              <>
                <p className="text-sm text-ink-muted">Zip archive</p>
                <p className="text-xs text-ink-muted mt-0.5">.zip containing images</p>
              </>
            )}
          </div>
        </div>

        {imageFileMap.size > 0 && (
          <p className="mt-2 text-xs text-ink-muted">
            <span className="font-medium text-ink">{imageFileMap.size}</span> image{imageFileMap.size !== 1 ? "s" : ""} loaded
          </p>
        )}
        {imageLoadError && (
          <p className="mt-2 text-xs text-amber-600">{imageLoadError}</p>
        )}
      </div>
    </div>
  );
}
