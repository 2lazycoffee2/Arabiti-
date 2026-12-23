import type { Exercise, Level, Passage } from './lesson';

export type SectionId = 'co' | 'ce' | 'st' | 'pe';

/** Une version d'un point d'examen : un texte et ses questions, ou une seule question. */
export type ExamVariant = { passage?: Passage; exercises: Exercise[] };

/** Un point du programme à vérifier, en deux versions équivalentes. */
export type ExamSlot = {
  /** La leçon à revoir en cas d'erreur. */
  lesson: string;
  variants: ExamVariant[];
};

export type Exam = {
  level: Level;
  minutes: number;
  sections: { id: SectionId; slots: ExamSlot[] }[];
  /** Sujet d'écriture libre, avec un modèle. Non noté. */
  free: { prompt: string; model: string; translation: string };
};

/** Une question du sujet tiré au sort. */
export type ExamItem = {
  section: SectionId;
  lesson: string;
  exercise: Exercise;
  passage?: Passage;
};
