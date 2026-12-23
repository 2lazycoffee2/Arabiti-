import type { Exam, SectionId } from '../types/exam';
import type { Level } from '../types/lesson';

const LOADERS: Record<Level, () => Promise<{ default: unknown }>> = {
  A1: () => import('./exams/a1.json'),
  A2: () => import('./exams/a2.json'),
  B1: () => import('./exams/b1.json'),
};

export const loadExam = async (level: Level) => (await LOADERS[level]()).default as Exam;

/** Ce que l'élève doit savoir avant de commencer. Vérifié par `check:data`. */
export const EXAM_FACTS: Record<Level, { questions: number; minutes: number }> = {
  A1: { questions: 35, minutes: 35 },
  A2: { questions: 35, minutes: 45 },
  B1: { questions: 38, minutes: 60 },
};

export const SECTIONS: Record<SectionId, { name: string; intro: string }> = {
  co: { name: 'Compréhension orale', intro: 'Écoutez, puis choisissez. Chaque document s’écoute deux fois au plus.' },
  ce: { name: 'Compréhension écrite', intro: 'Lisez le texte, puis répondez aux questions qui l’accompagnent.' },
  st: { name: 'Grammaire et vocabulaire', intro: 'Choisissez la réponse qui convient.' },
  pe: { name: 'Expression écrite', intro: 'Écrivez en arabe. Les voyelles sont facultatives.' },
};
