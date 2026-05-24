export type ProgramStatus = "draft" | "approved" | "shared" | "archived";

export type PdfStyle =
  | "clinical_clean"
  | "sketch_notebook"
  | "patient_friendly"
  | "minimal_monochrome"
  | "print_a4";

export type ProgramMetadata = {
  clientInitials?: string;
  focus?: string;
  phase?: string;
  notes?: string;
};

export type ProgramExerciseItem = {
  id: string;
  exerciseId: string;

  // Snapshot of exercise data at time of adding — edits to the source exercise
  // do not affect this program item.
  name: string;
  imageUrl: string;
  bodyArea: string;
  equipment: string;

  instructions: string[];
  keyPoints?: string[];
  sets: string;
  reps: string;
  time?: string;
  frequency: string;
  progressions?: string[];
  regressions?: string[];
  notes: string;

  attachments?: {
    id: string;
    label: string;
    url: string;
    type: "video" | "website" | "other";
    clinicianApproved: boolean;
  }[];

  order: number;
  section?: string;
};

export type ExerciseProgram = {
  id: string;
  title: string;
  patientLabel?: string;
  metadata?: ProgramMetadata;

  items: ProgramExerciseItem[];

  status: ProgramStatus;
  pdfStyle?: PdfStyle;

  shareEnabled: boolean;
  shareToken?: string;
  shareExpiresAt?: Date;
  exportedAt?: Date;
  reviewedAt?: Date;

  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};
