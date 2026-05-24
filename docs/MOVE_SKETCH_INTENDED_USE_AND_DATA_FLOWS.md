# MoveSketch — Intended Use & Data Flows (Legal Review Pack)

**Version:** 1.0 · **Date:** 2026-05-22

Handout workflow features (templates, label policy, share expiry, print PDF, draft watermark, batch export) are documented in implementation; this pack summarizes data handling for counsel.

## Intended use

MoveSketch is a **clinician-facing exercise handout builder** — not a patient chart, EMR, or diagnostic tool. Clinicians export PDFs or optional share links via their own channels.

## New / updated data surfaces

| Feature | Storage | Notes |
|---------|---------|-------|
| Program templates | `clinics/{uid}/programTemplates` | No `patientLabel` / client metadata |
| Share expiry | `programShares.expiresAt`, `programs.shareExpiresAt` | Default 30 days (`ClinicSettings.defaultShareExpiryDays`) |
| Handout label | `programs.patientLabel` | Validated in UI; optional omit on share (`omitHandoutLabelOnShare`) |
| Program reviewed | `programs.status`, `programs.reviewedAt` | Draft watermark until `approved` |
| Batch export | Ephemeral labels in browser only | ZIP via `exportProgramsAsZip` — not persisted |

## Subprocessors

Unchanged: Firebase, OpenAI (generation), Vercel (hosting). Share pages: `GET /api/share/[token]`.

## Code index

- `src/lib/handout-label.ts`, `src/lib/share-expiry.ts`, `src/lib/batch-pdf-export.ts`
- `src/types/program-template.ts`, `firebase/firestore.rules` (`programTemplates`)
- `src/lib/pdf.ts`, `src/lib/pdf-program-helpers.ts`
- Android: `HandoutLabelValidator.kt`, `ShareExpiryUtil.kt`, `ProgramTemplateRepository.kt`, `PdfExporter.kt`
