/* ──────────────────────────────────────────────────────────────────────────
   Correspondance entre l'ancien cours (Débutant, Intermédiaire, Conversation,
   Avancé) et le nouveau (A1, A2, B1).

   Sans elle, un élève déjà avancé retrouverait un parcours vierge. Chaque
   ancienne leçon renvoie à celle qui en reprend le contenu.
────────────────────────────────────────────────────────────────────────── */

import type { LessonResult } from './progress.ts';

const RENAMED: Record<string, string> = {
  'debutant-l1': 'a1-01', 'debutant-l2': 'a1-02', 'debutant-l3': 'a1-03', 'debutant-l4': 'a1-04',
  'debutant-l5': 'a1-06', 'debutant-l6': 'a1-07', 'debutant-l7': 'a1-10', 'debutant-l8': 'a1-13',
  'debutant-l9': 'a1-12', 'debutant-l10': 'a1-17', 'debutant-l11': 'a1-19', 'debutant-l12': 'a1-25',
  'debutant-l13': 'a1-14', 'debutant-l14': 'a1-22', 'debutant-l15': 'a1-34',
  'intermediaire-l1': 'a1-32', 'intermediaire-l2': 'a1-24', 'intermediaire-l3': 'a2-14',
  'intermediaire-l4': 'a2-01', 'intermediaire-l5': 'a1-27', 'intermediaire-l6': 'a2-04',
  'intermediaire-l7': 'a1-15', 'intermediaire-l8': 'a2-02', 'intermediaire-l9': 'a2-10',
  'intermediaire-l10': 'a2-11', 'intermediaire-l11': 'a2-21', 'intermediaire-l12': 'a2-13',
  'intermediaire-l13': 'a2-05', 'intermediaire-l14': 'a2-17', 'intermediaire-l15': 'a2-12',
  'intermediaire-l16': 'a2-31',
  'conversation-l1': 'a2-30', 'conversation-l2': 'a1-21', 'conversation-l3': 'a1-26',
  'conversation-l4': 'a1-23', 'conversation-l5': 'a2-27', 'conversation-l6': 'a1-18',
  'conversation-l7': 'a1-30', 'conversation-l8': 'a1-31', 'conversation-l9': 'a2-29',
  'conversation-l10': 'a2-26', 'conversation-l11': 'a2-25', 'conversation-l12': 'a2-28',
  'avance-l1': 'b1-08', 'avance-l2': 'b1-07', 'avance-l3': 'a2-08', 'avance-l4': 'b1-10',
  'avance-l5': 'a2-22', 'avance-l6': 'b1-25', 'avance-l7': 'a1-35', 'avance-l8': 'b1-23',
};

export const migrateLessonIds = (lessons: Record<string, LessonResult>): Record<string, LessonResult> =>
  Object.fromEntries(Object.entries(lessons).map(([id, result]) => [RENAMED[id] ?? id, result]));

/** Fiches de vocabulaire retirées ou fusionnées avec une autre. */
export const REMOVED_WORDS = ['v53', 'v276', 'v429', 'v466', 'v479', 'v495'];
