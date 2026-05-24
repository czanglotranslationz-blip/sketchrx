import type { PdfStyle, ProgramExerciseItem } from "@/types/program";

export type ProgramTemplate = {
  id: string;
  name: string;
  description?: string;
  pdfStyle?: PdfStyle;
  items: ProgramExerciseItem[];
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
};
