/* ──────────────────────────────────────────────────────────────────────────
   Tirage et notation d'un examen.

   Chaque point du programme existe en deux versions. Le sujet en prend une de
   chaque ; la tentative suivante prend les autres, si bien qu'on ne retombe
   pas deux fois de suite sur les mêmes questions.

   Réussir demande 60 % au total et 50 % dans chaque épreuve. Cette règle est
   la nôtre : elle évite qu'une bonne grammaire masque une écoute à zéro.
────────────────────────────────────────────────────────────────────────── */

import type { Answer } from '../types/lesson';
import type { Exam, ExamItem, SectionId } from '../types/exam';
import { judge } from './judge';
import { seededRandom } from './shuffle';

export const PASS_TOTAL = 60;
export const PASS_SECTION = 50;
export const MAX_PLAYS = 2;

/** Graine d'une nouvelle tentative. Le dernier bit choisit la version ; le
 *  changer retourne tout le sujet. */
export const nextSeed = (previous: number | undefined): number =>
  previous !== undefined && previous % 2 === 0
    ? previous + 1
    : Math.floor(Math.random() * 500_000) * 2;

export function drawPaper(exam: Exam, seed: number): ExamItem[] {
  const rand = seededRandom((seed >> 1) + 1);
  const side = seed % 2;
  return exam.sections.flatMap(({ id, slots }) =>
    slots.flatMap(({ lesson, variants }) => {
      const pick = (Math.floor(rand() * variants.length) + side) % variants.length;
      const { passage, exercises } = variants[pick];
      return exercises.map((exercise) => ({ section: id, lesson, exercise, passage }));
    }),
  );
}

export type Answers = Record<number, Answer | null>;

export type Report = {
  score: number;
  passed: boolean;
  sections: { id: SectionId; right: number; total: number; percent: number }[];
  /** Indices des questions manquées. */
  missed: number[];
};

export function grade(items: ExamItem[], answers: Answers): Report {
  const right = items.map((item, i) => judge(item.exercise, answers[i] ?? null).correct);
  const ids = [...new Set(items.map((item) => item.section))];
  const sections = ids.map((id) => {
    const mine = items.flatMap((item, i) => (item.section === id ? [right[i]] : []));
    const good = mine.filter(Boolean).length;
    return { id, right: good, total: mine.length, percent: Math.round((good / mine.length) * 100) };
  });
  // Moyenne des quatre épreuves, et non des questions : une épreuve ne pèse
  // pas plus lourd parce qu'elle en compte davantage.
  const score = Math.round(sections.reduce((n, s) => n + s.percent, 0) / sections.length);
  return {
    score,
    passed: score >= PASS_TOTAL && sections.every((s) => s.percent >= PASS_SECTION),
    sections,
    missed: right.flatMap((ok, i) => (ok ? [] : [i])),
  };
}

/* ─── Examen en cours ──────────────────────────────────────────────────── */

/** Copie en cours. Enregistrée à chaque réponse : recharger la page ou fermer
 *  l'onglet ne doit pas coûter une heure de travail. */
export type Draft = {
  level: string;
  seed: number;
  endsAt: number;
  index: number;
  answers: Answers;
  /** Écoutes déjà consommées, par question. */
  plays: Record<number, number>;
};

export const DRAFT_KEY = 'arabiti-examen-en-cours';
