/* ──────────────────────────────────────────────────────────────────────────
   Correction d'une réponse, commune aux leçons et aux examens.
────────────────────────────────────────────────────────────────────────── */

import type { Answer, Exercise } from '../types/lesson.ts';
import { compareArabic } from './arabicCompare.ts';

/** Les exercices où un seul clic vaut réponse. */
export const isChoice = (ex: Exercise) =>
  ex.type === 'qcm' || ex.type === 'fill' || ex.type === 'listen';

/** La réponse est-elle assez complète pour être corrigée ? */
export function isComplete(ex: Exercise, answer: Answer | null): boolean {
  if (answer === null) return false;
  if (ex.type === 'match') return Object.keys(answer).length === ex.pairs.length;
  if (Array.isArray(answer)) return answer.length > 0;
  return typeof answer === 'string' && answer.trim().length > 0;
}

export type Verdict = {
  correct: boolean;
  /** Remarque d'orthographe sur une réponse acceptée, ou piste d'erreur. */
  note: string | null;
};

const RIGHT: Verdict = { correct: true, note: null };
const WRONG: Verdict = { correct: false, note: null };

/** Compare une saisie à la réponse attendue et à ses variantes admises. */
function judgeWriting(given: string, answer: string, accept: string[] = []): Verdict {
  const main = compareArabic(given, answer);
  if (main.accepted) return { correct: true, note: main.note };
  for (const other of accept) {
    const alt = compareArabic(given, other);
    if (alt.accepted) return { correct: true, note: alt.note };
  }
  return { correct: false, note: main.note };
}

export function judge(ex: Exercise, answer: Answer | null): Verdict {
  if (answer === null) return WRONG;
  switch (ex.type) {
    case 'qcm':
    case 'fill':
    case 'listen':
      return answer === ex.answer ? RIGHT : WRONG;
    case 'order':
      return Array.isArray(answer) && answer.join(' ') === ex.answer.join(' ') ? RIGHT : WRONG;
    case 'match': {
      if (typeof answer !== 'object' || Array.isArray(answer)) return WRONG;
      return ex.pairs.every(([left, right]) => answer[left] === right) ? RIGHT : WRONG;
    }
    case 'build':
      return Array.isArray(answer) ? judgeWriting(answer.join(''), ex.word) : WRONG;
    case 'write':
    case 'transform':
    case 'dictation':
      return typeof answer === 'string' ? judgeWriting(answer, ex.answer, ex.accept) : WRONG;
  }
}

