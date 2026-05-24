import type { ExerciseProgram, ProgramExerciseItem, PdfStyle } from "@/types/program";
import type { ClinicSettings } from "@/types/user";
import { DEFAULT_DISCLAIMER } from "@/types/user";
import { getPdfStyleConfig } from "@/lib/pdf-style-config";
import { formatProgramContext } from "@/lib/program-status";
import { programNeedsDraftWatermark } from "@/lib/pdf-program-helpers";

type Props = {
  program: ExerciseProgram;
  clinicSettings: ClinicSettings;
  pdfStyle?: PdfStyle;
  /** Constrain to preview: smaller images, scale text down */
  preview?: boolean;
};

const FONT_SCALE = {
  large: { title: "text-lg", body: "text-sm", meta: "text-xs", note: "text-xs" },
  medium: { title: "text-base", body: "text-xs", meta: "text-[11px]", note: "text-[11px]" },
  small: { title: "text-sm", body: "text-[11px]", meta: "text-[10px]", note: "text-[10px]" },
} as const;

const DENSITY_SPACE = {
  comfortable: { section: "mt-6 mb-3", card: "p-4 gap-3", img: "h-32" },
  standard: { section: "mt-4 mb-2", card: "p-3 gap-2", img: "h-24" },
  compact: { section: "mt-3 mb-1.5", card: "p-2 gap-1.5", img: "h-16" },
} as const;

type FontScale = { title: string; body: string; meta: string; note: string };
type DensitySpace = { section: string; card: string; img: string };

function ExerciseBlock({
  item,
  fontScale,
  densitySpace,
  imgClass,
  monochrome,
}: {
  item: ProgramExerciseItem;
  fontScale: FontScale;
  densitySpace: DensitySpace;
  imgClass: string;
  monochrome: boolean;
}) {
  const dosageParts = [
    item.sets ? `${item.sets} sets` : null,
    item.reps ? `${item.reps} reps` : null,
    item.frequency || null,
  ].filter(Boolean);

  return (
    <div
      className={`flex ${densitySpace.card} border-b border-gray-100 last:border-0`}
    >
      {item.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.imageUrl}
          alt=""
          className={`${imgClass} w-auto object-contain flex-shrink-0 ${monochrome ? "grayscale" : ""}`}
        />
      )}
      <div className="flex-1 min-w-0">
        <p className={`font-semibold text-gray-900 leading-snug ${fontScale.title}`}>
          {item.name}
        </p>
        <p className={`text-gray-500 mt-0.5 ${fontScale.meta}`}>
          {item.bodyArea}
          {item.equipment && item.equipment !== "None" ? ` · ${item.equipment}` : ""}
        </p>
        {dosageParts.length > 0 && (
          <p className={`font-medium text-gray-700 mt-1 ${fontScale.meta}`}>
            {dosageParts.join(" · ")}
          </p>
        )}
        {item.instructions.length > 0 && (
          <ol className={`mt-1.5 text-gray-600 space-y-0.5 list-decimal list-inside ${fontScale.note}`}>
            {item.instructions.map((instr, i) => (
              <li key={i}>{instr}</li>
            ))}
          </ol>
        )}
        {item.notes?.trim() && (
          <p className={`mt-1 text-gray-500 italic ${fontScale.note}`}>{item.notes}</p>
        )}
      </div>
    </div>
  );
}

export function ProgramHandoutContent({ program, clinicSettings, pdfStyle, preview }: Props) {
  const style = pdfStyle ?? program.pdfStyle ?? "sketch_notebook";
  const config = getPdfStyleConfig(style);
  const fonts = FONT_SCALE[config.fontScale];
  const space = DENSITY_SPACE[config.density];
  const monochrome = style === "minimal_monochrome";
  const disclaimer = clinicSettings.defaultDisclaimer || DEFAULT_DISCLAIMER;
  const context = formatProgramContext(program);

  const sortedItems = [...program.items].sort((a, b) => a.order - b.order);

  // Group by section
  type Group = { section: string | null; items: typeof sortedItems };
  const groups: Group[] = [];
  for (const item of sortedItems) {
    const s = item.section ?? null;
    const last = groups[groups.length - 1];
    if (last && last.section === s) {
      last.items.push(item);
    } else {
      groups.push({ section: s, items: [item] });
    }
  }

  const imgClass = preview ? "h-16" : space.img;

  const showDraftWatermark = programNeedsDraftWatermark(program);

  return (
    <div className="relative w-full">
    {showDraftWatermark && (
      <div
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
        aria-hidden
      >
        <p className="select-none text-2xl font-bold text-gray-300/90 rotate-[-24deg] whitespace-nowrap">
          DRAFT — For clinician review only
        </p>
      </div>
    )}
    <div
      className={`w-full bg-white text-gray-900 font-sans ${
        config.linedBackground && !monochrome
          ? "bg-[repeating-linear-gradient(to_bottom,transparent,transparent_23px,#e8eef4_23px,#e8eef4_24px)]"
          : ""
      }`}
    >
      {/* Clinic header */}
      <div className={`border-b border-gray-200 pb-3 mb-3 ${preview ? "px-3 pt-2" : "px-5 pt-4"}`}>
        {clinicSettings.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={clinicSettings.logoUrl}
            alt="Clinic logo"
            className="h-8 w-auto object-contain mb-2"
          />
        )}
        {clinicSettings.clinicName && (
          <p className={`font-semibold text-gray-800 ${fonts.body}`}>
            {clinicSettings.clinicName}
          </p>
        )}
        {clinicSettings.clinicianName && (
          <p className={`text-gray-500 ${fonts.meta}`}>{clinicSettings.clinicianName}</p>
        )}
      </div>

      {/* Program title & meta */}
      <div className={preview ? "px-3 mb-2" : "px-5 mb-4"}>
        <h1 className={`font-bold text-gray-900 leading-tight ${fonts.title}`}>
          {program.title}
        </h1>
        {context && (
          <p className={`text-gray-500 mt-0.5 ${fonts.meta}`}>{context}</p>
        )}
        <p className={`text-gray-400 mt-0.5 ${fonts.meta}`}>
          {sortedItems.length} exercise{sortedItems.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Disclaimer */}
      <div className={`border border-blue-100 bg-blue-50 rounded ${preview ? "mx-3 px-2 py-1.5 mb-3" : "mx-5 px-3 py-2 mb-4"}`}>
        <p className={`italic text-blue-700 ${fonts.meta}`}>{disclaimer}</p>
      </div>

      {/* Exercise list */}
      <div className={preview ? "px-3 pb-3" : "px-5 pb-5"}>
        {groups.map((group, gi) => (
          <div key={gi}>
            {group.section && (
              <div className={`flex items-center gap-2 ${space.section}`}>
                <span className={`font-semibold text-gray-400 uppercase tracking-wider ${fonts.meta}`}>
                  {group.section}
                </span>
                <div className="flex-1 border-t border-gray-100" />
              </div>
            )}
            <div>
              {group.items.map((item) => (
                <ExerciseBlock
                  key={item.id}
                  item={item}
                  fontScale={fonts}
                  densitySpace={space}
                  imgClass={imgClass}
                  monochrome={monochrome}
                />
              ))}
            </div>
          </div>
        ))}

        {sortedItems.length === 0 && (
          <p className={`text-gray-400 text-center py-6 ${fonts.body}`}>
            No exercises added yet.
          </p>
        )}
      </div>
    </div>
    </div>
  );
}
